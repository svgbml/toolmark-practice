'use strict';
// The field of view of a comparison microscope: the left mark up to the dividing line, the right mark after it.
// Everything is in mm; for cartridge cases the middle of the case is 0, 0.
class Field {
  constructor(canvas, { onPoint, onMove, onView, draw }) {
    Object.assign(this, { canvas, onPoint, onMove, onView, draw, maps: [], pictures: [], hair: 0.5, move: 0, angle: Math.PI / 2, zoom: 100, x: 0, y: 0, cursor: null });
    new ResizeObserver(() => this.fit()).observe(canvas);
    const down = new Map();
    let what = null, moved = 0;
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      down.set(e.pointerId, [e.offsetX, e.offsetY]);
      moved = 0;
      const h = this.hair * this.w;
      what = this.two && Math.abs(e.offsetX - h) < (e.pointerType === 'touch' ? 22 : 9) && !(this.pointing && e.pointerType !== 'touch' && Math.abs(e.offsetX - h) > 4) ? 'hair' : this.free && (!this.two || e.offsetX > h) ? 'stage' : 'view';
    });
    canvas.addEventListener('pointermove', (e) => {
      const was = down.get(e.pointerId);
      if (!was) { canvas.style.cursor = this.two && Math.abs(e.offsetX - this.hair * this.w) < 9 ? 'col-resize' : this.pointing ? 'crosshair' : this.free && (!this.two || e.offsetX > this.hair * this.w) ? (this.round ? 'grab' : 'ns-resize') : 'move'; return; }
      const at = [e.offsetX, e.offsetY], dx = at[0] - was[0], dy = at[1] - was[1];
      moved += Math.hypot(dx, dy);
      if (down.size === 2) {
        const [p, q] = [...down.values()], other = p === was ? q : p, old = Math.hypot(was[0] - other[0], was[1] - other[1]), now = Math.hypot(at[0] - other[0], at[1] - other[1]);
        if (old > 5) this.zoomBy(now / old);
      } else if (moved > 4 || what !== 'view') {
        if (what === 'hair') this.hair = Math.max(0.04, Math.min(0.96, at[0] / this.w));
        else if (what === 'view') { this.x -= dx / this.zoom; this.y -= dy / this.zoom; }
        else if (this.round) {
          const [cx, cy] = this.toScreen(0, 0), turn = Math.atan2(at[1] - cy, at[0] - cx) - Math.atan2(was[1] - cy, was[0] - cx);
          this.onMove(this.move + (Math.atan2(Math.sin(turn), Math.cos(turn)) * 180) / Math.PI);
        } else this.onMove(this.move + dy / this.zoom);
      }
      down.set(e.pointerId, at);
      this.bound();
      this.paint();
    });
    const up = (e) => {
      if (e.type === 'pointerup' && moved < 5 && down.size === 1 && this.pointing) this.onPoint(this.toMm(e.offsetX, e.offsetY)[1]);
      down.delete(e.pointerId);
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomBy(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY); }, { passive: false });
    canvas.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const big = e.shiftKey ? 10 : 1, way = { ArrowUp: -1, ArrowDown: 1 }[e.key], side = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (way && this.pointing) { this.cursor = Math.max(0, Math.min(Marks.STRIP.mm, (this.cursor ?? this.y) + way * 0.01 * big)); this.y = this.cursor; }
      else if (way && this.free) this.onMove(this.move + way * big * (this.round ? 0.5 : 0.005));
      else if (side && this.round && !this.two) this.onMove(this.move + side * big * 0.5);
      else if (side && this.two) this.hair = Math.max(0.04, Math.min(0.96, this.hair + side * 0.01 * big));
      else if (e.key === 'Enter' && this.pointing && this.cursor !== null) this.onPoint(this.cursor);
      else if (e.key === '+' || e.key === '=') this.zoomBy(1.25);
      else if (e.key === '-') this.zoomBy(0.8);
      else return;
      e.preventDefault();
      this.bound();
      this.paint();
    });
  }
  // maps: one or two height maps. round: a cartridge case, so that the right side turns instead of shifting.
  show(maps, { round, move, free, pointing, look }) {
    Object.assign(this, { maps, round, move, free, pointing, two: maps.length === 2, hair: 0.5, cursor: null, look, lit: [] });
    this.pictures = maps.map((m) => { const c = document.createElement('canvas'); c.width = m.W; c.height = m.H; const pen = c.getContext('2d'); return { c, pen, data: pen.createImageData(m.W, m.H) }; });
    this.colour = round ? Marks.caseColour : Marks.steel;
    this.whole();
  }
  size() { return this.round ? [10.3, 10.3] : [this.maps[0].W / this.maps[0].px, this.maps[0].H / this.maps[0].px]; }
  whole() {
    if (!this.maps.length) return;
    const [mw, mh] = this.size();
    this.least = this.round ? Math.min(this.w / mw, this.h / mh) : Math.max(this.w / mw, Math.min(this.h / mh, this.w / 2.2));
    this.zoom = this.look ? Math.min(this.w, this.h) / this.look : this.least;
    [this.x, this.y] = this.round ? [0, 0] : [mw / 2, mh / 2];
    this.bound();
    this.paint();
  }
  fit() {
    const r = this.canvas.getBoundingClientRect(), d = devicePixelRatio || 1, first = !this.w;
    if (!r.width) return;
    [this.w, this.h] = [r.width, r.height];
    this.canvas.width = Math.round(r.width * d); this.canvas.height = Math.round(r.height * d);
    if (first || this.maps.length) this.whole();
  }
  bound() {
    if (!this.maps.length) return;
    const [mw, mh] = this.size();
    this.zoom = Math.max(this.least * (this.round ? 0.95 : 1), Math.min(900, this.zoom));
    if (this.round) { this.x = Math.max(-5, Math.min(5, this.x)); this.y = Math.max(-5, Math.min(5, this.y)); return; }
    const hw = this.w / 2 / this.zoom, hh = this.h / 2 / this.zoom;
    this.x = mw < 2 * hw ? mw / 2 : Math.max(hw, Math.min(mw - hw, this.x));
    this.y = mh < 2 * hh ? mh / 2 : Math.max(hh, Math.min(mh - hh, this.y));
  }
  zoomBy(f, sx = this.w / 2, sy = this.h / 2) {
    const [x, y] = this.toMm(sx, sy);
    this.zoom *= f;
    this.bound();
    this.x = x - (sx - this.w / 2) / this.zoom; this.y = y - (sy - this.h / 2) / this.zoom;
    this.bound();
    this.paint();
  }
  toScreen(x, y) { return [(x - this.x) * this.zoom + this.w / 2, (y - this.y) * this.zoom + this.h / 2]; }
  toMm(sx, sy) { return [(sx - this.w / 2) / this.zoom + this.x, (sy - this.h / 2) / this.zoom + this.y]; }
  paint() { this.waiting ??= requestAnimationFrame(() => { this.waiting = null; this.paintNow(); }); }
  paintNow() {
    if (!this.maps.length || !this.w) return;
    const pen = this.canvas.getContext('2d'), d = devicePixelRatio || 1, h = this.two ? this.hair * this.w : this.w;
    pen.setTransform(d, 0, 0, d, 0, 0);
    pen.fillStyle = '#20282a';
    pen.fillRect(0, 0, this.w, this.h);
    this.maps.forEach((map, i) => {
      const moves = this.two ? i === 1 : true, turn = this.round && moves ? (this.move * Math.PI) / 180 : 0;
      // The lamp stays where it is while the case turns under it.
      const angle = this.angle + turn, pic = this.pictures[i];
      if (this.lit[i] === undefined || Math.abs(this.lit[i] - angle) > 0.004) { Marks.light(map, angle, pic.data.data, this.colour); pic.pen.putImageData(pic.data, 0, 0); this.lit[i] = angle; }
      pen.save();
      pen.beginPath();
      if (i === 0) pen.rect(0, 0, h, this.h); else pen.rect(h, 0, this.w - h, this.h);
      pen.clip();
      const k = this.zoom / map.px, [ox, oy] = this.toScreen(0, 0);
      pen.translate(ox, oy + (!this.round && moves && this.two ? this.move * this.zoom : 0));
      if (turn) pen.rotate(turn);
      pen.scale(k, k);
      if (this.round) pen.translate(-map.W / 2, -map.H / 2);
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(pic.c, 0, 0);
      pen.restore();
    });
    if (this.two) { // the dividing line
      pen.fillStyle = '#101616'; pen.fillRect(h - 0.75, 0, 1.5, this.h);
      pen.fillStyle = '#f0c04a';
      for (const y of [0, this.h]) { pen.beginPath(); pen.moveTo(h - 8, y); pen.lineTo(h + 8, y); pen.lineTo(h, y ? y - 12 : 12); pen.fill(); }
    }
    this.draw(pen, h);
    if (this.cursor !== null && document.activeElement === this.canvas) { const y = this.toScreen(0, this.cursor)[1]; pen.strokeStyle = '#fff'; pen.lineWidth = 1; pen.setLineDash([6, 4]); pen.beginPath(); pen.moveTo(h - 90, y); pen.lineTo(h + 90, y); pen.stroke(); pen.setLineDash([]); }
    this.onView();
  }
}

// A knurled wheel: drag it, or use the arrow keys. fine: change per pixel. It has no ends unless min and max are given.
class Wheel {
  constructor(box, { fine = 1, step = 1, min = -Infinity, max = Infinity, onTurn }) {
    Object.assign(this, { box, value: 0, fine, step });
    box.tabIndex = 0;
    box.role = 'slider';
    let last = null;
    const turn = (v) => { if (box.ariaDisabled !== 'true') onTurn(Math.max(min, Math.min(max, this.value + v))); };
    box.addEventListener('pointerdown', (e) => { box.setPointerCapture(e.pointerId); last = e.clientX; });
    box.addEventListener('pointermove', (e) => { if (last === null) return; turn((e.clientX - last) * this.fine); last = e.clientX; });
    for (const t of ['pointerup', 'pointercancel']) box.addEventListener(t, () => { last = null; });
    box.addEventListener('keydown', (e) => {
      const way = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key];
      if (!way) return;
      e.preventDefault();
      turn(way * this.step * (e.shiftKey ? 10 : 1));
    });
  }
  set(value, text) {
    this.value = value;
    this.box.style.setProperty('--turned', `${(value / this.fine) % 8}px`);
    this.box.ariaValueNow = value.toFixed(3);
    this.box.ariaValueText = text;
  }
}
