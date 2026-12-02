// Hooks & fixtures playground, "Set up, use, clean up" as a model. Each worker (a machine block, left) runs its tests
// in a row along a lane: beforeAll (a mag block) once at the start, then for every test a cyan beforeEach post, the
// test's slab and a cyan afterEach post, and afterAll once at the end. A packet walks that order. Fixtures are boxes
// handed to a test: a test-scoped `page` rises fresh on a test's slab and sinks after it; a worker-scoped account sits
// on the worker's roof, set up once and shared by its tests. Chapters: hook order → use() → fresh per test → worker
// scope → lazy fixtures, then the learner runs the suite.
import { button, seg, slider, toggle } from '../engine/controls';
import type { Plane, Pose, Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, paint, pin, readable, txt } from '../kit/iso-found';

const MX = -520; // the worker machines
const BA = -390; // beforeAll
const XS = [0, 1, 2, 3, 4, 5].map((i) => -260 + i * 130); // the test slots
const AAx = (n: number) => XS[Math.max(1, n) - 1] + 125; // afterAll follows the last test
const YS = [-170, 20, 210]; // one lane per worker
/** the camera framing `rows` lanes of `slots` tests */
function fit(rows: number, slots: number): Pose {
  const x0 = MX - 50;
  const x1 = AAx(slots) + 30;
  return { az: 0.25, el: 0.68, zoom: Math.min(1.15, 960 / (x1 - x0), [1.15, 0.95, 0.82][rows - 1]), fx: (x0 + x1) / 2, fy: (YS[0] + YS[rows - 1]) / 2, cy: 400 };
}
const HOME = fit(1, 3);
const NOTE = { x: 560, y: 535 }; // notes on the one-lane chapters: clear of the plinth caption and the title block
const ROW = HOME;
const STEP = 1; // seconds per test in a run

type Scope = 'test' | 'worker';
type You = { scope: Scope; tests: number; workers: number; mutate: boolean };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = m.roof;

  /* ---------- the parts ---------- */
  // three plinths, so the model always stands on one its own size: one lane of 3 tests, two lanes, the whole suite
  const x0 = MX - 60;
  const span = (n: number) => AAx(n) + 45 - x0;
  const FL = [
    m.floor({ x: x0 + span(3) / 2, y: YS[0] + 10, w: span(3), d: 220, label: 'ONE WORKER · ITS TESTS IN A ROW' }),
    m.floor({ x: x0 + span(3) / 2, y: (YS[0] + YS[1]) / 2 + 10, w: span(3), d: 410, label: 'TWO WORKERS · EACH WITH ITS OWN' }),
    m.floor({ x: x0 + span(6) / 2, y: YS[1] + 15, w: span(6), d: 550, label: 'THE SUITE · SET UP, USE, CLEAN UP' }),
  ];
  type Lane = { mach: Prism; acct: Prism; ba: Prism; aa: Prism; slab: Prism[]; cube: Prism[]; be: Prism[]; ae: Prism[] };
  const L: Lane[] = YS.map((y, r) => {
    const first = r === 0;
    const mach = m.box({ x: MX, y, w: 80, d: 70, h: 54, look: 'server', tone: 'blue', label: `WORKER ${r + 1}`, labelAt: 'front', ...(first ? { spec: 'WORKER: a separate process with its own browser. It runs its tests one after another.' } : {}) });
    const acct = m.box({ x: MX, y, z0: 54, w: 40, d: 40, h: 26, look: 'db', tone: 'amber', shadow: false, ...(first ? { spec: "ACCOUNT: a worker-scoped fixture, [fn, { scope: 'worker' }]. Set up once per worker and shared by its tests." } : {}) });
    const ba = m.box({ x: BA, y, w: 40, d: 64, h: 26, tone: 'mag', label: 'beforeAll', labelAt: 'front', ...(first ? { spec: 'beforeAll: runs once per worker, before its first test. It can only use worker fixtures like browser.' } : {}) });
    const aa = m.box({ x: AAx(6), y, w: 40, d: 64, h: 26, tone: 'mag', label: 'afterAll', labelAt: 'front', ...(first ? { spec: 'afterAll: runs once per worker, after its last test. Delete what beforeAll made.' } : {}) });
    const slab = XS.map((x, i) => m.box({ x, y, w: 78, d: 70, h: 10, label: `TEST ${i + 1}`, labelAt: 'front', ...(first && !i ? { spec: 'TEST: one test case. It names the fixtures it needs, like async ({ page }) => …' } : {}) }));
    const cube = XS.map((x, i) => m.box({ x, y, z0: 10, w: 34, d: 34, h: 30, tone: 'blue', shadow: false, ...(first && !i ? { spec: 'PAGE: a test-scoped fixture. A fresh page in a fresh context for every test, closed after it.' } : {}) }));
    const be = XS.map((x, i) => m.box({ x: x - 52, y, w: 14, d: 52, h: 22, tone: 'cyan', ...(first && !i ? { spec: 'beforeEach: runs before every test, e.g. open the start page.' } : {}) }));
    const ae = XS.map((x, i) => m.box({ x: x + 52, y, w: 14, d: 52, h: 22, tone: 'cyan', ...(first && !i ? { spec: 'afterEach: runs after every test, even a failed one. A safe place for clean-up and logs.' } : {}) }));
    return { mach, acct, ba, aa, slab, cube, be, ae };
  });
  const lane = YS.map((y) => m.trace([[MX + 40, y], [AAx(6) + 20, y]]));
  /** move afterAll (and the lane's end) to just after slot n */
  const endAt = (r: number, n: number) => {
    L[r].aa.x = AAx(n);
    lane[r].pts[1][0] = AAx(n) + 20;
  };
  const all = L.flatMap((l) => [l.mach, l.acct, l.ba, l.aa, ...l.slab, ...l.cube, ...l.be, ...l.ae]);

  /* ---------- the run order, on a card ---------- */
  const ORDER = ['beforeAll · once', 'beforeEach → test 1 → afterEach', 'beforeEach → test 2 → afterEach', 'beforeEach → test 3 → afterEach', 'afterAll · once'];
  const log = card(k, m, { x: 0, y: 0, z: 200, w: 330, h: 146, face: 'full', spec: 'THE ORDER: beforeAll once, then beforeEach → test → afterEach for every test, then afterAll once.' });
  txt(k, log.g, 14, 22, 'THE ORDER IN ONE WORKER', 'tpg-lbl-s');
  const logRows = ORDER.map((s, i) => txt(k, log.g, 14, 48 + i * 22, `○  ${s}`, 'tpg-lbl'));
  const logAt = (n: number) =>
    logRows.forEach((r, i) => {
      r.textContent = `${i < n ? '✓' : i === n ? '▸' : '○'}  ${ORDER[i]}`;
      paint(r, i === n ? 'cyan' : i < n ? 'green' : '');
    });

  /* ---------- a custom fixture's code, on a card ---------- */
  const CODE: [string, Color | ''][] = [
    ['loggedInPage: async ({ page }, use) => {', ''],
    ['  await logIn(page);     // setup', 'cyan'],
    ['  await use(page);       // the test runs', 'blue'],
    ['  // teardown: runs after, even on a fail', 'mag'],
    ['}', ''],
  ];
  const code = card(k, m, { x: 0, y: 0, z: 200, w: 400, h: 148, face: 'full', spec: 'test.extend: code before await use() is the setup, use() hands the value to the test and waits, code after it is the teardown.' });
  txt(k, code.g, 14, 22, 'TEST.EXTEND({ … })', 'tpg-lbl-s');
  const codeRows = CODE.map(([s], i) => txt(k, code.g, 14, 48 + i * 22, s, 'tpg-lbl-s'));
  codeRows.forEach((r) => (r.style.whiteSpace = 'pre'));
  const codeAt = (n: number) => codeRows.forEach((r, i) => paint(r, i === n ? CODE[i][1] || 'cyan' : ''));
  [log, code].forEach((c) => readable(c, 13));
  const CARDS: Plane[] = [log, code];

  /* ---------- helpers ---------- */
  function tag(text: string, at: [number, number, number], c: Color, life = 1.6) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  const above = (o: Prism, dz = 40): [number, number, number] => [o.x, o.y, o.z0 + o.H + dz];
  /** a hook's turn: it hops up and sparks */
  function bump(t: gsap.core.Timeline, at: number, o: Prism, c: Color) {
    t.to(o, { lift: 12, duration: 0.15, ease: 'power2.out' }, at).to(o, { lift: 0, duration: 0.35, ease: 'power2.in' }, at + 0.15);
    t.add(() => m.burst(o.x, o.y, o.z0 + o.H + 6, c, 8), at);
  }
  const leg = (a: Prism, b: Prism, c: Color, dur = 0.35) => m.send([R(a), R(b)], c, { speed: Math.hypot(b.x - a.x, b.y - a.y) / dur + 40 });
  const labelSlots = (w: number) => L.forEach((l, r) => l.slab.forEach((s, i) => m.setLabel(s, `TEST ${i * w + r + 1}`)));
  const tones = (c: Color) => L.forEach((l) => l.cube.forEach((o) => m.tone(o, c)));

  /* ---------- what each chapter shows ---------- */
  type Want = { rows?: number; slots?: number; acct?: boolean; cubes?: number[]; cards?: Plane[]; big?: boolean };
  function scene(t: gsap.core.Timeline, w: Want) {
    const rows = w.rows ?? 1;
    const slots = w.slots ?? 3;
    const show = (on: boolean, ...ps: Prism[]) => (on ? m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, 0, ...ps.filter((o) => o.alpha > 0.01)));
    const f = w.big ? 2 : rows === 1 ? 0 : 1;
    FL.forEach((o, i) => show(i === f, o));
    t.add(() => L.forEach((_, r) => endAt(r, slots)), 0);
    L.forEach((l, r) => {
      const on = r < rows;
      show(on, l.mach, l.ba, l.aa, ...l.slab.slice(0, slots), ...l.be.slice(0, slots), ...l.ae.slice(0, slots));
      show(false, ...l.slab.slice(on ? slots : 0), ...l.be.slice(on ? slots : 0), ...l.ae.slice(on ? slots : 0));
      show(on && !!w.acct, l.acct);
      show(false, ...l.cube.filter((_, i) => !(r === 0 && w.cubes?.includes(i))));
      show(true, ...l.cube.filter((_, i) => r === 0 && !!w.cubes?.includes(i)));
      m.drawTrace(t, 0.6, on, lane[r]);
    });
    m.fade(t, 0, false, ...CARDS.filter((p) => !w.cards?.includes(p) && p.alpha > 0.01));
    m.fade(t, 0.5, true, ...(w.cards ?? []).filter((p) => p.alpha < 0.99));
  }
  /** the slab a test of lane `r` runs on sparks */
  const runTest = (t: gsap.core.Timeline, at: number, o: Prism, c: Color = 'green') =>
    [0, 0.15, 0.3].forEach((d) => t.add(() => m.burst(o.x, o.y, o.z0 + o.H + 4, c, 6), at + d));

  /* ---------- your turn ---------- */
  const you: You = { scope: 'test', tests: 3, workers: 1, mutate: false };
  /** test j (0-based) runs on worker j % W, in slot ⌊j / W⌋ */
  const slotsOf = (y: You, r: number) => Math.max(0, Math.ceil((y.tests - r) / y.workers));
  function applyYou() {
    L.forEach((l, r) => {
      const on = r < you.workers;
      const n = on ? slotsOf(you, r) : 0;
      [l.ba, l.aa, ...l.be, ...l.ae].forEach((o) => (o.lift = 0));
      m.toggle(on, l.mach, l.ba, l.aa);
      m.toggle(true, ...l.slab.slice(0, n), ...l.be.slice(0, n), ...l.ae.slice(0, n));
      m.toggle(false, ...l.slab.slice(n), ...l.be.slice(n), ...l.ae.slice(n), ...l.cube);
      m.toggle(on && you.scope === 'worker', l.acct);
      m.tone(l.acct, 'amber');
      lane[r].draw = on ? 1 : 0;
      endAt(r, Math.max(1, n));
    });
    labelSlots(you.workers);
    tones('amber');
    k.readout('THE SUITE', 'READY', `${you.tests} TESTS · ${you.workers} WORKER${you.workers > 1 ? 'S' : ''} · ${you.scope.toUpperCase()}-SCOPED ACCOUNT · PRESS RUN`, 'cyan');
  }
  /** the whole suite on `t`: every worker runs its lane at the same time. Returns the end time. */
  function suite(t: gsap.core.Timeline, y: You) {
    const victim = y.mutate && y.scope === 'worker' && y.tests > y.workers ? 1 + y.workers : 0; // test 1 changes the account; the next test on worker 1 reads it
    let end = 0;
    L.slice(0, y.workers).forEach((l, r) => {
      const n = slotsOf(y, r);
      let s = 0.2;
      bump(t, s, l.ba, 'mag');
      if (y.scope === 'worker') {
        m.raise(t, s + 0.2, l.acct);
        t.add(() => tag('ACCOUNT · SET UP ONCE', above(l.acct, 30), 'amber', 1.2), s + 0.3);
      }
      s += 0.8;
      for (let i = 0; i < n; i++) {
        const no = i * y.workers + r + 1;
        const slab = l.slab[i];
        const cube = l.cube[i];
        bump(t, s, l.be[i], 'cyan');
        if (y.scope === 'test') m.raise(t, s + 0.1, cube);
        else t.add(() => leg(l.acct, slab, 'amber'), s + 0.1);
        const bad = no === victim;
        runTest(t, s + 0.4, slab, bad ? 'rose' : 'green');
        if (bad) t.add(() => tag(`TEST ${no} FAILED · ACCOUNT ALREADY CHANGED`, above(slab, 70), 'rose', 2.6), s + 0.45);
        if (y.mutate && no === 1) {
          t.add(() => tag('TEST 1 CHANGES THE ACCOUNT', above(slab, 70), 'amber', 1.4), s + 0.45);
          if (y.scope === 'worker') t.add(() => m.tone(l.acct, 'rose'), s + 0.6);
          else t.add(() => m.tone(cube, 'rose'), s + 0.6);
        }
        bump(t, s + 0.7, l.ae[i], 'cyan');
        if (y.scope === 'test') m.lower(t, s + 0.75, cube);
        s += STEP;
      }
      bump(t, s, l.aa, 'mag');
      if (y.scope === 'worker') {
        m.lower(t, s + 0.2, l.acct);
        t.add(() => tag('WORKER STOPS · TEARDOWN', above(l.acct, 30), 'amber', 1.2), s + 0.2);
      }
      end = Math.max(end, s + 0.8);
    });
    t.add(() => {
      const W = y.workers;
      const n = y.tests;
      const p = (v: number, w: string) => `${v} ${w}${v > 1 ? 'S' : ''}`;
      if (y.scope === 'test') {
        const sub = y.mutate ? 'TEST 1 CHANGED ITS OWN COPY · IT WAS THROWN AWAY' : 'A FRESH ACCOUNT FOR EVERY TEST';
        k.readout('THE SUITE', `${p(n, 'SETUP')} · ${p(n, 'TEARDOWN')} · ISOLATED`, sub, 'green');
      } else if (victim) k.readout('THE SUITE', `TEST ${victim} FAILED · STATE LEAKED`, 'TEST 1 CHANGED THE SHARED ACCOUNT ON WORKER 1', 'rose');
      else if (y.mutate) k.readout('THE SUITE', 'PASSED · BY LUCK', 'NO LATER TEST ON WORKER 1 READ THE CHANGED ACCOUNT', 'amber');
      else k.readout('THE SUITE', W > 1 ? `1 SETUP PER WORKER · ${W} IN ALL · FAST` : '1 SETUP PER WORKER · FAST', `${p(n, 'TEST')} SHARE ${W > 1 ? `${W} ACCOUNTS` : 'ONE ACCOUNT'} · KEEP IT READ-ONLY`, 'green');
    }, end);
    return end;
  }

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Hook order',
      title: 'Hooks: before and after',
      body: '<p>A <b>hook</b> is a "do this before or after" rule. <code>beforeAll</code> runs once, before the worker\'s first test. <code>beforeEach</code> runs before <b>every</b> test.</p><p><code>afterEach</code> runs after every test, even a failed one. <code>afterAll</code> runs once, after the last test. Watch the packet walk the order.</p>',
      enter: () => (logAt(-1), codeAt(-1), tones('blue'), labelSlots(1)),
      build(t) {
        t.add(() => pin(m, log, 790, 120, ROW), 0);
        m.fold(t, 0, ROW);
        scene(t, { cards: [log] });
        const l = L[0];
        let s = 2.6;
        t.add(() => (logAt(0), tag('beforeAll · ONCE', above(l.ba), 'mag')), s);
        bump(t, s, l.ba, 'mag');
        t.add(() => leg(l.mach, l.ba, 'cyan'), s - 0.4);
        for (let i = 0; i < 3; i++) {
          s += 0.9;
          const from = i ? l.ae[i - 1] : l.ba;
          t.add(() => (logAt(i + 1), leg(from, l.be[i], 'cyan')), s - 0.35);
          bump(t, s, l.be[i], 'cyan');
          t.add(() => leg(l.be[i], l.slab[i], 'cyan'), s + 0.1);
          runTest(t, s + 0.45, l.slab[i]);
          t.add(() => leg(l.slab[i], l.ae[i], 'cyan'), s + 0.6);
          bump(t, s + 0.95, l.ae[i], 'cyan');
          s += 0.95;
        }
        s += 0.8;
        t.add(() => (logAt(4), leg(l.ae[2], l.aa, 'cyan'), tag('afterAll · ONCE', above(l.aa), 'mag')), s - 0.4);
        bump(t, s, l.aa, 'mag');
        t.add(() => (logAt(5), k.readout('ONE WORKER · 3 TESTS', 'ONCE · 3 × EACH · ONCE', 'beforeAll · beforeEach + afterEach · afterAll', 'mag')), s + 0.4);
        noteAt(k, m, t, s + 0.6, [L[0].be[1].x, L[0].be[1].y + 22, 18], NOTE, ['beforeEach / afterEach:', 'around every test'], 'cyan');
      },
    },
    {
      mark: 'use()',
      title: 'A fixture: setup, use, teardown',
      body: '<p>A <b>fixture</b> is something Playwright gets ready for your test. The test just names it: <code>async ({ page }) =&gt; …</code>. You make your own with <code>test.extend</code>.</p><p>Code before <code>await use(value)</code> is the <b>setup</b>. <code>use()</code> hands the value over and waits while the test runs. Code after it is the <b>teardown</b>, and it runs even when the test fails.</p>',
      enter: () => (logAt(-1), codeAt(-1), tones('blue'), labelSlots(1)),
      build(t) {
        t.add(() => pin(m, code, 700, 120, ROW), 0);
        m.pose(t, 0, ROW);
        scene(t, { cards: [code] });
        const l = L[0];
        const o = l.cube[0];
        t.add(() => (codeAt(0), tag("test('…', async ({ loggedInPage }) => …)", above(l.slab[0], 80), 'blue', 2)), 1.6);
        t.add(() => codeAt(1), 2.6);
        m.raise(t, 2.6, o);
        t.add(() => tag('SETUP · LOG IN', above(o, 30), 'cyan', 1.2), 2.8);
        t.add(() => codeAt(2), 3.9);
        runTest(t, 4, l.slab[0]);
        t.add(() => tag('THE TEST USES IT', above(o, 30), 'blue', 1.2), 4.1);
        t.add(() => codeAt(3), 5.2);
        m.lower(t, 5.3, o);
        t.add(() => (tag('TEARDOWN', above(l.slab[0], 30), 'mag', 1.4), k.readout('ONE FIXTURE', 'SETUP → USE → TEARDOWN', 'ALL IN ONE FUNCTION · THE TEST JUST NAMES IT', 'blue')), 5.4);
        t.add(() => codeAt(-1), 6.6);
        noteAt(k, m, t, 6, [l.slab[0].x, l.slab[0].y + 30, 8], NOTE, ['hooks repeat in every file;', 'a fixture is written once'], 'blue');
      },
    },
    {
      mark: 'Test scope',
      title: 'Test scope: fresh for every test',
      body: '<p><code>page</code> and <code>context</code> are <b>test-scoped</b>. Every test gets a new page in a new context, like a fresh incognito window. After the test it is closed.</p><p>So cookies and cart items from test 1 never reach test 2. Each test is <b>isolated</b>, which is what makes parallel runs safe.</p>',
      enter: () => (logAt(-1), codeAt(-1), tones('blue'), labelSlots(1)),
      build(t) {
        m.pose(t, 0, ROW);
        scene(t, {});
        const l = L[0];
        const said = ['CART: 1 ITEM', 'CART: EMPTY', 'CART: EMPTY'];
        for (let i = 0; i < 3; i++) {
          const s = 1.6 + i * 1.6;
          const o = l.cube[i];
          bump(t, s, l.be[i], 'cyan');
          m.raise(t, s + 0.1, o);
          t.add(() => tag(`PAGE #${i + 1} · NEW CONTEXT`, above(o, 60), 'blue', 1.2), s + 0.2);
          runTest(t, s + 0.6, l.slab[i]);
          t.add(() => tag(said[i], above(o, 30), i ? 'green' : 'amber', 1), s + 0.6);
          bump(t, s + 1.1, l.ae[i], 'cyan');
          m.lower(t, s + 1.15, o);
        }
        t.add(() => k.readout('TEST-SCOPED PAGE', '3 PAGES · 3 CONTEXTS · ISOLATED', 'NEW FOR EVERY TEST · CLOSED AFTER IT', 'green'), 6.4);
        noteAt(k, m, t, 6.6, [l.slab[1].x, l.slab[1].y + 30, 8], NOTE, ['nothing leaks', 'from test to test'], 'green');
      },
    },
    {
      mark: 'Worker scope',
      title: 'Worker scope: once per worker, shared',
      body: "<p>Add <code>{ scope: 'worker' }</code> and a fixture is set up <b>once per worker</b>. Every test in that worker shares it. A second worker makes its own copy. <code>browser</code> works like this too.</p><p>It saves time on slow setup, like one login per worker. But it is shared: keep it <b>read-only</b>, or unique to the worker.</p>",
      enter: () => (logAt(-1), codeAt(-1), tones('blue'), labelSlots(2)),
      build(t) {
        m.pose(t, 0, fit(2, 3));
        scene(t, { rows: 2 });
        t.add(() => labelSlots(2), 0);
        L.slice(0, 2).forEach((l, r) => {
          m.raise(t, 1.6 + r * 0.3, l.acct);
          t.add(() => tag(`ACCOUNT · qa_user_${r}`, above(l.acct, 30), 'amber', 1.6), 1.8 + r * 0.3);
          for (let i = 0; i < 3; i++) {
            const s = 3 + i * 1;
            t.add(() => leg(l.acct, l.slab[i], 'amber', 0.5), s);
            runTest(t, s + 0.5, l.slab[i]);
          }
        });
        t.add(() => k.readout('WORKER-SCOPED ACCOUNT', '2 SETUPS FOR 6 TESTS', 'ONE PER WORKER · SHARED BY ITS TESTS', 'amber'), 6);
        noteAt(k, m, t, 6.3, [L[1].acct.x, L[1].acct.y + 20, 70], [110, 150], ['torn down when', 'the worker stops'], 'amber');
      },
    },
    {
      mark: 'Lazy',
      title: 'Fixtures are lazy',
      body: '<p>A fixture is set up <b>only</b> when a test or hook asks for it by name. Test 2 asks only for <code>request</code>, so no browser page is opened for it.</p><p>That is why fixtures beat a big <code>beforeEach</code>: each test pays only for what it uses.</p>',
      enter: () => (logAt(-1), codeAt(-1), tones('blue'), labelSlots(1)),
      build(t) {
        m.pose(t, 0, ROW);
        scene(t, {});
        const l = L[0];
        const asks = ['{ page }', '{ request }', '{ page }'];
        for (let i = 0; i < 3; i++) {
          const s = 1.6 + i * 1.4;
          t.add(() => tag(asks[i], above(l.slab[i], 70), i === 1 ? 'amber' : 'blue', 1.3), s);
          if (i !== 1) m.raise(t, s + 0.2, l.cube[i]);
          else t.add(() => tag('NO PAGE MADE', above(l.slab[i], 30), 'amber', 1.3), s + 0.3);
          runTest(t, s + 0.6, l.slab[i]);
        }
        t.add(() => k.readout('3 TESTS', '2 PAGES OPENED', 'TEST 2 NEVER ASKED FOR ONE', 'blue'), 5.8);
        noteAt(k, m, t, 6, [l.slab[1].x, l.slab[1].y + 30, 8], NOTE, ['no name, no setup:', 'it costs nothing'], 'amber');
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: run the suite',
      body: '<p>A shared <b>account</b> fixture: pick its scope, the tests and the workers. Then <b>run the suite</b> and count the setups.</p><p>Now switch on "a test changes the shared data" with worker scope. Which test fails? Try the same with test scope.</p>',
      enter: () => {
        Object.assign(you, { scope: 'test', tests: 3, workers: 1, mutate: false });
        logAt(-1);
        codeAt(-1);
        tones('amber');
      },
      try: () =>
        seg('sc', 'Account fixture scope', [['test', 'Test scope'], ['worker', 'Worker scope']], you.scope) +
        slider('ts', 'Tests', 1, 6, you.tests, '') +
        slider('wk', 'Workers', 1, 3, you.workers, '') +
        toggle('mu', 'A test changes the shared data', you.mutate) +
        button('go', 'Run the suite', 'primary'),
      onTry() {
        const redo = () => {
          k.finishBuild();
          k.rerun('suite', () => {});
          applyYou();
        };
        k.ui.seg('sc', (v) => ((you.scope = v as Scope), redo()));
        k.ui.bind('ts', '', (v) => ((you.tests = v), redo()));
        k.ui.bind('wk', '', (v) => ((you.workers = v), redo()));
        k.ui.toggle('mu', (on) => ((you.mutate = on), redo()));
        k.ui.click('go', () => {
          redo();
          k.readout('THE SUITE', 'RUNNING…', `${you.tests} TESTS · ${you.workers} WORKER${you.workers > 1 ? 'S' : ''}`, 'cyan');
          k.rerun('suite', (t) => suite(t, { ...you }));
        });
      },
      build(t) {
        m.pose(t, 0, { ...fit(3, 6), zoom: 0.74, cx: 560, cy: 350 });
        scene(t, { rows: 1, big: true });
        t.add(() => (tones('amber'), labelSlots(1)), 0);
        t.add(() => k.readout('THE SUITE', 'READY', 'PICK THE SCOPE, THEN RUN', 'cyan'), 1.4);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      all.forEach((o) => (o.lift = 0));
      L.forEach((l) => m.tone(l.acct, 'amber'));
      tones('blue');
      labelSlots(1);
      logAt(-1);
      codeAt(-1);
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of Playwright hooks and fixtures: a worker runs its tests in a row with beforeAll, beforeEach, afterEach and afterAll around them; a test-scoped page is made fresh for each test and closed after it, a worker-scoped account is set up once and shared by the tests of that worker, and fixtures are only made when a test asks for them.',
  titleBlock: { title: 'SET UP, USE, CLEAN UP', drawing: 'QA-PG-09 · HOOKS & FIXTURES', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
