// node look.js    (needs Playwright, which is not part of the tool)
// Does exercises of each kind in a real browser, with mouse and keyboard, and saves pictures in shots/.
// Fails on an error in the program, a refused connection, a wrong score or a page that is wider than the screen.
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
const { Exercise } = (require('./marks.js'), { Exercise: require('./exercise.js') });
const find = (head, want) => { for (let n = 0; ; n++) { const code = `${head}-${String(n).padStart(4, '0')}`; if (want(Exercise.build(code))) return code; } };
const codes = { same: find('T1', (e) => e.kind === 'same'), diff: find('T1', (e) => e.kind === 'diff'), class: find('T1', (e) => e.kind === 'class'), few: find('T2', (e) => e.kind === 'few'), none: find('T2', (e) => e.kind === 'none'), sub: find('T3', (e) => e.kind === 'sub'),
  case: find('H1', (e) => e.kind === 'same' && e.one.breech === 'arched'), caseSub: find('H3', (e) => e.kind === 'sub'), caseFew: find('H2', (e) => e.kind === 'few'), caseClass: find('H1', (e) => e.kind === 'class') };
const views = [['nl-NL', 'light', 1280, 800], ['en-GB', 'dark', 1280, 800], ['nl-NL', 'dark', 390, 844], ['en-GB', 'light', 390, 844]];
(async () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const browser = await chromium.launch(), problems = [];
  await Promise.all(views.map(async ([locale, colorScheme, width, height]) => {
    const name = `${locale.slice(0, 2)}-${colorScheme}-${width}`;
    const context = await browser.newContext({ locale, colorScheme, viewport: { width, height }, deviceScaleFactor: 2 });
    await context.route(/^https?:/, (r) => r.abort()); // no real requests during a test
    const page = await context.newPage();
    const check = (ok, what) => { if (!ok) problems.push(`${name}: ${what}`); };
    page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) problems.push(`${name}: ${m.text()}`); });
    await page.goto(`file://${__dirname}/dist/${TOOL.file}`);
    const shot = async (part) => {
      const over = await page.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...['sheet', 'about'].map((id) => $(id).scrollWidth - $(id).clientWidth)));
      check(over <= 0, `${part}: ${over} px too wide`);
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${__dirname}/shots/${name}-${part}.png`, fullPage: width < 900 });
    };
    const load = async (code) => {
      await page.fill('#code', code);
      await page.press('#code', 'Enter');
      await page.waitForFunction((c) => ex?.code === c && answer && document.querySelector('#task').children.length, code, { timeout: 60000 });
      await page.waitForTimeout(120);
    };
    const pick = (key) => page.evaluate((k) => t(k), key).then((text) => page.locator('#task').getByRole('button', { name: text, exact: true }).click());
    const near = () => page.evaluate(() => { const d = field.move - ex.move; return Math.abs(mode === 'H' ? ((d % 360) + 540) % 360 - 180 : d); });
    // Drags the stage to the right position with the mouse, as a person would, and does the last bit with the keyboard.
    const align = async () => {
      const at = await page.evaluate(() => { field.canvas.scrollIntoView({ block: 'center' }); const r = field.canvas.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, dy: (ex.move - field.move) * field.zoom, turn: ((ex.move - field.move) % 360 + 540) % 360 - 180, round: mode === 'H' }; });
      const x = at.x + at.w * 0.8, y = at.y + at.h / 2;
      await page.mouse.move(x, y); await page.mouse.down();
      if (!at.round) await page.mouse.move(x, y + at.dy, { steps: 5 });
      else { const a = Math.max(-60, Math.min(60, at.turn)) * Math.PI / 180, r = at.w * 0.3; await page.mouse.move(at.x + at.w / 2 + r * Math.cos(a), y + r * Math.sin(a), { steps: 8 }); }
      await page.mouse.up();
      await page.focus('#view');
      for (let n = 0; n < 400 && await near() > (at.round ? 1 : 0.006); n++) await page.keyboard.press(await page.evaluate(() => { const d = mode === 'H' ? ((ex.move - field.move) % 360 + 540) % 360 - 180 : ex.move - field.move; return (Math.abs(d) > (mode === 'H' ? 6 : 0.06) ? 'Shift+' : '') + (d > 0 ? 'ArrowDown' : 'ArrowUp'); }));
      check(await near() <= (at.round ? 1 : 0.006), 'could not line up');
    };
    const verdict = () => page.evaluate(() => answer.score.verdict);

    await load('L1-0001');
    const pairs = await page.evaluate(() => { field.canvas.scrollIntoView({ block: 'center' }); const r = field.canvas.getBoundingClientRect(); return ex.key.pairs.map((p) => [r.x + r.width * 0.5 - 30, r.y + field.toScreen(0, ex.offA + p.x)[1]]); });
    for (const p of pairs.slice(1)) await page.mouse.click(...p); // one missed
    await shot('lines');
    await pick(await page.evaluate(() => (ex.key.met ? 'yes' : 'no')));
    const s = await page.evaluate(() => ({ found: answer.score.found.length, extra: answer.score.extra.length, correct: answer.score.correct }));
    check(s.found === pairs.length - 1 && s.extra === 0 && s.correct, `lines: ${JSON.stringify(s)} of ${pairs.length}`);
    await shot('lines-done');

    await load(codes.same);
    await shot('tool');
    await pick('c_identification');
    check(await verdict() === 'loose', 'an identification without lining up should not count');
    await load(codes.same);
    await align();
    await shot('tool-aligned');
    await pick('c_identification');
    check(await verdict() === 'right', 'toolmark: should be right');
    await shot('tool-done');
    for (const [k, c, v] of [['diff', 'inconclusive', 'careful'], ['class', 'elimination', 'right'], ['few', 'inconclusive', 'right'], ['none', 'unsuitable', 'right'], ['sub', 'identification', 'wrong']]) {
      await load(codes[k]);
      if (k !== 'none') await align();
      if (width > 900 && lightShots(name)) await shot(`tool-${k}-open`);
      await pick(`c_${c}`);
      check(await verdict() === v, `${k}: ${await verdict()}`);
      if (width > 900) await shot(`tool-${k}`);
    }

    await load('K1-0003');
    await shot('features');
    const one = await page.evaluate(() => ex.one);
    await pick(`pin_${one.pin}`); await pick(`breech_${one.breech}`);
    await page.evaluate((h) => t('hour', { n: h }), one.ejector).then((n) => page.locator('#task').getByRole('button', { name: n, exact: true }).click());
    check(await page.locator('#task .good').count() === 3, 'features: not everything was correct');
    await page.evaluate(() => moveTo(0));
    await shot('features-done');

    await load(codes.case);
    await shot('case');
    await align();
    await shot('case-aligned');
    await pick('c_identification');
    check(await verdict() === 'right', 'case: should be right');
    await shot('case-done');
    if (width > 900) for (const k of ['caseSub', 'caseFew', 'caseClass']) { await load(codes[k]); await align(); await shot(k); }

    // The keyboard alone also places a line.
    await load('L1-0002');
    await page.focus('#view');
    for (const k of ['ArrowDown', 'Shift+ArrowUp', '+', 'Enter']) await page.keyboard.press(k);
    check(await page.evaluate(() => answer.clicks.length === 1), 'keyboard: no line placed');
    await page.click('#help');
    await shot('help');
    await context.close();
  }));
  await browser.close();
  console.log(codes, problems.length ? problems.join('\n') : 'No problems. Now look at the pictures in shots/.');
  process.exitCode = problems.length ? 1 : 0;
})();
const lightShots = (name) => name.includes('light');
