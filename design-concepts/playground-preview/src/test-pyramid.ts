// Test levels and types playground (preview), "The test pyramid" as a model. The checkout app under test stands on
// the right (browser, API server, database). On the left the suite grows tier by tier: 32 small unit cubes at the
// base, 8 integration blocks on them, one end-to-end block on top. Each tier runs its tests its own way: units spark
// in place, integration packets hop API ⇄ DB, end-to-end packets ride the whole journey from the browser.
// Later chapters flip it into the ice-cream cone and hand the learner the mix.
// When ported, this file becomes src/playground/topics/mt-test-levels-types.ts (only the `@pg` imports change).
import { button, seg, slider } from '@pg/engine/controls';
import { cyl, type Pose, type Prism, type Way } from '@pg/engine/iso';
import type { Kit } from '@pg/engine/stage';
import type { Chapter, Color, TopicScript } from '@pg/engine/types';
import { noteAt } from '@pg/kit/iso-found';

const HOME: Pose = { az: 0.55, el: 0.62, zoom: 0.86, fx: 70, fy: 0 };
const PX = -190; // the pyramid's centre on the floor

// seconds per test and the chance one run of a test is flaky (rough, typical numbers)
const COST = { unit: 0.005, int: 1.2, e2e: 15 };
const FLAKE = { int: 0.002, e2e: 0.03 };
const MIX = { pyramid: { unit: 320, int: 40, e2e: 8 }, cone: { unit: 20, int: 40, e2e: 60 } };
type Mix = { unit: number; int: number; e2e: number };

const fmtTime = (s: number) => (s < 60 ? `${s.toFixed(s < 10 ? 1 : 0)} S` : `${Math.floor(s / 60)} MIN ${String(Math.round(s % 60)).padStart(2, '0')} S`);
const runTime = (x: Mix) => x.unit * COST.unit + x.int * COST.int + x.e2e * COST.e2e;
const flakeChance = (x: Mix) => 1 - (1 - FLAKE.int) ** x.int * (1 - FLAKE.e2e) ** x.e2e;
function shapeOf(x: Mix): [string, Color] {
  if (x.unit >= x.int * 4 && x.int >= x.e2e * 2) return ['PYRAMID', 'green'];
  if (x.e2e > x.int || x.e2e * 4 > x.unit) return ['ICE-CREAM CONE', 'rose'];
  return ['TOP-HEAVY', 'amber'];
}

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = m.roof;

  /* ---------- the app under test ---------- */
  const plinth = m.floor({ x: 60, y: 0, w: 1080, d: 560, label: 'CHECKOUT APP · ITS TEST SUITE' });
  const browser = m.box({ x: 230, y: -215, w: 70, d: 50, h: 60, label: 'BROWSER', sub: 'WHAT THE USER SEES', tone: 'blue', spec: 'BROWSER: the checkout page a real user clicks through. Only end-to-end tests drive it.' });
  const api = m.box({ x: 330, y: 70, w: 80, d: 70, h: 110, label: 'API SERVER', sub: 'CART · PRICES · PAYMENT', spec: 'API SERVER: the checkout logic. Unit tests check its functions one by one; integration tests call it for real.' });
  const db = m.prism({ x: 540, y: -40, base: cyl(46), h: 70, label: 'DATABASE', sub: 'ORDERS', spec: 'DATABASE: where orders are saved. Integration and end-to-end tests touch it; unit tests never do.' });
  const APP = [browser, api, db];
  const TR = { ba: m.trace([[230, -185], [230, 70], [288, 70]]), ad: m.trace([[372, 70], [540, 70], [540, 8]]) };

  /* ---------- the suite: three tiers ---------- */
  const UNITS: Prism[] = [];
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 8; i++)
      UNITS.push(m.box({ x: PX + (i - 3.5) * 40, y: (j - 1.5) * 40, w: 34, d: 34, h: 24, tone: 'green', shadow: i === 0 || j === 3, ...(i === 3 && j === 3 ? { spec: 'UNIT TESTS: one function at a time, no network, no database. Milliseconds each, so you can have hundreds.' } : {}) }));
  const CORE = UNITS.filter((_, n) => [11, 12, 19, 20].includes(n)); // the four in the middle stay for the cone
  const INTS: Prism[] = [];
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 4; i++) INTS.push(m.box({ x: PX + (i - 1.5) * 70, y: (j - 0.5) * 60, z0: 24, w: 60, d: 50, h: 36, tone: 'cyan', shadow: false, ...(i === 1 && j === 1 ? { spec: 'INTEGRATION TESTS: real API with a real database. Seconds each, so dozens, not hundreds.' } : {}) }));
  const E2E = m.box({ x: PX, y: 0, z0: 60, w: 90, d: 60, h: 44, tone: 'amber', shadow: false, spec: 'END-TO-END TESTS: a robot clicks through the real browser, API and database. Slow and the flakiest, so only a few.' });
  const CONE: Prism[] = [];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) CONE.push(m.box({ x: PX + (i - 1.5) * 95, y: (j - 1) * 62, z0: 60, w: 85, d: 54, h: 44, tone: 'rose', shadow: false }));

  /* ---------- how each tier runs ---------- */
  const shown = (ps: Prism[]) => ps.filter((o) => o.alpha > 0.5);
  const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  function tag(text: string, at: [number, number, number], c: Color, life = 1.4) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  const runUnit = () => {
    const o = pick(shown(UNITS));
    if (o) m.burst(o.x, o.y, o.z0 + o.H, 'green', 5);
  };
  const runInt = (bad = false) => {
    const o = pick(shown(INTS));
    if (!o) return;
    m.send([R(o), R(api), R(db)], 'cyan', {
      speed: 520,
      onDone: () => m.send([R(db), R(api), R(o)], bad ? 'rose' : 'cyan', { speed: 520, onDone: () => bad && m.burst(o.x, o.y, o.z0 + o.H, 'rose', 14) }),
    });
  };
  const runE2E = (bad = false) => {
    const o = pick(shown([E2E, ...CONE]));
    if (!o) return;
    const out: Way[] = [R(o), R(browser), ...m.run(TR.ba), ...m.run(TR.ad), R(db)];
    m.send(out, 'amber', {
      speed: 300,
      onDone: () =>
        m.send([...out].reverse(), bad ? 'rose' : 'amber', {
          speed: 300,
          onDone: () => {
            if (!bad) return;
            m.burst(o.x, o.y, o.z0 + o.H, 'rose', 18);
            tag('FLAKY: TIMED OUT', [o.x, o.y, o.z0 + o.H + 30], 'rose');
          },
        }),
    });
  };
  const ro = (x: Mix) => {
    const [shape, col] = shapeOf(x);
    k.readout('ONE SUITE RUN', fmtTime(runTime(x)), `${shape} · ${Math.round(flakeChance(x) * 100)}% CHANCE A RUN GOES RED FOR NO REASON`, col);
  };

  /* ---------- what each chapter shows ---------- */
  type Want = { units?: 'all' | 'core'; ints?: boolean; top?: 'e2e' | 'cone' };
  function scene(t: gsap.core.Timeline, w: Want) {
    const show = (on: boolean, ...ps: Prism[]) => (on ? m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, 0, ...ps.filter((o) => o.alpha > 0.01)));
    show(true, plinth, ...APP);
    m.drawTrace(t, 0.6, true, TR.ad);
    m.drawTrace(t, 0.6, !!w.top, TR.ba);
    show(w.units === 'all', ...UNITS.filter((o) => !CORE.includes(o)));
    show(!!w.units, ...CORE);
    show(!!w.ints, ...INTS);
    show(w.top === 'e2e', E2E);
    show(w.top === 'cone', ...CONE);
  }

  /* ---------- your mix ---------- */
  const mix: Mix = { ...MIX.pyramid };
  const fromMiddle = (ps: Prism[]) => [...ps].sort((a, b) => Math.hypot(a.x - PX, a.y) - Math.hypot(b.x - PX, b.y));
  const UNITS_MID = fromMiddle(UNITS); // a small base stays centred under the tiers
  const CONE_MID = fromMiddle(CONE);
  function applyMix() {
    const nU = Math.round((mix.unit / 320) * UNITS.length);
    const nI = Math.round((mix.int / 40) * INTS.length);
    const nC = mix.e2e > 10 ? Math.min(CONE.length, Math.round(mix.e2e / 5)) : 0;
    m.toggle(true, ...UNITS_MID.slice(0, nU));
    m.toggle(false, ...UNITS_MID.slice(nU));
    m.toggle(true, ...INTS.slice(0, nI));
    m.toggle(false, ...INTS.slice(nI));
    m.toggle(mix.e2e > 0 && nC === 0, E2E);
    m.toggle(true, ...CONE_MID.slice(0, nC));
    m.toggle(false, ...CONE_MID.slice(nC));
    ro(mix);
  }

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Unit',
      title: 'The base: lots of small unit tests',
      body: '<p>A <b>unit test</b> checks one function on its own, say <code>applyDiscount(100, 10)</code> returns <code>90</code>. No browser, no network, no database.</p><p>Each takes a few <b>milliseconds</b>, so you can afford hundreds. They form the wide base.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        scene(t, { units: 'all' });
        t.add(() => ro({ unit: 320, int: 0, e2e: 0 }), 3.4);
        noteAt(k, m, t, 3.6, [PX - 120, 60, 24], [70, 170], ['32 cubes = 320 unit tests', 'about 5 ms each'], 'green');
        noteAt(k, m, t, 4.2, [api.x + 40, api.y + 35, 60], [120, 120], ['they check the API’s functions', 'one at a time, in memory'], 'green');
      },
      ambient: () => clock.loop(runUnit, 0.12),
    },
    {
      mark: 'Integration',
      title: 'The middle: integration tests',
      body: '<p>An <b>integration test</b> checks that parts work <b>together</b>: call the real API, let it save to the real database, read it back.</p><p>Each takes about a <b>second</b>. Fewer of them, so a narrower tier.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, { units: 'all', ints: true });
        t.add(() => ro({ unit: 320, int: 40, e2e: 0 }), 1.4);
        t.add(() => runInt(), 1.6);
        noteAt(k, m, t, 2.2, [PX + 105, 30, 60], [60, -170], ['8 blocks = 40 tests', 'about 1 s each'], 'cyan');
      },
      ambient: () => {
        clock.loop(runUnit, 0.18);
        clock.loop(() => runInt(), 1.1);
      },
    },
    {
      mark: 'End-to-end',
      title: 'The top: a few end-to-end tests',
      body: '<p>An <b>end-to-end (E2E)</b> test is a robot user: open the browser, add to cart, pay, check the order is saved. It runs the <b>whole journey</b>.</p><p>It gives the most confidence, but each takes about <b>15 seconds</b> and can fail for reasons that are not bugs. Keep just a few.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, zoom: 0.9, fx: 110 });
        scene(t, { units: 'all', ints: true, top: 'e2e' });
        t.add(() => ro(MIX.pyramid), 1.4);
        t.add(() => runE2E(), 1.5);
        noteAt(k, m, t, 2.4, [PX, -30, 104], [90, -60], ['1 block = 8 tests', 'about 15 s each'], 'amber');
      },
      ambient: () => {
        clock.loop(runUnit, 0.2);
        clock.loop(() => runInt(), 1.4);
        clock.loop(() => runE2E(), 3.6);
      },
    },
    {
      mark: 'Cost',
      title: 'Higher up: more confidence, more cost',
      body: '<p>Climb the pyramid and each test covers <b>more of the app</b>, but runs <b>slower</b> and fails more often for reasons that are not bugs (<b>flaky</b>).</p><p>So most checks go low, where they are fast and exact. Only real user journeys go high.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, az: 0.9, el: 0.5, zoom: 0.88 });
        scene(t, { units: 'all', ints: true, top: 'e2e' });
        t.add(() => ro(MIX.pyramid), 1.4);
        t.add(() => {
          tag('5 MS · EXACT', [PX - 170, 80, 40], 'green', 99);
          tag('1 S · REAL DB', [PX + 150, 30, 76], 'cyan', 99);
          tag('15 S · WHOLE JOURNEY', [PX, 0, 136], 'amber', 99);
        }, 1.5);
      },
      ambient: () => {
        clock.loop(runUnit, 0.2);
        clock.loop(() => runInt(), 1.4);
        clock.loop(() => runE2E(Math.random() < 0.25), 3.2);
      },
    },
    {
      mark: 'Ice-cream cone',
      title: 'Upside down: the ice-cream cone',
      body: '<p>Teams that test mostly through the UI end up with the <b>ice-cream cone</b>: a few unit tests and a heavy top of E2E.</p><p>The same app now takes <b>15+ minutes</b> per run, and a red build is often just a flaky test, so people stop trusting it.</p>',
      build(t) {
        m.pose(t, 0, { az: 0.75, el: 0.34, zoom: 0.92, fx: -20, fy: 0 }); // low, so the overhang shows
        scene(t, { units: 'core', ints: true, top: 'cone' });
        t.add(() => ro(MIX.cone), 1.4);
        noteAt(k, m, t, 2.6, [PX + 190, 0, 104], [80, -150], ['60 E2E tests on top', 'flaky runs turn the build red'], 'rose');
      },
      ambient: () => {
        clock.loop(() => runE2E(Math.random() < 0.45), 1.3);
        clock.loop(() => runInt(), 2);
      },
    },
    {
      mark: 'Your mix',
      title: 'Your turn: shape the suite',
      body: '<p>Pick how many tests of each kind, then <b>run the suite</b>. Watch the run time and the chance of a red build for no reason.</p><p>Try to cover checkout well and still get feedback in a few minutes.</p>',
      enter: () => Object.assign(mix, MIX.pyramid),
      try: () =>
        slider('u', 'Unit tests', 0, 320, mix.unit, '') +
        slider('i', 'Integration tests', 0, 40, mix.int, '') +
        slider('e', 'End-to-end tests', 0, 60, mix.e2e, '') +
        seg('preset', 'Start from', [['pyramid', 'Pyramid'], ['cone', 'Ice-cream cone']], 'pyramid') +
        button('run', 'Run the suite', 'primary'),
      onTry() {
        const bind = (id: string, key: keyof Mix) =>
          k.ui.bind(id, '', (v) => {
            k.finishBuild();
            mix[key] = v;
            applyMix();
          });
        bind('u', 'unit');
        bind('i', 'int');
        bind('e', 'e2e');
        k.ui.seg('preset', (v) => {
          k.finishBuild();
          Object.assign(mix, MIX[v as keyof typeof MIX]);
          k.ui.set('u', mix.unit);
          k.ui.set('i', mix.int);
          k.ui.set('e', mix.e2e);
          applyMix();
        });
        k.ui.click('run', () => {
          k.finishBuild();
          const red = Math.random() < flakeChance(mix);
          k.rerun('suite', (t) => {
            for (let n = 0; n < 24; n++) t.add(runUnit, n * 0.05);
            if (mix.int) for (let n = 0; n < 4; n++) t.add(() => runInt(), 0.6 + n * 0.4);
            if (mix.e2e) for (let n = 0; n < 3; n++) t.add(() => runE2E(red && n === 2), 1 + n * 0.7);
            t.add(() => {
              const [shape, col] = shapeOf(mix);
              k.readout('LAST RUN', red ? 'RED · FLAKY' : 'GREEN', `${fmtTime(runTime(mix))} · ${shape}`, red ? 'rose' : col);
            }, 5.6);
          });
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, { units: 'all', ints: true, top: 'e2e' });
        t.add(() => ro(mix), 1.2);
      },
    },
  ];

  return { chapters, reset: () => m.reset() };
}

const script: TopicScript = {
  label: 'A 3D test pyramid next to a checkout app: many unit tests at the base, fewer integration tests, a few end-to-end tests on top, then flipped into an ice-cream cone.',
  titleBlock: { title: 'THE TEST PYRAMID', drawing: 'QA-PG-01 · TEST LEVELS', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
