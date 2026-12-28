'use strict';
// The screen. kit.js supplies $, el, t, num, recall, remember and start.
const INK = { mine: '#3d8bff', good: '#25d07a', odd: '#ff9a3d', bad: '#ff4d5e' };
const DEFAULT_LAMP = { L: 90, T: 90, K: 60, H: 60 };
let mode = recall('mode', 'L'), level = recall('level', 1), ex = null, answer = null, message = null, lamp = 90, hidden = false;

// ---------- the microscope ----------
const field = new Field($('view'), {
  onPoint: (y) => {
    if (!answer || answer.score) return;
    const x = y - ex.offA, i = answer.clicks.findIndex((c) => Math.abs(c - x) < 0.02);
    if (i >= 0) answer.clicks.splice(i, 1); else if (x > -0.05 && x < ex.to + 0.05) answer.clicks.push(x);
    render();
  },
  onMove: (v) => moveTo(v),
  onView: () => {
    const wide = [5, 2, 1, 0.5, 0.2, 0.1].find((mm) => mm * field.zoom <= 160) ?? 0.1;
    $('scale').style.width = `${wide * field.zoom + 19}px`;
    $('scaleText').textContent = `${num(wide)} mm`;
  },
  draw: drawAnswer,
});
const turns = () => mode === 'K' || mode === 'H';
const moves = () => mode !== 'L';
const degrees = (v) => ((v % 360) + 360) % 360;
function moveTo(v) {
  field.move = turns() ? degrees(v) : Math.max(-Marks.STRIP.mm, Math.min(Marks.STRIP.mm, v));
  showStage();
  field.paint();
}
function showStage() {
  const a = turns() ? `${num(Math.round(degrees(field.move) * 10) % 3600 / 10, 1)}°` : `${num(field.move, 3)} mm`;
  Object.assign(moveWheel, turns() ? { fine: 0.25, step: 0.5 } : { fine: 0.004, step: 0.005 });
  moveWheel.set(field.move, a);
  $('moveText').textContent = moves() ? a : '';
  $('moveWheel').ariaDisabled = !moves();
  lampWheel.set(lamp, `${num(lamp, 0)}°`);
  $('lampText').textContent = `${num(lamp, 0)}°`;
}
const moveWheel = new Wheel($('moveWheel'), { onTurn: (v) => ex && moveTo(v) });
const lampWheel = new Wheel($('lampWheel'), { fine: 1, step: 5, min: 0, max: 180, onTurn: (v) => { lamp = v; field.angle = (lamp * Math.PI) / 180; showStage(); field.paint(); } });

// ---------- exercises ----------
let job = 0;
async function open(code) {
  const mine = ++job;
  ({ mode, level } = Exercise.parse(code));
  remember('mode', mode); remember('level', level);
  ex = answer = message = null; hidden = false;
  render();
  await new Promise((done) => setTimeout(done, 30)); // lets the screen show that it is working
  if (mine !== job) return;
  const made = Exercise.build(code), maps = made.make();
  ex = made;
  answer = { L: () => ({ clicks: [], score: null }), K: () => ({}), T: () => ({ score: null }), H: () => ({ score: null }) }[mode]();
  lamp = DEFAULT_LAMP[mode];
  field.angle = (lamp * Math.PI) / 180;
  field.show(maps, { round: turns(), move: turns() ? degrees(ex.start) : ex.start, free: moves(), pointing: mode === 'L', look: mode === 'H' ? 5.2 : 0 });
  render();
}
const fresh = () => open(Exercise.newCode(mode, level));

// ---------- results on this device ----------
function record(what, right) {
  const all = recall('results', {}), r = (all[what] ??= [0, 0]);
  r[0]++; if (right) r[1]++;
  remember('results', all);
}

// ---------- the answer on the picture ----------
function bar(pen, x, y, side, colour, { length = 34, dash = [], wide = 4 } = {}) { // a line that ends at the dividing line
  pen.setLineDash(dash);
  for (const [w, c] of [[wide + 2.5, '#000a'], [wide, colour]]) { pen.lineWidth = w; pen.strokeStyle = c; pen.beginPath(); pen.moveTo(x + side * 4, y); pen.lineTo(x + side * length, y); pen.stroke(); }
  pen.setLineDash([]);
}
function drawAnswer(pen, hair) {
  if (!ex || !answer || hidden) return;
  const y = (x) => field.toScreen(0, ex.offA + x)[1], both = (at, colour, more) => { bar(pen, hair, at, -1, colour, more); bar(pen, hair, at, 1, colour, more); };
  if (mode === 'L' && !answer.score) return answer.clicks.forEach((c) => both(y(c), INK.mine));
  if (mode === 'L') {
    for (const p of answer.score.found) both(y(p.x), INK.good);
    for (const p of answer.score.missed) both(y(p.x), INK.odd, { dash: [7, 4] });
    for (const c of answer.score.extra) both(y(c), INK.bad, { length: 20 });
    return runLabels(pen, hair, ex.key, y);
  }
  if (mode === 'T' && answer.score) {
    for (const l of ex.key.all) if (l.a && l.b) both(y(l.x), INK.good); else bar(pen, hair, y(l.x), l.a ? -1 : 1, INK.odd, { length: 20, dash: [3, 3], wide: 3 });
    return runLabels(pen, hair, ex.key, y);
  }
  if (mode === 'H' && answer.score && ex.kind !== 'class') {
    const x = field.toMm(hair, 0)[0], cross = Marks.crossing[ex.one.breech], seen = (v) => Math.hypot(x, v) < Marks.CASE.primer && Marks.inPin(ex.one.pin, x, v) > 0.06;
    for (const l of ex.key.all) for (const v of cross(l.x, x)) if (seen(v)) {
      const at = field.toScreen(0, v)[1];
      if (l.a && l.b) both(at, INK.good, { length: 26 }); else bar(pen, hair, at, l.a ? -1 : 1, INK.odd, { length: 16, dash: [3, 3], wide: 3 });
    }
  }
}
function runLabels(pen, hair, key, y) { // the length of every row of three or more
  pen.font = '600 15px system-ui, sans-serif';
  pen.textBaseline = 'middle';
  key.runs.forEach((n, i) => {
    if (n < 3) return;
    const part = key.pairs.filter((p) => p.run === i), [from, to] = [y(part[0].x), y(part[part.length - 1].x)], x = hair + 46;
    pen.strokeStyle = '#000a'; pen.lineWidth = 5; pen.beginPath(); pen.moveTo(x, from); pen.lineTo(x, to); pen.stroke();
    pen.strokeStyle = INK.good; pen.lineWidth = 2.5; pen.beginPath(); pen.moveTo(x, from); pen.lineTo(x, to); pen.stroke();
    pen.fillStyle = '#0c1713e0'; pen.fillRect(x + 6, (from + to) / 2 - 13, 34, 26);
    pen.fillStyle = '#fff'; pen.textAlign = 'center'; pen.fillText(n, x + 23, (from + to) / 2 + 1);
  });
}

// ---------- the sheet ----------
const part = (...kids) => el('div', { className: 'part' }, ...kids.filter(Boolean));
const title = (key, vars) => el('h2', {}, t(key, vars));
const say = (text, className = '') => el('p', { className }, text);
const button = (key, onclick, props = {}) => el('button', { type: 'button', onclick, ...props }, t(key));
function choices(keys, text, given, right, pick, extra = '') {
  return el('div', { className: `answers ${extra}` }, ...keys.map((k) => el('button', { type: 'button', disabled: given !== undefined, className: given === undefined ? '' : k === right ? 'right' : k === given ? 'wrong' : '', onclick: () => pick(k) }, text(k))));
}
function legend(...rows) {
  return el('ul', { className: 'legend' }, ...rows.filter(Boolean).map(([colour, text, n, thin]) => { const i = el('i', { className: thin ? 'thin' : '' }); i.style.color = colour; return el('li', {}, i, el('span', {}, text), el('b', {}, n === undefined ? '' : num(n))); }));
}
const toggle = () => button(hidden ? 'showAnswer' : 'hideAnswer', () => { hidden = !hidden; render(); });
const runsText = (runs) => { const list = runs.filter((n) => n >= 3).sort((a, b) => b - a); return list.length ? t('runs', { list: list.join(', ') }) : t('runsNone'); };

function formL() {
  const a = answer, s = a.score;
  if (!s) {
    const done = (says) => { a.score = Exercise.scoreCount(ex, a.clicks, says); record('lines', a.score.lines); record('criterion', a.score.criterion); render(); };
    return [part(title('askLines'), say(t('linesHow')), say(t('linesCount', { n: a.clicks.length }), 'dim')),
      part(title('askCriterion'), say(t('criterionIs')), el('div', { className: 'answers pair' }, button('yes', () => done(true), { disabled: !a.clicks.length }), button('no', () => done(false), { disabled: !a.clicks.length })))];
  }
  return [part(title('linesFound', { n: s.found.length, total: s.total }), legend([INK.good, t('l_found'), s.found.length], [INK.odd, t('l_missed'), s.missed.length, true], [INK.bad, t('l_extra'), s.extra.length]), say(t('linesPass'), 'dim')),
    part(say(t(ex.key.met ? 'metYes' : 'metNo'), s.criterion ? 'good' : 'bad'), say(runsText(ex.key.runs)), say(t(ex.same ? 'countSame' : 'countDifferent')), !ex.same && say(t('chanceTip')), toggle())];
}
function formK() {
  const a = answer, one = ex.one, out = [], ask = (key, field_, keys, right, text, extra) => part(title(key), choices(keys, text, a[field_], right, (k) => { a[field_] = k; record(field_, k === right); if (field_ === 'ejector') moveTo(0); render(); }, extra),
    a[field_] !== undefined && say(a[field_] === right ? t('right') : t('itWas', { x: text(right) }), a[field_] === right ? 'good' : 'bad'), a[field_] !== undefined && say(t(`why_${field_}${field_ === 'ejector' ? '' : `_${right}`}`)));
  out.push(ask('askPin', 'pin', Marks.PINS, one.pin, (k) => t('pin_' + k)));
  if (a.pin !== undefined) out.push(ask('askBreech', 'breech', Marks.BREECHES, one.breech, (k) => t('breech_' + k), 'pair'));
  if (a.breech !== undefined) out.push(ask('askEjector', 'ejector', Marks.EJECTORS, one.ejector, (k) => t('hour', { n: k }), 'four'));
  return out;
}
function formCompare() {
  const a = answer, s = a.score, note = part(el('p', { className: 'note' }, `${t(`known_${mode}`)} ${t(`edge_${mode}_${ex.along ? 'along' : 'cross'}`)}`));
  if (!s) {
    return [part(title(`askCompare_${mode}`), say(t(`compareHow_${mode}`))), note, part(title('askConclusion'), choices(Exercise.CONCLUSIONS, (k) => t('c_' + k), undefined, null, (k) => {
      a.choice = k;
      a.score = Exercise.scoreConclusion(ex, k, field.move);
      record(`conclusion_${mode}`, a.score.correct);
      if (a.score.falseMatch) record('falseMatch', false);
      if (a.score.missed) record('falseExclusion', false);
      moveTo(ex.move); // show the position where the marks agree, or agree best
      render();
    }))];
  }
  const right = s.verdict === 'loose' ? 'loose' : s.verdict, key = ex.key, wide = () => ({ n: num(ex.width, 1), m: num(ex.other, 1) });
  const why = ex.kind === 'class' ? (mode === 'T' ? t('why_class_T', wide()) : t('why_class_H', { x: t('differs_' + ex.differs) })) : t(`why_${ex.kind}`);
  const counts = ex.kind === 'none' || (ex.kind === 'class' && mode === 'H') ? null : t(`shared_${mode}`, { n: key.pairs.length, total: key.all.length });
  return [part(title(['same', 'few', 'none'].includes(ex.kind) ? 'truthSame_' + mode : 'truthDifferent_' + mode), say(t('youSaid', { c: t('c_' + a.choice) })), say(t('v_' + right, { best: t('c_' + Object.keys(Exercise.ANSWERS[ex.kind])[0]) }), { right: 'good', careful: 'good', loose: 'warn', wrong: 'bad' }[s.verdict]), say(why)),
    part(counts && say(counts), counts && mode === 'T' && say(`${runsText(key.runs)} ${t(key.met ? 'metYes' : 'metNo')}`),
      counts && ['same', 'few', 'sub'].includes(ex.kind) && say(s.aligned ? t('aligned') : t('off_' + mode, { x: num(s.off, mode === 'T' ? 2 : 0) }), s.aligned ? '' : 'warn'),
      counts && !['same', 'few', 'sub'].includes(ex.kind) && say(t(`seeBest_${mode}`)),
      counts && legend([INK.good, t('l_both')], [INK.odd, t('l_one'), undefined, true]), counts && toggle())];
}

function renderHelp() {
  for (const k of ['controls', 'sources']) $(k).replaceChildren(...TEXT[lang][k].map((x) => el('li', {}, ...(Array.isArray(x) ? [el('a', { href: x[1], target: '_blank', rel: 'noreferrer' }, x[0])] : [x]))));
  $('conclusions').replaceChildren(...Exercise.CONCLUSIONS.flatMap((k) => [el('dt', {}, t('c_' + k)), el('dd', {}, t('means_' + k))]));
  const all = recall('results', {}), row = (k, text) => el('tr', {}, el('th', { scope: 'row' }, t('r_' + k)), el('td', {}, text));
  const rows = ['lines', 'criterion', 'conclusion_T', 'pin', 'breech', 'ejector', 'conclusion_H'].filter((k) => all[k]).map((k) => row(k, t('ofTotal', { n: all[k][1], total: all[k][0] })));
  $('results').replaceChildren(...(rows.length ? rows : [el('tr', {}, el('td', {}, t('noResults')))]), ...['falseMatch', 'falseExclusion'].filter((k) => all[k]).map((k) => row(k, num(all[k][0]))));
  $('clear').hidden = !rows.length;
  showProgress($('results'), ['lines', 'criterion', 'conclusion_T', 'pin', 'breech', 'ejector', 'conclusion_H'].filter((k) => all[k]).map((k) => [...bothNames('r_' + k), all[k][1], all[k][0]]));
}
function render() {
  document.querySelectorAll('#modes button').forEach((b) => b.setAttribute('aria-current', b.dataset.mode === mode));
  document.querySelectorAll('#levels input').forEach((i) => { i.checked = Number(i.value) === level; });
  for (const [id, key] of [['zoomIn', 'zoomIn'], ['zoomOut', 'zoomOut']]) { $(id).title = t(key); $(id).ariaLabel = t(key); }
  $('moveName').textContent = t(turns() ? 'turn' : 'shift');
  $('moveWheel').ariaLabel = $('moveName').textContent; $('lampWheel').ariaLabel = t('lamp');
  $('nameA').textContent = t(turns() ? 'caseA' : 'markA'); $('nameB').textContent = t(turns() ? 'caseB' : 'markB');
  $('nameB').hidden = mode === 'K'; $('nameA').hidden = mode === 'K';
  $('view').ariaLabel = t(`picture_${mode}`);
  $('busy').hidden = !!ex;
  $('status').textContent = message ? t(message) : '';
  if (ex) { $('code').value = ex.code; showStage(); }
  const held = document.activeElement?.closest('#task') && [...$('task').querySelectorAll('button')].indexOf(document.activeElement);
  $('task').replaceChildren(...(ex && answer ? { L: formL, K: formK, T: formCompare, H: formCompare }[mode]() : []));
  if (typeof held === 'number' && held >= 0) ([...$('task').querySelectorAll('button')].slice(held).find((b) => !b.disabled) ?? $('next')).focus({ preventScroll: true }); // the sheet is built again after every answer
  renderHelp();
  field.paint();
}

document.querySelectorAll('#modes button').forEach((b) => { b.onclick = () => { if (b.dataset.mode !== mode) open(Exercise.newCode(b.dataset.mode, level)); }; });
document.querySelectorAll('#levels input').forEach((i) => { i.onchange = () => open(Exercise.newCode(mode, Number(i.value))); });
$('codeForm').onsubmit = (e) => {
  e.preventDefault();
  const c = Exercise.parse($('code').value);
  if (c) open(c.code); else { message = 'badCode'; $('status').textContent = t('badCode'); }
};
$('zoomIn').onclick = () => field.zoomBy(1.4);
$('zoomOut').onclick = () => field.zoomBy(1 / 1.4);
$('zoomAll').onclick = () => { field.look = 0; field.whole(); };
$('next').onclick = fresh;
start();
$('clear').onclick = () => { remember('results', {}); render(); };
fresh();
