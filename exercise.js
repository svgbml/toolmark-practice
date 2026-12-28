'use strict';
// Turns a code such as T2-4821 into an exercise, and scores the answers. No screen in here.
// L = count matching lines, T = compare toolmarks, K = features of a cartridge case, H = compare cartridge cases;
// then the level (1 to 3) and a number of four digits.
const Exercise = (() => {
  const { random, lines, wear, compare, best } = Marks;
  const CLICK = 0.025;  // mm; a click counts for the nearest matching line within this distance
  const ALIGNED = { T: 0.025, H: 2.5 }; // mm, degrees; within this the marks count as lined up

  function parse(text) {
    const m = /^\s*([LTKH])\s*([1-3])\s*-?\s*(\d{4})\s*$/i.exec(text);
    return m && { mode: m[1].toUpperCase(), level: Number(m[2]), code: `${m[1].toUpperCase()}${m[2]}-${m[3]}` };
  }
  const newCode = (mode, level) => `${mode}${level}-${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;

  // How often each situation comes up. few: too little left to decide. sub: another tool from the same batch,
  // with the same machining lines. class: a visible difference in shape or size. none: nothing left to compare.
  const SITUATIONS = {
    T: [{ same: 45, diff: 35, class: 20 }, { same: 35, diff: 25, class: 13, few: 15, none: 12 }, { same: 27, diff: 20, class: 8, few: 15, sub: 20, none: 10 }],
    H: [{ same: 45, diff: 30, class: 25 }, { same: 38, diff: 25, class: 20, few: 17 }, { same: 30, diff: 20, class: 12, few: 18, sub: 20 }],
  };
  function draw(rnd, chances) {
    let n = rnd() * Object.values(chances).reduce((a, b) => a + b, 0);
    for (const [k, v] of Object.entries(chances)) if ((n -= v) < 0) return k;
  }
  // Another tool from the same batch: the coarse machining lines stay, the fine lines are its own.
  function sister(rnd, list, from, to, fresh) {
    const out = list.filter((l) => l.coarse), least = fresh.least * 0.9;
    for (const l of lines(rnd, from, to, fresh)) if (out.every((q) => Math.abs(q.x - l.x) > least)) out.push(l);
    return out.sort((a, b) => a.x - b.x);
  }

  // ---------- toolmarks ----------
  const WIDTHS = [1.9, 2.4, 2.9, 3.4], STRIP_LINES = { gap: 0.09, least: 0.05 };
  function tryStrip(rnd, kind, level) {
    const width = rnd.pick(WIDTHS), other = kind === 'class' ? rnd.pick(WIDTHS.filter((w) => Math.abs(w - width) > 0.4)) : width;
    const blade = lines(rnd, 0, width, { ...STRIP_LINES, coarse: kind === 'sub' ? 0.72 : 0.12 });
    const second = kind === 'same' || kind === 'few' || kind === 'none' ? blade : kind === 'sub' ? sister(rnd, blade, 0, width, { gap: 0.16, least: 0.06 }) : lines(rnd, 0, other, { ...STRIP_LINES, coarse: 0.12 });
    const whole = kind === 'class' || (level === 1 && kind !== 'few');
    const part = whole ? width : kind === 'few' ? rnd.between(0.5, 0.75) : kind === 'none' ? rnd.between(0.5, 1.1) : Math.min(width, rnd.between(...(level === 2 ? [1.3, 1.9] : [1.05, 1.5])));
    const from = whole ? 0 : rnd.between(0, width - part), to = from + part;
    const a = kind === 'none' ? [] : wear(rnd, blade, from, to, { keep: kind === 'few' ? 0.62 : [0.95, 0.84, 0.74][level - 1], extra: [0.4, 1.2, 2][level - 1] });
    const b = wear(rnd, second, 0, other, { keep: [0.97, 0.94, 0.9][level - 1], extra: 0.4 });
    const own = kind === 'same' || kind === 'few' || kind === 'sub';
    const key = own ? compare(a, b, 0, [from, to]) : best(a, b, 1.4);
    const n = key.pairs.length;
    const good = { same: () => key.met && key.longest >= [7, 5, 4][level - 1], few: () => !key.met && n >= 2 && n <= 6, sub: () => n >= 6 && n >= 0.5 * a.length && n <= 0.85 * a.length && key.longest >= 3, diff: () => !key.met && key.longest <= 4, class: () => !key.met, none: () => true }[kind]();
    return good && { a, b, from, to, width, other, key, whole };
  }
  function buildStrip(code, mode, level, kind) {
    let r, n = 0;
    do r = tryStrip(random(`${code} ${n++}`), kind, level); while (!r);
    const rnd = random(`${code} place`), room = Marks.STRIP.mm;
    const place = (from, to) => (room - from - to) / 2 + rnd.between(-0.25, 0.25);
    const offA = place(r.from, r.to);
    const offB = place(0, r.other);
    const move = offA + r.key.shift - offB;
    const rough = kind === 'none' ? 1 : [0.05, 0.28, 0.5][level - 1];
    return { ...r, offA, offB, move, start: rnd.pick([-1, 1]) * rnd.between(0.35, 0.8) + move, make: () => [
      Marks.strip(`${code} a`, { lines: r.a, offset: offA, from: r.from, to: r.to, sharp: [r.from < 0.02, r.to > r.width - 0.02], rough }),
      Marks.strip(`${code} b`, { lines: r.b, offset: offB, from: 0, to: r.other, sharp: [true, true], rough: 0.05 })] };
  }
  // Counting: both marks are lined up already, at the true position or where another tool agrees best by chance.
  function buildCount(code, level) {
    for (let n = 0; ; n++) {
      const rnd = random(`${code} ${n}`), same = random(`${code} same`)() < 0.65, width = rnd.between(1.6, 2.1);
      const blade = lines(rnd, 0, width, { gap: 0.105, least: 0.062, coarse: 0.15 }), second = same ? blade : lines(rnd, 0, width, { gap: 0.105, least: 0.062, coarse: 0.15 });
      const a = wear(rnd, blade, 0, width, { keep: [0.88, 0.8, 0.72][level - 1], extra: level * 0.6, least: 0.06 }), b = wear(rnd, second, 0, width, { keep: [0.9, 0.84, 0.78][level - 1], extra: level * 0.6, least: 0.06 });
      const key = same ? compare(a, b, 0) : best(a, b, 0.3);
      if (key.pairs.length < (same ? 5 : 3) || (!same && key.met)) continue;
      const offA = (Marks.STRIP.mm - width) / 2, offB = offA + key.shift, rough = [0.03, 0.15, 0.3][level - 1];
      const make = () => [[a, offA, 'a'], [b, offB, 'b']].map(([l, offset, s]) => Marks.strip(`${code} ${s}`, { lines: l, offset, from: 0, to: width, sharp: [true, true], rough }));
      return { a, b, from: 0, to: width, key, same, offA, offB, move: 0, start: 0, make };
    }
  }

  // ---------- cartridge cases ----------
  const CASE_LINES = { gap: 0.17, least: 0.1 };
  const thick = (list) => list.map((l) => ({ ...l, s: l.s * 1.7 }));
  function gun(rnd) {
    return { pin: rnd.pick(Marks.PINS), breech: rnd.pick(Marks.BREECHES), ejector: rnd.pick(Marks.EJECTORS), ejectorShape: rnd.pick(['rect', 'triangle']) };
  }
  function buildCase(code, level, kind) {
    for (let n = 0; ; n++) {
      const rnd = random(`${code} ${n}`), one = gun(rnd), two = { ...one };
      let differs = null;
      if (kind === 'sub') one.breech = two.breech = rnd.pick(['parallel', 'arched', 'circular']);
      if (kind === 'class') {
        differs = rnd.pick(['pin', 'breech', 'ejector']);
        if (differs === 'ejector') two.ejector = rnd.pick(Marks.EJECTORS.filter((e) => Math.abs(e - one.ejector) >= 2));
        else two[differs] = rnd.pick((differs === 'pin' ? Marks.PINS : Marks.BREECHES).filter((k) => k !== one[differs]));
      }
      const face = (g, list) => list ?? lines(rnd, ...Marks.span(g.breech), { ...CASE_LINES, coarse: kind === 'sub' ? 0.65 : 0.2 });
      const la = face(one), own = kind === 'same' || kind === 'few', lb = own ? la : kind === 'sub' ? sister(rnd, la, ...Marks.span(one.breech), CASE_LINES) : face(two);
      const ca = lines(rnd, -2.2, 2.2, CASE_LINES), cb = own ? ca : lines(rnd, -2.2, 2.2, CASE_LINES);
      const keep = kind === 'few' ? 0.14 : [0.94, 0.82, 0.7][level - 1], worn = (l, s, k) => wear(rnd, l, ...s, { keep: k, extra: kind === 'few' ? 0.3 : level * 0.3, least: 0.09 });
      const a = worn(la, Marks.span(one.breech), keep), b = worn(lb, Marks.span(two.breech), 0.95), key = compare(a, b, 0), pairs = key.pairs.length;
      const good = { same: () => pairs >= [14, 10, 8][level - 1], few: () => pairs >= 1 && pairs <= 3 && a.length <= 6, sub: () => pairs >= 8 && pairs <= 0.85 * a.length, diff: () => pairs <= 6 && !key.met, class: () => pairs <= 6 && !key.met }[kind]();
      if (!good) continue;
      const cross = (g, l, k) => (g.breech === 'cross' ? thick(worn(l, [-2.2, 2.2], k)) : []), a2 = cross(one, ca, keep), b2 = cross(two, cb, 0.95);
      const rough = kind === 'few' ? 0.85 : [0.05, 0.3, 0.5][level - 1], turn = rnd.pick([-1, 1]) * rnd.between(35, 160);
      return { a, b, key, one, two, differs, move: 0, start: turn, make: () => [
        Marks.cartridge(`${code} a`, one, { lines: thick(a), lines2: a2, rough }), Marks.cartridge(`${code} b`, two, { lines: thick(b), lines2: b2, rough: 0.05 })] };
    }
  }

  function build(code) {
    const { mode, level } = parse(code), rnd = random(`exercise ${code}`), head = { code, mode, level };
    if (mode === 'L') return { ...head, ...buildCount(code, level) };
    if (mode === 'K') {
      const one = gun(rnd), l = lines(rnd, ...Marks.span(one.breech), CASE_LINES), l2 = one.breech === 'cross' ? lines(rnd, -2.2, 2.2, CASE_LINES) : [];
      const rough = [0.05, 0.4, 0.75][level - 1], keep = { keep: [1, 0.8, 0.6][level - 1], extra: 0 };
      return { ...head, one, start: rnd.pick([-1, 1]) * rnd.between(25, 170), make: () => [Marks.cartridge(code, one, { lines: thick(wear(rnd, l, -9, 9, keep)), lines2: thick(wear(rnd, l2, -9, 9, keep)), rough })] };
    }
    const kind = draw(rnd, SITUATIONS[mode][level - 1]);
    // What is known about the tool. Continuous machining lines are a warning, not an answer: they also come up when the marks differ.
    const along = kind === 'sub' || (level === 3 && (kind === 'diff' || kind === 'class') && rnd() < 0.5);
    return { ...head, kind, along, ...(mode === 'T' ? buildStrip(code, mode, level, kind) : buildCase(code, level, kind)) };
  }

  // ---------- scoring ----------
  const CONCLUSIONS = ['identification', 'inconclusive', 'elimination', 'unsuitable'];
  // right, careful (defensible, counts as correct) or wrong
  const ANSWERS = {
    same: { identification: 'right' }, few: { inconclusive: 'right' }, none: { unsuitable: 'right' }, class: { elimination: 'right' },
    diff: { elimination: 'right', inconclusive: 'careful' }, sub: { inconclusive: 'right', elimination: 'careful' },
  };
  function scoreConclusion(ex, choice, move) {
    let off = move - ex.move;
    if (ex.mode === 'H') off = ((off % 360) + 540) % 360 - 180;
    const aligned = Math.abs(off) <= ALIGNED[ex.mode];
    let verdict = ANSWERS[ex.kind][choice] ?? 'wrong';
    if (verdict === 'right' && choice === 'identification' && !aligned) verdict = 'loose'; // right, but the agreement was never on screen
    return { verdict, off: Math.abs(off), aligned, correct: verdict === 'right' || verdict === 'careful', falseMatch: choice === 'identification' && !['same', 'few'].includes(ex.kind), missed: ex.kind === 'same' && choice === 'elimination' };
  }
  // clicks: places in the numbers of mark a
  function scoreCount(ex, clicks, says) {
    const left = [...clicks], found = [], missed = [];
    for (const p of ex.key.pairs) {
      const near = left.map((c, i) => [Math.abs(c - p.x), i]).filter(([d]) => d <= CLICK).sort((a, b) => a[0] - b[0])[0];
      if (near) { left.splice(near[1], 1); found.push(p); } else missed.push(p);
    }
    const total = ex.key.pairs.length, lines = found.length >= 0.8 * total && left.length <= 0.2 * total;
    return { found, missed, extra: left, total, lines, says, criterion: says === ex.key.met, correct: lines && says === ex.key.met };
  }
  return { parse, newCode, build, scoreConclusion, scoreCount, CONCLUSIONS, ANSWERS, SITUATIONS, CLICK, ALIGNED };
})();
if (typeof module !== 'undefined') module.exports = Exercise;
globalThis.Exercise = Exercise;
