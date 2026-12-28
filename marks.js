'use strict';
// Makes invented tools, toolmarks and cartridge cases, as height maps. No screen in here.
// Lengths are in millimetres. A striated mark is a list of lines across the width of a blade; the breech face
// of a cartridge case is the same kind of list, laid out as straight, arched, crossed or round lines.
const Marks = (() => {
  // ---------- chance that always repeats for the same text ----------
  function random(text) {
    let h = 1779033703;
    for (const c of text) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
    const next = () => { h = (h + 0x6d2b79f5) | 0; let v = Math.imul(h ^ (h >>> 15), 1 | h); v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v; return ((v ^ (v >>> 14)) >>> 0) / 4294967296; };
    next.between = (a, b) => a + (b - a) * next();
    next.pick = (list) => list[Math.floor(next() * list.length)];
    next.normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
    return next;
  }

  // ---------- lines ----------
  // A line: x = place, s = width (sigma), h = height; positive is a ridge in the mark, negative a groove.
  function lines(rnd, from, to, { gap = 0.09, least = 0.05, coarse = 0 } = {}) {
    const out = [];
    for (let x = from + rnd.between(0.04, 0.08); x < to - 0.04; x += least - (gap - least) * Math.log(1 - rnd())) {
      const big = rnd() < coarse;
      out.push({ x, s: big ? rnd.between(0.017, 0.024) : rnd.between(0.008, 0.016), h: (rnd() < 0.6 ? 1 : -1) * (big ? rnd.between(0.8, 1.1) : rnd.between(0.45, 0.95)), coarse: big });
    }
    return out;
  }
  // The same lines after one use of the tool: a few are missing, all are slightly different, and some are new.
  function wear(rnd, list, from, to, { keep, extra, jitter = 0.003, least = 0.045 }) {
    const out = list.filter((l) => l.x > from + 0.02 && l.x < to - 0.02 && rnd() < (l.coarse ? Math.max(keep, 0.95) : keep))
      .map((l) => ({ ...l, x: l.x + jitter * Math.max(-2, Math.min(2, rnd.normal())), h: l.h * rnd.between(0.85, 1.15) }));
    for (let n = Math.round(extra * (to - from)); n > 0; n--) {
      const x = rnd.between(from + 0.05, to - 0.05);
      if (out.every((l) => Math.abs(l.x - x) > least)) out.push({ x, s: rnd.between(0.008, 0.016), h: (rnd() < 0.6 ? 1 : -1) * rnd.between(0.45, 0.9), extra: true });
    }
    return out.sort((a, b) => a.x - b.x);
  }

  // ---------- comparing lists of lines ----------
  // Lines agree when they are in the same relative place, are both ridge or both groove, and have a similar height.
  const TOLERANCE = 0.012;
  const alike = (a, b, shift) => Math.abs(a.x - b.x - shift) < TOLERANCE && a.h * b.h > 0 && Math.abs(Math.log(a.h / b.h)) < 0.6;
  // shift: added to the places in b. range: the part that both marks show, in the places of a.
  function compare(a, b, shift = 0, range = [-Infinity, Infinity]) {
    const inside = (x) => x > range[0] && x < range[1];
    const all = [], left = b.filter((l) => inside(l.x + shift));
    for (const l of a.filter((q) => inside(q.x))) {
      const k = left.findIndex((r) => alike(l, r, shift));
      if (k < 0) all.push({ x: l.x, a: l }); else all.push({ x: l.x, a: l, b: left.splice(k, 1)[0] });
    }
    all.push(...left.map((r) => ({ x: r.x + shift, b: r })));
    all.sort((p, q) => p.x - q.x);
    const runs = [];
    let run = 0;
    for (const l of [...all, {}]) { if (l.a && l.b) l.run = runs.length, run++; else { if (run) runs.push(run); run = 0; } }
    return { shift, all, pairs: all.filter((l) => l.a && l.b), runs, longest: Math.max(0, ...runs), met: criterion(runs) };
  }
  // Biasotti and Murdock (1997), for three-dimensional marks: one group of six, or two groups of three.
  const criterion = (runs) => runs.some((n) => n >= 6) || runs.filter((n) => n >= 3).length >= 2;
  // The position where two marks agree best by chance.
  function best(a, b, reach) {
    let top = null;
    for (let s = -reach; s <= reach; s += 0.006) {
      const c = compare(a, b, s, overlap(a, b, s));
      const value = (c.met ? 100 : 0) + c.longest * 3 + c.pairs.length;
      if (!top || value > top.value) top = { value, ...c };
    }
    return top;
  }
  const ends = (l) => (l.length ? [l[0].x, l[l.length - 1].x] : [0, 0]);
  function overlap(a, b, shift) { const [p, q] = ends(a), [r, s] = ends(b); return [Math.max(p, r + shift) - 0.013, Math.min(q, s + shift) + 0.013]; }

  // ---------- noise ----------
  function grain(rnd, W, H, cellX, cellY) { // smooth random surface, cells in pixels
    const nx = Math.ceil(W / cellX) + 2, ny = Math.ceil(H / cellY) + 2, g = Float32Array.from({ length: nx * ny }, () => rnd() * 2 - 1), out = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      const v = y / cellY, j = Math.floor(v), fy = v - j, sy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < W; x++) {
        const u = x / cellX, i = Math.floor(u), fx = u - i, sx = fx * fx * (3 - 2 * fx), k = j * nx + i;
        out[y * W + x] = (g[k] * (1 - sx) + g[k + 1] * sx) * (1 - sy) + (g[k + nx] * (1 - sx) + g[k + nx + 1] * sx) * sy;
      }
    }
    return out;
  }
  const step = (d, w) => 1 / (1 + Math.exp(-d / w)); // from 0 to 1 around d = 0

  // ---------- a striated toolmark ----------
  const STRIP = { W: 1200, H: 880, mm: 4.4, px: 200 }; // pixels per mm
  // offset: where place 0 of the blade lies in the picture. from, to: the part of the blade that left a mark.
  // sharp: [top, bottom], is that side the real corner of the blade, or does the mark just fade away?
  function strip(seed, { lines: list, offset, from, to, sharp, rough }) {
    const { W, H, px } = STRIP, rnd = random(seed), h = grain(rnd, W, H, 3, 260); // rolled metal, across the direction of the mark
    const fine = grain(rnd, W, H, 3, 3), mid = grain(rnd, W, H, 40, 14);
    const y0 = (offset + from) * px, y1 = (offset + to) * px, tilt = rnd.between(-0.004, 0.004), bend = rnd.between(0, 6.28);
    const drift = Float32Array.from({ length: W }, (_, x) => tilt * (x - W / 2) + 0.8 * Math.sin(x / 210 + bend));
    const inside = new Float32Array(H);
    for (let y = 0; y < H; y++) inside[y] = step(y - y0, sharp[0] ? 1.6 : 16) * step(y1 - y, sharp[1] ? 1.6 : 16);
    for (let y = 0; y < H; y++) {
      const m = inside[y];
      for (let x = 0; x < W; x++) { const k = y * W + x; h[k] = h[k] * 1.1 * (1 - 0.85 * m) + fine[k] * (0.22 + 0.5 * rough) + mid[k] * (0.5 + 3.2 * rough) - 7 * m; }
    }
    for (const l of list) { // every line, column by column, with a strength that varies along the mark
      const y = (offset + l.x) * px, s = l.s * px, reach = Math.ceil(3.2 * s), p = [rnd.between(0, 6.28), rnd.between(0, 6.28), rnd.between(120, 260), rnd.between(40, 90)];
      for (let x = 0; x < W; x++) {
        const c = y + drift[x], amp = l.h * 5.2 * s / 2.6 * (0.86 + 0.17 * Math.sin(x / p[2] + p[0]) + 0.08 * Math.sin(x / p[3] + p[1])) * (1 - 0.35 * rough);
        for (let r = Math.max(0, Math.floor(c - reach)); r <= Math.min(H - 1, c + reach); r++) h[r * W + x] += amp * Math.exp(-((r - c) ** 2) / (2 * s * s)) * inside[r];
      }
    }
    return { W, H, px, h };
  }

  // ---------- a cartridge case, seen from the back ----------
  const CASE = { W: 1000, H: 1000, px: 98, head: 4.95, primer: 2.2, R: 5.5, off: 0.55 }; // px per mm; R: radius of the arcs; off: how far the round lines are off centre
  const PINS = ['round', 'oval', 'rect'], BREECHES = ['parallel', 'arched', 'cross', 'circular'], EJECTORS = [7, 8, 9, 10];
  // Which line of the breech face passes through a point, and where a line crosses the vertical x = constant.
  const place = { parallel: (x, y) => y, cross: (x, y) => y, arched: (x, y) => Math.hypot(x, y + CASE.R) - CASE.R, circular: (x, y) => Math.hypot(x, y + CASE.off) };
  const crossing = {
    parallel: (u) => [u], cross: (u) => [u],
    arched: (u, x) => [Math.sqrt(Math.max(0, (u + CASE.R) ** 2 - x * x)) - CASE.R],
    circular: (u, x) => (u > Math.abs(x) ? [1, -1].map((k) => k * Math.sqrt(u * u - x * x) - CASE.off) : []),
  };
  const span = (breech) => (breech === 'circular' ? [0.1, CASE.primer + CASE.off] : [-CASE.primer, CASE.primer]);
  const pinSize = { round: [0.78, 0.78], oval: [0.62, 1.0], rect: [0.55, 0.95] };
  function inPin(pin, x, y) { // below 0 is inside the impression of the firing pin; in mm
    const [a, b] = pinSize[pin];
    if (pin === 'rect') { const u = Math.abs(x) - a + 0.12, v = Math.abs(y) - b + 0.12; return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - 0.12; }
    return (Math.hypot(x / a, y / b) - 1) * Math.min(a, b);
  }
  // A clock hour as a direction, with the extractor at 3 o'clock; y points down.
  const clock = (hour) => (hour / 12) * 2 * Math.PI - Math.PI / 2;
  function cartridge(seed, gun, { lines: list, lines2 = [], rough, press = 1 }) {
    const { W, H, px, head, primer } = CASE, rnd = random(seed), h = grain(rnd, W, H, 4, 4), wide = grain(rnd, W, H, 46, 46);
    const table = (l) => { // height of every place, 400 steps per mm
      const t = new Float32Array(400 * 8);
      for (const q of l) { const c = (q.x + 4) * 400, s = q.s * 1.25 * 400; for (let i = Math.max(0, Math.floor(c - 3.2 * s)); i < Math.min(t.length, c + 3.2 * s); i++) t[i] += q.h * q.s * Math.exp(-((i - c) ** 2) / (2 * s * s)); }
      return t;
    };
    const rows = table(list), cols = table(lines2), at = place[gun.breech], turned = rnd.between(3, 5);
    const eject = clock(gun.ejector), ex = 3.75 * Math.cos(eject), ey = 3.75 * Math.sin(eject), scratch = Array.from({ length: 5 }, () => [rnd.between(-0.42, 0.42), rnd.between(0.25, 0.6)]);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = (i - W / 2) / px, y = (j - H / 2) / px, r = Math.hypot(x, y), k = j * W + i;
      let v = h[k] * (0.3 + 0.5 * rough) + wide[k] * (0.8 + 2.6 * rough);
      if (r > primer + 0.06) { // the brass head: turned on a lathe, with a bevelled edge
        v += 0.35 * Math.sin(r * 60 + turned) * h[k] - 26 * step(r - head + 0.12, 0.05);
        const a = Math.cos(eject) * (x - ex) + Math.sin(eject) * (y - ey), b = -Math.sin(eject) * (x - ex) + Math.cos(eject) * (y - ey); // ejector: along and across
        if (Math.abs(a) < 0.9 && Math.abs(b) < 0.9) v -= 17 * step(0.33 - Math.abs(a), 0.022) * step((gun.ejectorShape === 'triangle' ? 0.3 * (1 - a / 0.4) : 0.42) - Math.abs(b), 0.022) * (0.85 + 0.15 * Math.sin(a * 40));
        if (x > 4.1 && Math.abs(y) < 0.75) for (const [c, len] of scratch) v -= 9 * step(x - 4.75 + len, 0.04) * Math.exp(-(((y - c) / 0.045) ** 2)); // extractor
      } else {
        const p = inPin(gun.pin, x, y), out = step(p - 0.05, 0.02), u = at(x, y);
        v += (rows[Math.max(0, Math.min(3199, Math.round((u + 4) * 400)))] + cols[Math.max(0, Math.min(3199, Math.round((x + 4) * 400)))]) * 330 * out * press * (1 - 0.35 * rough);
        v += 7 * Math.exp(-(((p - 0.05) / 0.05) ** 2)); // the metal that the pin pushed up
        if (p < 0.02) v -= gun.pin === 'rect' ? 48 * step(-p, 0.045) : 62 * Math.sqrt(Math.min(1, Math.max(0, -p) / 0.6));
      }
      v -= 34 * Math.exp(-(((r - primer - 0.03) / 0.045) ** 2)); // the gap around the primer
      h[k] = v;
    }
    return { W, H, px, h };
  }

  // ---------- light ----------
  // Fills out (RGBA) with the surface lit from one side. angle: 0 = from the right, a quarter turn = from the top.
  function light(map, angle, out, colour) {
    const { W, H, h } = map, c = Math.cos(angle) * 0.62, s = -Math.sin(angle) * 0.62;
    for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) {
      const gx = h[y * W + Math.min(W - 1, x + 1)] - h[y * W + Math.max(0, x - 1)], gy = h[Math.min(H - 1, y + 1) * W + x] - h[Math.max(0, y - 1) * W + x];
      const n = 1 / Math.sqrt(1 + 0.1 * (gx * gx + gy * gy)), d = 0.66 * n - 0.44 * (gx * c + gy * s) * n, shine = d > 0.86 ? (d - 0.86) * 1.5 : 0;
      const p = colour(x, y), v = Math.max(0.04, d) * 1.16, o = k * 4;
      out[o] = p[0] * v + 255 * shine; out[o + 1] = p[1] * v + 255 * shine; out[o + 2] = p[2] * v + 250 * shine; out[o + 3] = p[3];
    }
  }
  const STEEL = [176, 181, 182, 255], BRASS = [205, 170, 98, 255], NICKEL = [188, 187, 180, 255], NONE = [0, 0, 0, 0];
  const steel = () => STEEL;
  const caseColour = (x, y) => { const r = Math.hypot(x - CASE.W / 2, y - CASE.H / 2) / CASE.px; return r > CASE.head ? NONE : r > CASE.primer + 0.04 ? BRASS : NICKEL; };

  return { random, lines, wear, compare, best, criterion, TOLERANCE, strip, STRIP, cartridge, CASE, PINS, BREECHES, EJECTORS, crossing, place, span, inPin, clock, light, steel, caseColour };
})();
if (typeof module !== 'undefined') module.exports = Marks;
globalThis.Marks = Marks;
