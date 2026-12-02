// API testing and network control playground, "Catch the request on its way" as a model. A Playwright test (robot,
// left) drives a browser whose page, MY BOOKINGS, hangs on a card above it. The page asks the real API server (and its
// database) for bookings along a street; on that street sits a page.route checkpoint. With no route the request walks
// through; with one, the gate glows and its handler (shown on a card above it) answers with fake JSON, a 500, a network
// failure, or lets it through with an extra header. The last chapters wait on the real call with waitForResponse and
// create test data with the request fixture before the UI test starts. The last chapter hands over the gate.
import { button, seg } from '../engine/controls';
import type { Plane, Pose, Prism, Tone, Way } from '../engine/iso';
import { cyl } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, paint, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: 0.5, el: 0.6, zoom: 0.8, fx: 30, fy: -20, cx: 590, cy: 380 };

/** what the route does with the page's GET /api/bookings */
type Mode = 'none' | 'empty' | 'three' | 'e500' | 'abort' | 'cont';
/** what the page shows */
type Page = 'blank' | 'loading' | 'real' | 'real2' | 'fresh' | 'empty' | 'three' | 'e500' | 'abort';

const ROUTE: Record<Mode, { line: string; tone: Tone; col: Color }> = {
  none: { line: 'no route: it goes straight on', tone: '', col: 'cyan' },
  empty: { line: 'route.fulfill({ json: [] })', tone: 'amber', col: 'amber' },
  three: { line: 'route.fulfill({ json: three })', tone: 'amber', col: 'amber' },
  e500: { line: 'route.fulfill({ status: 500 })', tone: 'rose', col: 'rose' },
  abort: { line: 'route.abort()', tone: 'rose', col: 'rose' },
  cont: { line: 'route.continue({ headers })', tone: 'blue', col: 'blue' },
};
const ROWS: Record<Page, [string[], string, Color | '']> = {
  blank: [[], '', ''],
  loading: [[], 'LOADING…', ''],
  real: [['Sally Brown · 2 nights', 'Jim Wilson · 1 night', 'Mark Jones · 5 nights'], '+ 9 MORE · CHANGES EVERY RUN', ''],
  real2: [['Jim Wilson · 1 night', 'Eric Ericsson · 3 nights', 'Sally Brown · 2 nights'], '+ 14 MORE · SOMEONE ADDED SOME', ''],
  fresh: [['Asha Test · 2 nights  NEW', 'Sally Brown · 2 nights', 'Jim Wilson · 1 night'], '+ 9 MORE', 'green'],
  empty: [[], 'NO BOOKINGS YET', 'amber'],
  three: [['Asha · 1 night', 'Ben · 2 nights', 'Chen · 3 nights'], 'EXACTLY 3 · SAME EVERY RUN', 'green'],
  e500: [[], 'SOMETHING WENT WRONG · TRY AGAIN', 'rose'],
  abort: [[], 'NETWORK ERROR · CHECK CONNECTION', 'rose'],
};
/** the try-it readout for each mode */
const RESULT: Record<Mode, [string, string, Color]> = {
  none: ['REAL DATA · 820 MS', 'WHATEVER THE SERVER HAS TODAY', 'amber'],
  empty: ['EMPTY STATE SHOWN', 'FAKE JSON [] · THE SERVER WAS NEVER CALLED', 'green'],
  three: ['3 ITEMS', 'FAKE JSON · THE SAME 3 BOOKINGS EVERY RUN', 'green'],
  e500: ['ERROR BANNER', 'A FAKE 500 · THE ERROR STATE, ON DEMAND', 'rose'],
  abort: ['NETWORK ERROR SCREEN', 'THE REQUEST FAILED · NO ANSWER AT ALL', 'rose'],
  cont: ['REAL DATA · 820 MS', 'SENT ON WITH AN EXTRA HEADER · REAL ANSWER', 'blue'],
};
const PAGE_OF: Record<Mode, Page> = { none: 'real', empty: 'empty', three: 'three', e500: 'e500', abort: 'abort', cont: 'real' };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = m.roof;

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: 30, y: -10, w: 1020, d: 400, label: 'THE PAGE’S REQUEST, AND WHERE A TEST CAN CATCH IT' });
  const bot = m.box({ x: -420, y: 40, w: 60, d: 40, h: 70, look: 'robot', labelAt: 'below', label: 'PLAYWRIGHT TEST', sub: 'YOUR SPEC FILE', tone: 'cyan', spec: 'PLAYWRIGHT TEST: drives the browser. It can also set up routes and call the API itself with the request fixture.' });
  const browser = m.box({ x: -190, y: 40, w: 70, d: 50, h: 60, label: 'BROWSER', sub: 'MY BOOKINGS PAGE', tone: 'blue', spec: 'BROWSER: opens the page. The page asks the API for its data with GET /api/bookings.' });
  const gate = m.box({ x: 50, y: 40, w: 44, d: 100, h: 44, look: 'none', label: 'PAGE.ROUTE', sub: 'CHECKPOINT', labelAt: 'front', spec: 'PAGE.ROUTE: a checkpoint on the browser’s network. A matching request stops here and the handler decides: fulfill, abort or continue.' });
  const api = m.box({ x: 290, y: 40, w: 80, d: 70, h: 100, label: 'API SERVER', sub: 'THE REAL BACKEND', spec: 'API SERVER: the real backend. It is slow-ish, its data changes, and it rarely fails when you need it to.' });
  const db = m.prism({ x: 480, y: -50, base: cyl(42), h: 64, label: 'DATABASE', sub: 'BOOKINGS', spec: 'DATABASE: where the bookings live. Other people change it, so the real list is never the same twice.' });
  const TR = {
    tb: m.trace([[-385, 40], [-226, 40]]),
    bg: m.trace([[-154, 40], [28, 40]]),
    ga: m.trace([[72, 40], [250, 40]]),
    ad: m.trace([[330, 40], [480, 40], [480, -8]]),
    side: m.trace([[-420, 20], [-420, -150], [290, -150], [290, 5]], { dashed: true, color: 'mag' }),
  };
  const toPage: Way[] = [R(bot), ...m.run(TR.tb), R(browser)];
  const toGate: Way[] = [R(browser), ...m.run(TR.bg), R(gate)];
  const toApi: Way[] = [R(gate), ...m.run(TR.ga), R(api)];
  const toDb: Way[] = [R(api), ...m.run(TR.ad), R(db)];
  const direct: Way[] = [R(bot), ...m.run(TR.side), R(api)];
  const rev = (w: Way[]) => [...w].reverse();

  /* ---------- the page, on a card above the browser ---------- */
  const pg = card(k, m, { x: browser.x, y: browser.y, z: browser.H + 215, w: 330, h: 132, face: 'full', centred: true });
  txt(k, pg.g, 12, 20, 'MY BOOKINGS', 'tpg-lbl');
  const rowT = [46, 68, 90].map((y) => txt(k, pg.g, 12, y, '', 'tpg-lbl-s'));
  const foot = txt(k, pg.g, 12, 118, '', 'tpg-lbl');
  function setPage(s: Page) {
    const [rows, f, c] = ROWS[s];
    rowT.forEach((e, i) => {
      e.textContent = rows[i] ?? '';
      paint(e, s === 'fresh' && i === 0 ? 'green' : '');
    });
    foot.textContent = f;
    paint(foot, c);
  }

  /* ---------- the route handler, on a card above the gate ---------- */
  const rc = card(k, m, { x: gate.x + 30, y: gate.y + 250, z: 30, w: 310, h: 58, face: 'full', centred: true });
  const rcHead = txt(k, rc.g, 12, 22, '', 'tpg-lbl-s');
  const rcLine = txt(k, rc.g, 12, 44, '', 'tpg-lbl');
  function setRoute(mode: Mode | '') {
    rcHead.textContent = mode === '' ? '' : mode === 'none' ? 'NO page.route SET' : "page.route('**/api/bookings', …)";
    rcLine.textContent = mode === '' ? '' : ROUTE[mode].line;
    paint(rcLine, mode === '' || mode === 'none' ? '' : ROUTE[mode].col);
    m.tone(gate, mode === '' ? '' : ROUTE[mode].tone);
  }
  const CARDS: Plane[] = [pg, rc];
  CARDS.forEach((c) => readable(c));

  /* ---------- helpers ---------- */
  function tag(text: string, at: [number, number, number], c: Color, life = 1.6) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  const ABOVE_BOT: [number, number, number] = [bot.x + 30, bot.y + 60, 40];
  const routeLen = (r: Way[]) => r.slice(1).reduce((d, p, i) => d + Math.hypot(p[0] - r[i][0], p[1] - r[i][1], p[2] - r[i][2]), 0);
  const leg = (route: Way[], c: Color, dur: number, size?: number) => m.send(route, c, { speed: routeLen(route) / dur, size });

  /**
   * One page load on `t` from `at`: the test opens the page, the page sends GET /api/bookings, and the route (if any)
   * catches it at the gate. With no route or continue it goes on to the server and the database and back (slow); fulfill
   * answers from the gate; abort kills it there. `real` picks what the real list holds. Returns when the page has drawn.
   */
  function load(t: gsap.core.Timeline, at: number, mode: Mode, real: Page = 'real', readout = true) {
    t.add(() => (setPage('loading'), setRoute(mode), leg(toPage, 'cyan', 0.3)), at);
    t.add(() => leg(toGate, 'cyan', 0.35), at + 0.3);
    let end = at + 0.65;
    if (mode === 'none' || mode === 'cont') {
      t.add(() => {
        m.burst(gate.x, gate.y, gate.H + 10, mode === 'cont' ? 'blue' : 'cyan', 6);
        if (mode === 'cont') tag('+ X-Test: yes', [gate.x + 40, gate.y + 60, gate.H + 10], 'blue', 1.2);
        leg(toApi, mode === 'cont' ? 'blue' : 'cyan', 0.35);
      }, end);
      t.add(() => leg(toDb, 'blue', 0.3), end + 0.35);
      t.add(() => leg(rev(toDb), 'blue', 0.3), end + 0.65);
      t.add(() => tag('THE SERVER TAKES ITS TIME', [api.x, api.y, api.H + 50], 'amber', 0.8), end + 0.95);
      t.add(() => leg(rev(toApi), 'green', 0.35), end + 1.75);
      end += 2.1;
    } else if (mode === 'abort') {
      t.add(() => m.burst(gate.x, gate.y, gate.H + 10, 'rose', 22), end);
      t.add(() => setPage('abort'), end + 0.4);
      end += 0.5;
    } else {
      const c: Color = mode === 'e500' ? 'rose' : 'amber';
      t.add(() => m.burst(gate.x, gate.y, gate.H + 10, c, 14), end);
      t.add(() => leg(rev(toGate), c, 0.35), end + 0.1);
      end += 0.45;
    }
    if (mode !== 'abort') t.add(() => (setPage(mode === 'none' || mode === 'cont' ? real : PAGE_OF[mode]), m.burst(browser.x, browser.y, browser.H + 40, RESULT[mode][2], 10)), end);
    if (readout) t.add(() => k.readout('THE PAGE SHOWED', ...RESULT[mode]), end + 0.1);
    return end + 0.3;
  }

  /* ---------- what each chapter shows ---------- */
  function scene(t: gsap.core.Timeline, mode: Mode | '' = '') {
    const show = (on: boolean, ...ps: Prism[]) => (on ? m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, 0, ...ps.filter((o) => o.alpha > 0.01)));
    show(true, plinth, bot, browser, gate, api, db);
    m.drawTrace(t, 0.6, true, TR.tb, TR.bg, TR.ga, TR.ad);
    m.drawTrace(t, 0, false, TR.side);
    m.fade(t, 0.5, true, ...CARDS.filter((p) => p.alpha < 0.99));
    t.add(() => (setPage('blank'), setRoute(mode)), 0);
  }

  /* ---------- your turn ---------- */
  const you = { mode: 'none' as Mode };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Real data',
      title: 'The page asks the real server',
      body: '<p>The test opens <b>My Bookings</b>. The page sends <code>GET /api/bookings</code> to the real server, which reads the database. No route is set, so the request walks straight past the checkpoint.</p><p>It works, but it is slow, the list changes from run to run, and you cannot make the server fail when you want to.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        scene(t, 'none');
        const end = load(t, 2.4, 'none');
        noteAt(k, m, t, end + 0.2, [api.x + 40, api.y + 35, 60], { x: 830, y: 200 }, ['slow, and the list changes:', 'the test cannot rely on it'], 'amber');
        const end2 = load(t, end + 1.2, 'none', 'real2', false);
        t.add(() => k.readout('THE PAGE SHOWED', 'A DIFFERENT LIST', 'SAME TEST, NEW DATA · WHAT DO YOU ASSERT?', 'amber'), end2);
      },
    },
    {
      mark: 'Fulfill',
      title: 'route.fulfill answers with fake JSON',
      body: '<p>Add <code>page.route(\'**/api/bookings\', route =&gt; route.fulfill({ json: [] }))</code> <b>before</b> <code>page.goto</code>. The checkpoint catches the request and answers it. The server is never called.</p><p>Now the page shows exactly what the test needs: an empty list, or the same 3 bookings every run. It is instant.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 'empty');
        const end = load(t, 1.4, 'empty');
        noteAt(k, m, t, end + 0.1, [gate.x, gate.y - 40, gate.H], { x: 640, y: 190 }, ['caught here: the server', 'never sees the request'], 'amber');
        load(t, end + 1.8, 'three');
      },
    },
    {
      mark: 'Errors',
      title: 'Force the errors the server rarely gives',
      body: '<p><code>route.fulfill({ status: 500 })</code> fakes a server error, so you can check the page shows its <b>error banner</b>. <code>route.abort()</code> fails the request like a lost network.</p><p>The real server almost never does this on cue. The route does it every run.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 'e500');
        const end = load(t, 1.4, 'e500');
        noteAt(k, m, t, end + 0.1, () => m.planePt(pg, 290, 118), { x: 760, y: 150 }, ['the error state,', 'tested on demand'], 'rose');
        load(t, end + 1.8, 'abort');
      },
    },
    {
      mark: 'Continue',
      title: 'Let it through, then wait for the answer',
      body: '<p><code>route.continue({ headers })</code> sends the request on to the real server, here with one extra header. The answer is real.</p><p>To wait for that call, start <code>page.waitForResponse(\'**/api/bookings\')</code> <b>before</b> the action, then <code>await</code> it. The test waits exactly as long as the call takes.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 'cont');
        t.add(() => tag('const p = page.waitForResponse(…)', ABOVE_BOT, 'cyan', 1.8), 1.3);
        const end = load(t, 1.8, 'cont', 'real', false);
        t.add(() => (leg(rev(toPage), 'green', 0.3), tag('await p · 200 OK', ABOVE_BOT, 'green', 2.4)), end);
        t.add(() => k.readout('THE TEST GOT', 'THE RESPONSE · 200', 'IT WAITED FOR THE CALL ITSELF, NOT A TIMER', 'green'), end + 0.3);
        noteAt(k, m, t, end + 0.5, [bot.x, bot.y, bot.H], [-10, 150], ['listen first, then act:', 'never miss a fast answer'], 'cyan');
      },
    },
    {
      mark: 'API setup',
      title: 'Create test data through the API first',
      body: '<p>The <code>request</code> fixture calls the API straight from the test, with no browser. <code>request.post(\'/booking\', { data })</code> creates a booking in about 300 ms.</p><p>Filling the form in the UI would take 20–30 seconds. Set up with the API, then test only the feature in the UI.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 'none');
        m.drawTrace(t, 1, true, TR.side);
        t.add(() => (tag("request.post('/booking', { data })", ABOVE_BOT, 'mag', 1.6), leg(direct, 'mag', 0.6)), 1.6);
        t.add(() => leg(toDb, 'mag', 0.25), 2.2);
        t.add(() => (leg(rev(toDb), 'green', 0.25), m.burst(db.x, db.y, db.H + 10, 'green', 12)), 2.45);
        t.add(() => leg(rev(direct), 'green', 0.5), 2.7);
        t.add(() => k.readout('TEST DATA READY', 'IN ABOUT 300 MS', 'NOT 20–30 S OF FORM FILLING IN THE UI', 'green'), 3.2);
        const end = load(t, 3.6, 'none', 'fresh', false);
        noteAt(k, m, t, end, [60, -150, 0], { x: 820, y: 180 }, ['arrange with the API,', 'act and assert in the UI'], 'mag');
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: set the route',
      body: '<p>Pick what the route does with <code>GET /api/bookings</code>, then <b>load the page</b>.</p><p>Which ones call the real server? Which one shows the empty state, and which one tests the error banner?</p>',
      enter: () => (you.mode = 'none'),
      try: () =>
        seg('mode', 'What the route does', [['none', 'No route'], ['empty', 'Fulfill []'], ['three', 'Fulfill 3 items'], ['e500', 'Fulfill 500'], ['abort', 'Abort'], ['cont', 'Continue']], you.mode) +
        button('go', 'Load the page', 'primary'),
      onTry() {
        k.ui.seg('mode', (v) => {
          you.mode = v as Mode;
          setRoute(you.mode);
        });
        k.ui.click('go', () => {
          k.finishBuild();
          k.readout();
          k.rerun('load', (t) => load(t, 0.1, you.mode));
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 'none');
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      setPage('blank');
      setRoute('');
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of a Playwright test, a browser page and the real API server, with a page.route checkpoint between them that fakes answers with fulfill, fails requests with abort, or lets them through with continue; plus waitForResponse and the request fixture creating test data.',
  titleBlock: { title: 'CATCH THE REQUEST', drawing: 'QA-PG-08 · NETWORK', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
