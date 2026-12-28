// node --test    (only invented data)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
for (const f of ['kit-text', 'kit', 'marks', 'exercise', 'text']) require(`./${f}.js`);
const read = (f) => fs.readFileSync(`${__dirname}/${f}`, 'utf8');
const some = (head, n) => Array.from({ length: n }, (_, i) => Exercise.build(`${head}-${String(i).padStart(4, '0')}`));

test('the criterion of Biasotti and Murdock: one group of six or two groups of three', () => {
  assert.deepEqual([[6], [5], [3, 3], [5, 2], [3, 2, 2], [4, 1, 3], []].map(Marks.criterion), [true, false, true, false, false, true, false]);
});

test('lines are compared by place, by ridge or groove and by height, and a single line ends a row', () => {
  const at = (...xs) => xs.map((x) => ({ x, s: 0.01, h: 0.7 }));
  const c = Marks.compare(at(1, 1.1, 1.2, 1.3, 1.4), at(0.5, 0.6, 0.7, 0.75, 0.8, 0.9), 0.5);
  assert.deepEqual([c.pairs.length, c.runs, c.met], [5, [3, 2], false]);
  const other = [{ x: 1, s: 0.01, h: -0.7 }, { x: 1.1, s: 0.01, h: 0.3 }, { x: 1.22, s: 0.01, h: 0.7 }];
  assert.equal(Marks.compare(at(1, 1.1, 1.2), other).pairs.length, 0);
});

test('codes: the same code gives the same exercise, and nonsense is refused', () => {
  assert.equal(Exercise.parse(' t2 4821 ').code, 'T2-4821');
  assert.deepEqual(['X1-0001', 'T4-0001', 'T1-01', ''].map(Exercise.parse), [null, null, null, null]);
  for (const code of ['L2-0007', 'T3-0007', 'K1-0007', 'H2-0007']) {
    const [a, b] = [Exercise.build(code), Exercise.build(code)];
    assert.equal(JSON.stringify(a), JSON.stringify(b));
    assert.deepEqual(a.make()[0].h, b.make()[0].h);
  }
});

test('every situation comes up, and its key fits the answer that counts as right', () => {
  for (const mode of ['T', 'H']) for (const level of [1, 2, 3]) {
    const all = some(`${mode}${level}`, 200);
    assert.deepEqual([...new Set(all.map((e) => e.kind))].sort(), Object.keys(Exercise.SITUATIONS[mode][level - 1]).sort());
    for (const e of all) {
      const n = e.key.pairs.length;
      if (e.kind === 'same') assert.ok(mode === 'T' ? e.key.met : n >= 8, e.code);
      if (e.kind === 'few' || e.kind === 'diff' || e.kind === 'class') assert.ok(!e.key.met, e.code);
      if (e.kind === 'none') assert.equal(e.a.length, 0);
      if (e.kind === 'sub') assert.ok(e.along && n >= 6 && n < e.a.length, e.code);
      if (e.kind === 'same' || e.kind === 'few') assert.ok(!e.along, e.code);
      if (e.kind === 'class') assert.ok(mode === 'T' ? Math.abs(e.width - e.other) > 0.4 : e.one[e.differs] !== e.two[e.differs], e.code);
    }
    if (level === 3) assert.ok(all.some((e) => e.along && e.kind !== 'sub')); // the note alone does not give the answer away
  }
});

// Mean height of every row, for a part of the picture; what the eye follows across the dividing line.
const rows = ({ h, W, H }, x0, x1, y0 = 0, y1 = H) => Float64Array.from({ length: y1 - y0 }, (_, j) => { let s = 0; for (let x = x0; x < x1; x++) s += h[(y0 + j) * W + x]; return s / (x1 - x0); });
function likeness(a, b, shift, from = 1, to = a.length) { // correlation of the slopes, with b moved down by shift rows
  let sab = 0, saa = 0, sbb = 0;
  for (let y = from; y < to; y++) { const j = y - shift; if (j < 1 || j >= b.length) continue; const p = a[y] - a[y - 1], q = b[j] - b[j - 1]; sab += p * q; saa += p * p; sbb += q * q; }
  return sab / Math.sqrt(saa * sbb);
}
test('the toolmark pictures agree at the position in the key, and other tools do not agree anywhere', () => {
  for (const e of [...some('T1', 14), ...some('T2', 14)].filter((q) => q.kind === 'same' || q.kind === 'diff')) {
    const [a, b] = e.make().map((m) => rows(m, 560, 640)), at = Math.round(e.move * Marks.STRIP.px), part = [e.from, e.to].map((x) => Math.round((e.offA + x) * Marks.STRIP.px)); // only where the mark is
    let best = [-1, 0];
    for (let s = -500; s <= 500; s++) { if (part[0] - s < 0 || part[1] - s > b.length) continue; const c = likeness(a, b, s, ...part); if (c > best[0]) best = [c, s]; }
    if (e.kind === 'same') { assert.ok(Math.abs(best[1] - at) <= 2, `${e.code}: ${best} instead of ${at}`); assert.ok(best[0] > 0.6, `${e.code}: ${best}`); } else assert.ok(best[0] < 0.6, `${e.code}: ${best}`);
  }
});
test('the cartridge case pictures agree in the primer only when they come from the same pistol', () => {
  for (const e of some('H1', 16).filter((q) => q.kind !== 'class')) {
    const [a, b] = e.make().map((m) => rows(m, 495, 505, 300, 395)); // above the firing pin
    const c = likeness(a, b, 0);
    assert.ok(e.kind === 'same' ? c > 0.7 : c < 0.7, `${e.code} ${e.kind}: ${c}`);
  }
});

test('conclusions: right, defensible, not lined up and wrong', () => {
  const ex = (kind, mode = 'T') => ({ kind, mode, move: 1 }), v = (kind, c, move = 1, mode) => Exercise.scoreConclusion(ex(kind, mode), c, move).verdict;
  assert.deepEqual([v('same', 'identification'), v('same', 'identification', 1.1), v('same', 'inconclusive'), v('few', 'inconclusive'), v('few', 'identification')], ['right', 'loose', 'wrong', 'right', 'wrong']);
  assert.deepEqual([v('diff', 'elimination', 9), v('diff', 'inconclusive'), v('sub', 'identification'), v('sub', 'elimination'), v('none', 'unsuitable'), v('class', 'inconclusive')], ['right', 'careful', 'wrong', 'careful', 'right', 'wrong']);
  assert.equal(v('same', 'identification', 360, 'H'), 'right'); // one degree off, the other way round
  assert.ok(Exercise.scoreConclusion(ex('sub'), 'identification', 1).falseMatch && Exercise.scoreConclusion(ex('same'), 'elimination', 1).missed);
});

test('counting: every line once, extra clicks and the criterion', () => {
  for (const e of some('L2', 40)) {
    const xs = e.key.pairs.map((p) => p.x + 0.01);
    let s = Exercise.scoreCount(e, xs, e.key.met);
    assert.ok(s.correct && !s.missed.length && !s.extra.length, e.code);
    s = Exercise.scoreCount(e, [...xs, xs[0]], !e.key.met);
    assert.ok(s.extra.length === 1 && !s.criterion && !s.correct, e.code);
    assert.equal(Exercise.scoreCount(e, [], true).found.length, 0);
  }
});

// ---------- the same in every tool: keep these ----------

test('tables: separators, quotes and numbers', () => {
  assert.deepEqual(Kit.parseCsv('\uFEFFa;b\r\n"x;1";"say ""hi"""\r\n\r\n'), [['a', 'b'], ['x;1', 'say "hi"']]);
  assert.deepEqual(Kit.parseCsv('a,b\n1,\n'), [['a', 'b'], ['1', '']]);
  assert.deepEqual(['12,4', '1.234,5', '1,234.5', '1.234.567', '-0.5', '1e-3', 'A1', '', '1,2,3'].map(Kit.number), [12.4, 1234.5, 1234.5, 1234567, -0.5, 0.001, null, null, null]);
  assert.equal(Kit.toCsv([['a;b', 1.5, '=1+1', '-3', null]], 'nl'), `\uFEFF"a;b";1,5;'=1+1;-3;\r\n`);
  assert.ok(Kit.isNewer('1.10.0', '1.9.3') && !Kit.isNewer('1.0.0', '1.0.0') && !Kit.isNewer('0.9.9', '1.0.0'));
});

test('Dutch and English have the same texts, and every text that is used exists', () => {
  const gaps = (s) => [...JSON.stringify(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const T of [TEXT, KIT_TEXT]) {
    assert.deepEqual(Object.keys(T.nl).sort(), Object.keys(T.en).sort());
    for (const k of Object.keys(T.nl)) {
      assert.deepEqual(gaps(T.nl[k]), gaps(T.en[k]), k);
      assert.equal(Array.isArray(T.nl[k]) && T.nl[k].length, Array.isArray(T.en[k]) && T.en[k].length, k);
    }
  }
  const source = read('index.html') + read('app.js') + read('kit.js');
  for (const [, k] of source.matchAll(/(?:data-t="|\bt\(')(\w+)["']/g)) if (!k.endsWith('_')) assert.ok(k in TEXT.nl || k in KIT_TEXT.nl, k);
});

test('every element that the code asks for is on the page', () => {
  const html = read('index.html') + ['files', 'hint'].map((id) => ` id="${id}"`).join(''); // this tool opens no files, so it leaves those two out
  for (const [, id] of (read('app.js') + read('kit.js')).matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

test('the build is one file that loads nothing from elsewhere', () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const html = read(`dist/${TOOL.file}`);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href="(?!data:)|@import/);
});
