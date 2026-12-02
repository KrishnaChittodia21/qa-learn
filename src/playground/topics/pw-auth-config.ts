// Configuration and authentication playground, "Log in once, reuse it" as a model. playwright.config.ts floats on a
// card above the suite, the control panel. SauceDemo's server (back left) holds the login page. A setup project
// (robot, front left) can log in once and save the session to playwright/.auth/user.json (a doc), and up to four
// workers (right) run the tests. The chapters compare logging in inside every test with one saved login that every
// test loads through `use.storageState` and `dependencies: ['setup']`, then add workers. The last chapter hands over the run.
import { button, seg, slider } from '../engine/controls';
import type { Pose, Prism, Trace, Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, paint, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: 0.5, el: 0.6, zoom: 0.85, fx: 0, fy: 0 };
type Mode = 'each' | 'once';

/* ---------- the timing model (model seconds, not real ones) ---------- */
const LOGIN = 3; // one trip through SauceDemo's login form
const TEST = 2; // the test's own steps
const PROJECTS = ['CHROMIUM', 'FIREFOX', 'WEBKIT', 'PIXEL 5'];
/** wall time: the setup login (once mode) then the tests in rounds of `w` at a time */
const runTime = (n: number, w: number, mode: Mode) => (mode === 'once' ? LOGIN : 0) + Math.ceil(n / w) * (TEST + (mode === 'each' ? LOGIN : 0));
const logins = (n: number, mode: Mode) => (mode === 'each' ? n : 1);
console.assert(runTime(4, 1, 'each') === 20 && runTime(4, 1, 'once') === 11 && runTime(4, 4, 'once') === 5 && runTime(5, 2, 'each') === 15, 'timing model');
console.assert(logins(200, 'each') === 200 && logins(200, 'once') === 1, '200 tests: 200 logins vs 1');

const CFG = [
  'retries: process.env.CI ? 2 : 0,',
  'workers: process.env.CI ? 2 : undefined,',
  "use: { baseURL: 'https://www.saucedemo.com' },",
  'projects: [',
  "  { name: 'setup', testMatch: /.*\\.setup\\.ts/ },",
  "  { name: 'chromium', dependencies: ['setup'],",
  "    use: { storageState: 'playwright/.auth/user.json' } },",
  ']',
];

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = m.roof;

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: 0, y: 0, w: 1000, d: 440, label: 'ONE PLAYWRIGHT RUN AGAINST SAUCEDEMO' });
  const app = m.box({ x: -330, y: -100, w: 80, d: 70, h: 100, look: 'server', labelAt: 'side', label: 'SAUCEDEMO', sub: 'LOGIN PAGE', spec: 'SAUCEDEMO: the app under test. Its login form takes standard_user / secret_sauce and sets a session-username cookie.' });
  const bot = m.box({ x: -330, y: 100, w: 60, d: 40, h: 70, look: 'robot', labelAt: 'side', label: 'SETUP PROJECT', sub: 'TESTS/AUTH.SETUP.TS', tone: 'cyan', spec: 'SETUP PROJECT: a normal test file that logs in, waits for /inventory.html, then saves the browser state.' });
  const file = m.box({ x: -90, y: 100, w: 40, d: 30, h: 56, look: 'doc', labelAt: 'below', label: 'USER.JSON', sub: 'PLAYWRIGHT/.AUTH', tone: 'green', spec: 'storageState file: the saved cookies and localStorage. Gitignore it, it holds a live login.' });
  const wks = [-165, -55, 55, 165].map((y, i) =>
    m.box({ x: 270, y, w: 50, d: 36, h: 60, look: 'robot', labelAt: 'side', label: `WORKER ${i + 1}`, sub: 'CHROMIUM', spec: 'WORKER: a separate process that runs tests. Default: half the CPU cores.' }),
  );
  const trApp = wks.map((w) => m.trace([[w.x - 30, w.y], [-20, w.y], [-20, app.y], [app.x + 44, app.y]]));
  const trFile = wks.map((w) => m.trace([[file.x + 24, file.y], [60, file.y], [60, w.y], [w.x - 30, w.y]], { dashed: true, color: 'green' }));
  const trSA = m.trace([[bot.x, bot.y - 24], [app.x, app.y + 38]]);
  const trSF = m.trace([[bot.x + 34, bot.y], [file.x - 24, file.y]], { color: 'green' });
  const rev = (w: Way[]) => [...w].reverse();
  const lanes = wks.map((w, i) => ({ w, toApp: [R(w), ...m.run(trApp[i]), R(app)] as Way[], load: [R(file), ...m.run(trFile[i]), R(w)] as Way[] }));
  const setupToApp: Way[] = [R(bot), ...m.run(trSA), R(app)];
  const setupToFile: Way[] = [R(bot), ...m.run(trSF), R(file)];
  const label = (proj: boolean) => wks.forEach((w, i) => m.setLabel(w, proj ? PROJECTS[i] : `WORKER ${i + 1}`, proj ? 'PROJECT' : 'CHROMIUM'));

  /* ---------- playwright.config.ts, on a card above the suite ---------- */
  const cfg = card(k, m, { x: 55, y: -290, z: 190, w: 450, h: 176, face: 'full', centred: true });
  txt(k, cfg.g, 14, 22, 'PLAYWRIGHT.CONFIG.TS', 'tpg-lbl-s');
  const rows = CFG.map((s, i) => txt(k, cfg.g, 14, 46 + i * 16, s, 'tpg-lbl-s'));
  readable(cfg, 11);
  const hl = (...on: number[]) => rows.forEach((r, i) => paint(r, on.includes(i) ? 'cyan' : ''));

  /* ---------- helpers ---------- */
  function tag(text: string, at: [number, number, number], c: Color, life = 1.6) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  const over = (o: Prism, dz = 40): [number, number, number] => [o.x, o.y, o.H + dz];
  const len = (r: Way[]) => r.slice(1).reduce((d, p, i) => d + Math.hypot(p[0] - r[i][0], p[1] - r[i][1], p[2] - r[i][2]), 0);
  const leg = (route: Way[], c: Color, dur: number, size?: number) => m.send(route, c, { speed: len(route) / Math.max(0.05, dur), size });

  /** the setup project logs in once and saves user.json; takes `d` seconds of timeline */
  function saveLogin(t: gsap.core.Timeline, at: number, d: number) {
    t.add(() => {
      tag('auth.setup.ts · fill the login form', over(bot), 'cyan', d * 0.6);
      leg(setupToApp, 'amber', d * 0.3);
    }, at);
    t.add(() => leg(rev(setupToApp), 'amber', d * 0.3), at + d * 0.35);
    t.add(() => {
      tag("storageState({ path: 'playwright/.auth/user.json' })", over(file), 'green', Math.max(1.4, d * 0.5));
      leg(setupToFile, 'green', d * 0.25);
    }, at + d * 0.7);
    t.add(() => m.burst(file.x, file.y, file.H, 'green', 14), at + d * 0.95);
  }

  /**
   * One run on timeline `t` from `at`: `n` tests on `w` workers, logging in inside every test (`each`) or once in the
   * setup project and loading user.json after (`once`). Model seconds play back at `sc` each. Returns when it ends.
   */
  function run(t: gsap.core.Timeline, at: number, n: number, w: number, mode: Mode) {
    const total = runTime(n, w, mode);
    const sc = Math.min(0.35, 7 / total);
    let s = at;
    if (mode === 'once') {
      saveLogin(t, s, LOGIN * sc);
      s += LOGIN * sc;
    }
    const per = (TEST + (mode === 'each' ? LOGIN : 0)) * sc;
    for (let i = 0; i < n; i++) {
      const L = lanes[i % w];
      const t0 = s + Math.floor(i / w) * per;
      if (mode === 'each') {
        t.add(() => {
          tag(`test ${i + 1} · login`, over(L.w), 'amber', LOGIN * sc);
          leg(L.toApp, 'amber', LOGIN * sc * 0.45);
        }, t0);
        t.add(() => leg(rev(L.toApp), 'amber', LOGIN * sc * 0.45), t0 + LOGIN * sc * 0.5);
      } else {
        t.add(() => {
          tag(`test ${i + 1} · logged in`, over(L.w), 'green', TEST * sc);
          leg(L.load, 'green', Math.min(0.4, TEST * sc * 0.5), 3);
        }, t0);
      }
      t.add(() => m.burst(L.w.x, L.w.y, L.w.H, 'cyan', 8), t0 + per - 0.05);
    }
    const end = s + Math.ceil(n / w) * per;
    t.add(() => {
      const c: Color = mode === 'once' ? 'green' : 'amber';
      k.readout('THE RUN', `${total} S · ${logins(n, mode)} LOGIN${logins(n, mode) > 1 ? 'S' : ''}`, `${n} TEST${n > 1 ? 'S' : ''} ON ${w} WORKER${w > 1 ? 'S' : ''} · LOGIN ${LOGIN} S, TEST ${TEST} S`, c);
    }, end + 0.1);
    return end + 0.4;
  }

  /* ---------- what each chapter shows: `w` workers, with or without the setup project ---------- */
  function scene(t: gsap.core.Timeline, w: number, auth: boolean) {
    const show = (on: boolean, ...ps: Prism[]) => (on ? m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, 0, ...ps.filter((o) => o.alpha > 0.01)));
    show(true, plinth, app, ...wks.slice(0, w));
    show(false, ...wks.slice(w));
    show(auth, bot, file);
    const on = (tr: Trace, yes: boolean) => (yes ? tr.draw < 0.99 : tr.draw > 0.01);
    const set = (yes: boolean, ...trs: Trace[]) => m.drawTrace(t, 0.6, yes, ...trs.filter((tr) => on(tr, yes)));
    set(true, ...trApp.slice(0, w));
    set(false, ...trApp.slice(w), ...trFile.slice(w));
    set(auth, trSA, trSF, ...trFile.slice(0, w));
    if (cfg.alpha < 0.99) m.fade(t, 0.5, true, cfg);
  }

  /* ---------- your turn ---------- */
  const you = { n: 6, w: 2, mode: 'each' as Mode };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Config',
      title: 'playwright.config.ts is the control panel',
      body: '<p>Top level: <b>how</b> tests run (<code>retries</code>, <code>workers</code>, <code>timeout</code>). <code>use</code>: how each browser is set up (<code>baseURL</code>, <code>storageState</code>). <code>projects</code>: the same tests with different settings.</p><p>50 tests × 3 browser projects = 150 test runs.</p>',
      enter: () => {
        label(true);
        hl(3);
      },
      build(t) {
        m.fold(t, 0, HOME);
        scene(t, 4, false);
        // projects fan out from the config: the same tests, one run per project
        wks.forEach((w, i) => t.add(() => leg([[cfg.origin[0], cfg.origin[1], 190, 0], R(w)], 'cyan', 0.6), 2.6 + i * 0.15));
        noteAt(k, m, t, 3.4, [wks[3].x, wks[3].y, wks[3].H], [40, 70], ['same tests,', 'different settings'], 'cyan');
      },
    },
    {
      mark: 'Every test',
      title: 'Logging in inside every test',
      body: '<p>A <code>beforeEach</code> that fills SauceDemo\'s login form runs before <b>every</b> test. Say a login takes 3 s and a test 2 s.</p><p>4 tests on one worker: 4 logins, 20 s. 200 tests: 200 logins, and one slow login page fails them all.</p>',
      enter: () => {
        label(false);
        hl();
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 1, false);
        run(t, 1.4, 4, 1, 'each');
      },
    },
    {
      mark: 'Setup',
      title: 'A setup project logs in once',
      body: '<p><code>tests/auth.setup.ts</code> fills the form, waits for proof (<code>/inventory.html</code>), then calls <code>page.context().storageState({ path })</code>.</p><p>That writes <b>user.json</b>: cookies and localStorage. Not sessionStorage. Gitignore it: it holds a live login.</p>',
      enter: () => {
        label(false);
        hl(4);
      },
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -120 });
        scene(t, 1, true);
        saveLogin(t, 1.6, 3);
        t.add(() => k.readout('SAVED', 'USER.JSON', 'SESSION-USERNAME COOKIE · 1 LOGIN', 'green'), 4.7);
      },
    },
    {
      mark: 'Reuse',
      title: 'Every test starts logged in',
      body: "<p>The <code>chromium</code> project sets <code>dependencies: ['setup']</code>, so setup runs first, and <code>use: { storageState }</code>, so each test's fresh browser loads user.json.</p><p>Tests just <code>goto('/inventory.html')</code>. 4 tests: 1 login, 11 s. If setup fails, they are skipped.</p>",
      enter: () => {
        label(false);
        hl(5, 6);
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 1, true);
        run(t, 1.4, 4, 1, 'once');
      },
    },
    {
      mark: 'Workers',
      title: 'Workers run tests side by side',
      body: '<p>Each worker is its own process; the default is half the CPU cores. CI machines are small, so use <code>workers: process.env.CI ? 2 : undefined</code>.</p><p>4 workers, one saved login: 4 tests in 5 s. On CI, <code>retries: 2</code> re-runs a failed test.</p>',
      enter: () => {
        label(false);
        hl(0, 1);
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 4, true);
        run(t, 1.4, 4, 4, 'once');
      },
    },
    {
      mark: 'Your run',
      title: 'Your turn: plan the run',
      body: '<p>Pick how many tests, how many workers and how the tests log in, then <b>run</b> it.</p><p>Which setting saves more time at 12 tests: more workers, or one saved login?</p>',
      enter: () => {
        Object.assign(you, { n: 6, w: 2, mode: 'each' });
        label(false);
        hl();
      },
      try: () =>
        slider('n', 'Tests', 1, 12, you.n, '') +
        slider('w', 'Workers', 1, 4, you.w, '') +
        seg('mode', 'How tests log in', [['each', 'Log in every test'], ['once', 'storageState once']], you.mode) +
        button('go', 'Run the suite', 'primary'),
      onTry() {
        k.ui.bind('n', '', (v) => (you.n = v));
        k.ui.bind('w', '', (v) => (you.w = v));
        k.ui.seg('mode', (v) => (you.mode = v as Mode));
        k.ui.click('go', () => {
          k.finishBuild();
          k.readout();
          k.rerun('run', (t) => {
            scene(t, you.w, you.mode === 'once');
            run(t, 1, you.n, you.w, you.mode);
          });
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, you.w, false);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      label(false);
      hl();
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of a Playwright run against SauceDemo: logging in inside every test is slow, a setup project logs in once and saves storageState, and workers reuse it in parallel.',
  titleBlock: { title: 'LOG IN ONCE, REUSE IT', drawing: 'QA-PG-12 · AUTH & CONFIG', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
