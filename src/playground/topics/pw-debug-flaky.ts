// Debugging, reporting and flaky tests as a model. A Playwright test (robot, left) runs the same search test again and
// again; each run lights one tile on the floor: green passed, rose failed, amber flaky (failed, then passed on a retry).
// The page asks a slow API server (right), and the test reads after a fixed sleep, so some runs lose the race. The
// chapters: the same test fails sometimes; retries turn red into "flaky", not into fixed; the trace viewer replays the
// failed run and shows the read came too early; the usual causes (a second worker on the same user's data); the fix,
// proven with --repeat-each=20 --retries=0. The last chapter hands over the cause, the fix, retries and the run count.
import { button, seg, slider, toggle } from '../engine/controls';
import type { Plane, Pose, Prism, Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, paint, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: 0.5, el: 0.6, zoom: 0.85, fx: 0, fy: 0 };
const MAX = 20;
type Cause = 'timing' | 'data' | 'order';
type Res = 'passed' | 'flaky' | 'failed';

/* ---------- the flake model: each try fails with the cause's chance, unless the cause is fixed ---------- */
const CHANCE: Record<Cause, number> = { timing: 0.3, data: 0.2, order: 0.15 };
const SEED: Record<Cause, number> = { timing: 22, data: 2, order: 3 }; // timing 22: ten plain runs show 3 reds, and with retries: 2 none stays red
/** a seeded hash in [0, 1): the same run of the same test always rolls the same, so every replay is reproducible */
function roll(n: number) {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 2 ** 32;
}
const fails = (c: Cause, fixed: boolean, run: number, attempt: number) => !fixed && roll(SEED[c] * 1009 + run * 31 + attempt * 7919) < CHANCE[c];
/** run `run` with up to `retries` retries: how many tries failed, and what the report calls it */
function outcome(c: Cause, fixed: boolean, run: number, retries: number): { lost: number; res: Res } {
  let lost = 0;
  while (lost <= retries && fails(c, fixed, run, lost)) lost++;
  return { lost, res: lost === 0 ? 'passed' : lost > retries ? 'failed' : 'flaky' };
}
const results = (c: Cause, fixed: boolean, n: number, retries: number) => [...Array(n)].map((_, i) => outcome(c, fixed, i, retries));
const count = (rs: { res: Res }[], r: Res) => rs.filter((o) => o.res === r).length;
// the story's claims: ten plain runs show red and green; with retries: 2 they all end green, some flaky; a fix holds for 20
console.assert(count(results('timing', false, 10, 0), 'failed') > 0 && count(results('timing', false, 10, 0), 'passed') > 0, 'ten timing runs must mix pass and fail');
console.assert(count(results('timing', false, 10, 2), 'failed') === 0 && count(results('timing', false, 10, 2), 'flaky') > 0, 'retries must turn the fails into flaky');
console.assert((['timing', 'data', 'order'] as Cause[]).every((c) => count(results(c, true, MAX, 0), 'passed') === MAX && count(results(c, false, MAX, 0), 'failed') > 0), 'every cause flakes in 20 runs; every fix holds');

const FIRST_FAIL = results('timing', false, 10, 0).findIndex((o) => o.res === 'failed');
const TRACE = ["page.goto('/search')", "fill('laptop')", "click('Search')", 'waitForTimeout(1000)', "textContent('#results')"];
const CODE: Record<Cause, [string, string]> = {
  timing: ['waitForTimeout(1000); read once', "await expect(results).toHaveText(/laptop/)"],
  data: ["login('asha') in every worker", 'user = `asha-${testInfo.workerIndex}-${Date.now()}`'],
  order: ['test B needs the cart test A filled', 'each test fills its own cart (a fixture)'],
};
const NAME: Record<Cause, string> = { timing: 'TIMING · HARD WAIT', data: 'SHARED DATA', order: 'TEST ORDER' };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = m.roof;

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: 0, y: 0, w: 1000, d: 440, label: 'ONE TEST, RUN AGAIN AND AGAIN' });
  const bot = m.box({ x: -380, y: -80, w: 60, d: 40, h: 70, look: 'robot', labelAt: 'side', label: 'PLAYWRIGHT TEST', sub: 'search.spec.ts', tone: 'cyan', spec: 'PLAYWRIGHT TEST: the same search test, run many times with no code change.' });
  const api = m.box({ x: 370, y: -80, w: 80, d: 70, h: 100, label: 'API SERVER', sub: 'SOMETIMES SLOW', spec: 'API SERVER: the search page waits for it. Some days it answers in 0.5 s, some days in 1.5 s.' });
  const bot2 = m.box({ x: -330, y: 150, w: 50, d: 36, h: 56, look: 'robot', labelAt: 'side', label: 'WORKER 2', sub: 'ANOTHER TEST', tone: 'amber', spec: 'WORKER 2: a second test running at the same time, in its own worker.' });
  const db = m.box({ x: 40, y: -160, w: 60, d: 50, h: 60, look: 'db', label: "USER 'asha'", sub: 'ONE CART', spec: 'TEST DATA: one user and one cart, shared by every worker. Two tests change it at once.' });
  const TR = m.trace([[-345, -80], [325, -80]]);
  const toApi: Way[] = [R(bot), ...m.run(TR), R(api)];
  const tiles: Prism[] = [...Array(MAX)].map((_, i) =>
    m.box({ x: -180 + (i % 10) * 40, y: 100 + Math.floor(i / 10) * 44, w: 30, d: 30, h: 14, look: 'none', shadow: false, spec: `RUN ${i + 1}: one run of the same test. Green passed, rose failed, amber flaky.` }),
  );

  /* ---------- the HTML report, on a card above the API ---------- */
  const rep = card(k, m, { x: 250, y: 120, z: 150, w: 170, h: 100, face: 'full', centred: true, spec: 'HTML REPORT: passed (first try), flaky (failed, then passed on a retry), failed (every try).' });
  txt(k, rep.g, 12, 20, 'HTML REPORT', 'tpg-lbl-s');
  const RES: [Res, Color][] = [['passed', 'green'], ['flaky', 'amber'], ['failed', 'rose']];
  const repRows = RES.map(([, c], i) => txt(k, rep.g, 12, 46 + i * 20, '', 'tpg-lbl', c));
  const report = (p = 0, f = 0, x = 0) => [p, f, x].forEach((v, i) => (repRows[i].textContent = `${RES[i][0].toUpperCase()}   ${v}`));

  /* ---------- the trace viewer, on a card above the middle ---------- */
  const tr = card(k, m, { x: 90, y: -80, z: 210, w: 400, h: 150, face: 'full', centred: true, spec: 'TRACE VIEWER: the recorded run, action by action, with what the page looked like before and after each one.' });
  txt(k, tr.g, 12, 20, `TRACE · RUN ${FIRST_FAIL + 1} · ACTIONS`, 'tpg-lbl-s');
  const trRows = TRACE.map((s, i) => txt(k, tr.g, 12, 44 + i * 18, s, 'tpg-lbl'));
  const trNet = txt(k, tr.g, 12, 140, '', 'tpg-lbl-s');
  function traceAt(n: number) {
    trRows.forEach((r, i) => {
      r.textContent = `${i < n ? (i === TRACE.length - 1 ? '✗' : '✓') : '○'}  ${TRACE[i]}`;
      paint(r, i >= n ? '' : i === TRACE.length - 1 ? 'rose' : i === n - 1 ? 'cyan' : 'green');
    });
    trNet.textContent = n >= TRACE.length ? 'SAW “LOADING…” · NETWORK: /api/search ANSWERED AT 1.4 S' : '';
    paint(trNet, 'rose');
  }

  /* ---------- the cause and the fix, on a card above the data ---------- */
  const code = card(k, m, { x: -150, y: -160, z: 170, w: 260, h: 84, face: 'full', centred: true });
  const codeH = txt(k, code.g, 12, 20, '', 'tpg-lbl-s');
  const codeA = txt(k, code.g, 12, 46, '', 'tpg-lbl', 'rose');
  const codeB = txt(k, code.g, 12, 68, '', 'tpg-lbl', 'green');
  function showCode(c: Cause, fixed: boolean) {
    codeH.textContent = `CAUSE: ${NAME[c]}`;
    codeA.textContent = `✗  ${CODE[c][0]}`;
    codeB.textContent = fixed ? `✓  ${CODE[c][1]}` : '';
  }
  const CARDS: Plane[] = [rep, tr, code];
  CARDS.forEach((c) => readable(c));

  /* ---------- helpers ---------- */
  function tag(text: string, at: [number, number, number], c: Color, life = 1.6) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  const ABOVE_BOT: [number, number, number] = [bot.x + 40, bot.y + 60, 40];
  const paintTile = (o: Prism, c: Color | '') => m.tone(o, c);

  /**
   * Run the test `n` times on timeline `t` from `at`: each run hops to its tile and lights it; a failed try that is
   * retried lights rose, then amber when the retry passes. Ends with the report and a readout. Returns when it ends.
   */
  function runAll(t: gsap.core.Timeline, at: number, c: Cause, fixed: boolean, n: number, retries: number) {
    const rs = results(c, fixed, n, retries);
    const step = n > 12 ? 0.2 : 0.3;
    t.add(() => {
      tiles.forEach((o) => paintTile(o, ''));
      report();
      tag(`npx playwright test${n > 10 ? ` --repeat-each=${n}` : ''} --retries=${retries}`, ABOVE_BOT, 'cyan', n * step + 0.6);
    }, at);
    rs.forEach((o, i) => {
      const s = at + 0.3 + i * step;
      const tile = tiles[i];
      t.add(() => {
        m.send([R(bot), R(tile)], o.lost ? 'rose' : 'cyan', { speed: 1600 });
        if (i % 3 === 0) m.send(toApi, 'blue', { speed: 1800, size: 3 });
      }, s);
      t.add(() => {
        paintTile(tile, o.lost ? 'rose' : 'green');
        m.burst(tile.x, tile.y, 14, o.lost ? 'rose' : 'green', o.lost ? 10 : 4);
      }, s + 0.15);
      if (o.res === 'flaky') t.add(() => paintTile(tile, 'amber'), s + 0.15 + Math.min(step, 0.25));
    });
    const end = at + 0.6 + n * step;
    const p = count(rs, 'passed');
    const f = count(rs, 'flaky');
    const x = count(rs, 'failed');
    t.add(() => {
      report(p, f, x);
      const green = p + f;
      const value = retries && f ? `${green}/${n} GREEN · ${f} FLAKY` : x ? `${p}/${n} PASSED · FLAKY` : `${n}/${n} PASSED`;
      const sub = x ? `${x} FAILED, NO CODE CHANGE · ${NAME[c]}` : f ? 'RETRIES HID IT · --fail-on-flaky-tests TURNS IT RED' : fixed ? `FIX PROVEN: ${n} RUNS, NO RETRIES, NO FAILURE` : 'LUCKY THIS TIME · RUN IT MORE OFTEN';
      k.readout('THE RUNS', value, sub, x ? 'rose' : f ? 'amber' : 'green');
    }, end);
    return end + 0.4;
  }

  /* ---------- what each chapter shows ---------- */
  function scene(t: gsap.core.Timeline, n: number, on: Plane[], worker = false) {
    const show = (up: boolean, ...ps: Prism[]) => (up ? m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, 0, ...ps.filter((o) => o.alpha > 0.01)));
    show(true, plinth, bot, api, ...tiles.slice(0, n));
    show(false, ...tiles.slice(n));
    show(worker, bot2, db);
    m.drawTrace(t, 0.6, true, TR);
    m.fade(t, 0, false, ...CARDS.filter((p) => !on.includes(p) && p.alpha > 0.01));
    m.fade(t, 0.5, true, ...on.filter((p) => p.alpha < 0.99));
  }
  const blank = () => {
    tiles.forEach((o) => paintTile(o, ''));
    report();
  };

  /* ---------- your turn ---------- */
  const you = { cause: 'timing' as Cause, fixed: false, retries: false, n: MAX };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Flaky',
      title: 'Same test, same code, different result',
      body: '<p>The test searches, sleeps <code>1000</code> ms, then reads the results once. The <b>API server</b> answers in 0.5 s on a good run and 1.5 s on a slow one.</p><p>Run it 10 times: mostly green, sometimes red. A <b>flaky test</b> changes its result although the code did not.</p>',
      enter: blank,
      build(t) {
        m.fold(t, 0, HOME);
        scene(t, 10, [rep]);
        runAll(t, 2.4, 'timing', false, 10, 0);
        noteAt(k, m, t, 3, [api.x, api.y, api.H], [-60, 110], ['fast answer: pass', 'slow answer: it read too early'], 'amber');
      },
    },
    {
      mark: 'Retries',
      title: 'Retries hide a flake, they do not fix it',
      body: '<p>With <code>retries: 2</code> a failed test runs again in a <b>fresh worker</b>. Fail, then pass: the report says <b>flaky</b>, not passed.</p><p>The build stays green, so it is easy to ignore. Retries are a seatbelt. Treat the Flaky filter as a to-do list, or add <code>--fail-on-flaky-tests</code>.</p>',
      enter: blank,
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 10, [rep]);
        runAll(t, 1.2, 'timing', false, 10, 2);
      },
    },
    {
      mark: 'Trace',
      title: 'Replay the failed run in the trace viewer',
      body: '<p>With <code>trace: \'on-first-retry\'</code> the CI run keeps a recording. Open it with <code>npx playwright show-trace trace.zip</code>.</p><p>Read Errors, then Actions, then Network: the read saw <b>LOADING…</b>, and <code>/api/search</code> answered after it. A timing race.</p>',
      enter: () => traceAt(0),
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -40 });
        scene(t, 10, [tr]);
        TRACE.forEach((_, i) => t.add(() => traceAt(i + 1), 1.6 + i * 0.6));
        t.add(() => {
          m.burst(bot.x, bot.y, bot.H, 'rose', 16);
          tag('read too early', ABOVE_BOT, 'rose', 2);
          k.readout('THE TRACE', 'READ BEFORE THE API ANSWERED', 'THE SLEEP WAS 1.0 S · THE ANSWER CAME AT 1.4 S', 'rose');
        }, 1.6 + TRACE.length * 0.6);
      },
    },
    {
      mark: 'Causes',
      title: 'Timing, shared data, test order',
      body: '<p>Most flakes are timing: sleeps and one-time reads. Next come <b>shared data</b> (two workers change the same user\'s cart) and <b>test order</b> (test B needs what test A made).</p><p>Here worker 2 empties the cart while this test checks it. Passes alone, fails in the suite: think data or order.</p>',
      enter: () => showCode('data', false),
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -80, fy: -40 });
        scene(t, 10, [code], true);
        const toDb = (o: Prism): Way[] => [R(o), R(db)];
        t.add(() => {
          m.send(toDb(bot), 'cyan', { speed: 500 });
          tag('add laptop to cart', ABOVE_BOT, 'cyan', 1.4);
        }, 2);
        t.add(() => m.send(toDb(bot2), 'amber', { speed: 500 }), 2.3);
        t.add(() => {
          m.burst(db.x, db.y, db.H + 10, 'rose', 20);
          tag('cart: 0 items · expected 1', [db.x, db.y, db.H + 50], 'rose', 2.4);
          k.readout('THE CART', 'EMPTIED BY WORKER 2', 'SHARED DATA: SAME USER IN TWO WORKERS', 'rose');
        }, 3.3);
      },
    },
    {
      mark: 'The fix',
      title: 'Fix the cause, then prove it',
      body: '<p>Wait for the real sign: <code>await expect(results).toHaveText(/laptop/)</code> keeps checking until it passes. Give each test its <b>own data</b>.</p><p>Then prove it: <code>--repeat-each=20 --retries=0</code> runs it 20 times with nothing to hide a failure. All green.</p>',
      enter: () => {
        blank();
        showCode('timing', true);
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, MAX, [code, rep]);
        runAll(t, 1.4, 'timing', true, MAX, 0);
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: hunt the flake',
      body: '<p>Pick a cause, switch the fix on or off, choose retries and how many runs, then <b>run</b>.</p><p>Find the setting where retries make it look green, and the one that is really fixed.</p>',
      enter: () => {
        Object.assign(you, { cause: 'timing', fixed: false, retries: false, n: MAX });
        blank();
        showCode('timing', false);
      },
      try: () =>
        seg('cause', 'Cause', [['timing', 'Timing'], ['data', 'Shared data'], ['order', 'Test order']], you.cause) +
        toggle('fix', 'Fix applied', you.fixed) +
        toggle('retry', 'retries: 2', you.retries) +
        slider('n', '--repeat-each', 5, MAX, you.n, '') +
        button('go', 'Run the tests', 'primary'),
      onTry() {
        k.ui.seg('cause', (v) => {
          you.cause = v as Cause;
          showCode(you.cause, you.fixed);
        });
        k.ui.toggle('fix', (on) => {
          you.fixed = on;
          showCode(you.cause, on);
        });
        k.ui.toggle('retry', (on) => (you.retries = on));
        k.ui.bind('n', '', (v) => {
          you.n = v;
          m.toggle(true, ...tiles.slice(0, v));
          m.toggle(false, ...tiles.slice(v));
        });
        k.ui.click('go', () => {
          k.finishBuild();
          k.readout();
          k.rerun('runs', (t) => runAll(t, 0, you.cause, you.fixed, you.n, you.retries ? 2 : 0));
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, MAX, [code, rep]);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      blank();
      traceAt(0);
      showCode('timing', false);
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of one Playwright test run again and again: some runs fail, retries mark them flaky, the trace viewer shows the read came too early, and a real fix proven with repeat-each turns every run green.',
  titleBlock: { title: 'HUNT THE FLAKE', drawing: 'QA-PG-13 · FLAKY TESTS', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
