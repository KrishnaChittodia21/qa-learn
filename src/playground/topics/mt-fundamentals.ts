// Testing fundamentals playground, "Why bugs happen and where to look" on one shop board. Five modules of a web shop
// stand in the middle (Login, Search, Cart, Checkout, Promo). A developer on the left makes an ERROR, which leaves a
// DEFECT block in Promo; it only becomes a FAILURE when a user's run passes through Promo. Then the principles:
// bugs pile up on two modules (defects cluster), a coupon field's inputs explode into a grid (exhaustive testing is
// impossible), and a test suite that never changes finds fewer new bugs every run (tests wear out). The six STLC phases
// stand along the back, each leaving a deliverable. The last chapter hands over the runs and the "vary the tests" switch.
import { button, slider, toggle } from '../engine/controls';
import type { Plane, Pose, Prism, Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: 0.38, el: 0.62, zoom: 0.8, fx: -90, fy: 0 };
const MY = 30; // module row

const MOD = {
  login: { name: 'LOGIN', x: -400 },
  search: { name: 'SEARCH', x: -250 },
  cart: { name: 'CART', x: -100 },
  checkout: { name: 'CHECKOUT', x: 50 },
  promo: { name: 'PROMO', x: 200 },
} as const;
type Mod = keyof typeof MOD;
const MODS = Object.keys(MOD) as Mod[];

// defect clustering, illustrative counts: 16 of 20 bugs in 2 of 5 modules
const BUGS: Record<Mod, number> = { login: 1, search: 1, cart: 2, checkout: 7, promo: 9 };
const total = MODS.reduce((s, id) => s + BUGS[id], 0);
console.assert(total === 20 && BUGS.checkout + BUGS.promo === 16, 'two modules must hold 16 of the 20 bugs');

// exhaustive testing: a coupon field with 62 possible characters (a–z, A–Z, 0–9)
const combos = (n: number) => 62 ** n;
const YEARS_10 = Math.round(combos(10) / (365.25 * 24 * 3600) / 1e9); // at one test a second, in billions of years
console.assert(combos(2) === 3844 && combos(3) === 238328 && YEARS_10 === 27, '62^10 tests at 1/s take about 27 billion years');

// tests wear out, illustrative counts of NEW bugs found per run: the same suite dries up, a varied one keeps finding
const SAME = [5, 2, 1, 0, 0, 0];
const VARY = [5, 3, 2, 3, 3, 2];
const RUNS = SAME.length;
const newBugs = (run: number, vary: boolean) => (vary ? VARY : SAME)[run - 1];
console.assert(SAME.every((n, i) => i === 0 || n <= SAME[i - 1]) && newBugs(5, false) === 0 && newBugs(5, true) === 3, 'same tests dry up, varied ones keep finding');

// the STLC, the lesson's six phases with their exit criteria and deliverables
const STLC = [
  { name: 'REQUIREMENTS', out: 'QUERY LOG · RTM', exit: 'QUESTIONS ANSWERED' },
  { name: 'PLANNING', out: 'TEST PLAN', exit: 'PLAN APPROVED' },
  { name: 'TEST CASES', out: 'CASES + DATA', exit: 'CASES REVIEWED' },
  { name: 'ENVIRONMENT', out: 'READY ENV', exit: 'SMOKE PASSED' },
  { name: 'EXECUTION', out: 'BUG REPORTS', exit: 'NO OPEN CRITICAL' },
  { name: 'CLOSURE', out: 'SUMMARY', exit: 'REPORT SIGNED OFF' },
];
const SX = (i: number) => -480 + i * 160;
const SY = -150;

function setup(k: Kit) {
  const m = k.iso(HOME);

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: -110, y: 10, w: 1060, d: 440, label: 'A WEB SHOP · ITS BUGS AND ITS TESTS' });
  const M = {} as Record<Mod, Prism>;
  MODS.forEach((id) => {
    M[id] = m.box({ x: MOD[id].x, y: MY, w: 90, d: 60, h: 18, label: MOD[id].name, sub: 'MODULE', labelAt: 'front', spec: `${MOD[id].name}: one module of the shop's code.` });
  });
  const dev = m.box({ x: -560, y: MY, w: 50, d: 50, h: 60, label: 'DEVELOPER', sub: 'HUMAN', labelAt: 'front', tone: 'amber', spec: 'THE DEVELOPER: a person. People make errors: time pressure, an unclear spec, a missed review.' });
  const user = m.box({ x: 370, y: MY, w: 50, d: 50, h: 60, label: 'USER', sub: 'RUNS THE APP', labelAt: 'front', tone: 'cyan', spec: 'THE USER: runs the app. A failure is what they see.' });
  const defect = m.box({ x: MOD.promo.x, y: MY, z0: 18, w: 26, d: 26, h: 14, tone: 'rose', shadow: false, spec: 'THE DEFECT: the coupon is taken off after tax instead of before. A flaw in the code.' });

  // defect clustering: one small cube per bug, stacked on its module
  const piles: Prism[] = [];
  MODS.forEach((id) => {
    for (let i = 0; i < BUGS[id]; i++) piles.push(m.box({ x: MOD[id].x, y: MY, z0: 18 + i * 12, w: 18, d: 18, h: 10, tone: 'rose', shadow: false, spec: `A BUG FOUND IN ${MOD[id].name} (illustrative count: ${BUGS[id]} of ${total}).` }));
  });

  // exhaustive testing: a 6 × 6 grid of input values, grown in waves of 1, 4, 9 and 36
  const field = m.box({ x: -420, y: MY, w: 110, d: 50, h: 18, label: 'COUPON FIELD', sub: '10 CHARACTERS', labelAt: 'front', tone: 'mag', spec: 'THE COUPON FIELD: 10 characters, each one of 62 (a–z, A–Z, 0–9).' });
  const grid: { o: Prism; ring: number }[] = [];
  for (let r = 0; r < 6; r++)
    for (let c = 0; c < 6; c++) grid.push({ ring: Math.max(r, c), o: m.box({ x: -230 + c * 46, y: -80 + r * 46, w: 32, d: 32, h: 14, shadow: false, spec: 'A BLOCK OF INPUT VALUES. Every extra character multiplies them by 62.' }) });
  const PICKS = [0, 5, 21, 35]; // the few values EP, BVA and risk keep
  const cells = grid.map((g) => g.o);

  // tests wear out: the suite and one bar per run, height = new bugs found
  const suite = m.box({ x: -560, y: 170, w: 70, d: 50, h: 30, label: 'TEST SUITE', sub: 'SAME EVERY RUN', labelAt: 'front', tone: 'blue', spec: 'THE TEST SUITE: the same cases and the same data every run, unless you vary them.' });
  const bars = SAME.map((_, i) => m.box({ x: -420 + i * 80, y: 170, w: 44, d: 36, h: 4, label: '', sub: `RUN ${i + 1}`, labelAt: 'front', tone: 'green', spec: `RUN ${i + 1}: the bar shows how many NEW bugs this run found.` }));

  // the STLC along the back
  const phases = STLC.map((p, i) => m.box({ x: SX(i), y: SY, w: 100, d: 56, h: 16, label: p.name, sub: p.out, labelAt: 'front', tone: i === 5 ? 'green' : '', spec: `${i + 1}. ${p.name}: exit when ${p.exit.toLowerCase()}. Deliverable: ${p.out.toLowerCase()}.` }));
  const docs = STLC.map((p, i) => m.box({ x: SX(i), y: SY, z0: 34, w: 24, d: 30, h: 8, tone: 'cyan', shadow: false, spec: `DELIVERABLE: ${p.out}.` }));
  const flow = m.trace([[SX(0), SY], [SX(5), SY]]);
  const token = m.box({ x: SX(0), y: SY, z0: 70, w: 22, d: 22, h: 14, tone: 'blue', shadow: false, spec: 'THE FEATURE under test, moving through the STLC.' });

  /* ---------- cards ---------- */
  const chain = card(k, m, { x: -60, y: -230, z: 220, w: 560, h: 128, face: 'full', centred: true, spec: 'THE CHAIN: a human error leaves a defect; the defect may cause a failure when that code runs.' });
  txt(k, chain.g, 16, 26, 'ERROR → DEFECT → FAILURE', 'tpg-lbl');
  txt(k, chain.g, 16, 54, 'ERROR    the dev thinks the coupon comes off after tax', 'tpg-lbl-s', 'amber');
  txt(k, chain.g, 16, 78, 'DEFECT   PROMO subtracts it after tax: a flaw in the code', 'tpg-lbl-s', 'rose');
  txt(k, chain.g, 16, 102, 'FAILURE  a shopper with a coupon sees the wrong total', 'tpg-lbl-s', 'cyan');
  readable(chain, 13);
  const count = card(k, m, { x: 260, y: -150, z: 200, w: 380, h: 150, face: 'full', centred: true, spec: 'TOO MANY INPUTS: 62 choices per character, multiplied once per character.' });
  [['1 CHARACTER', '62'], ['2 CHARACTERS', '3,844'], ['3 CHARACTERS', '238,328'], ['10 CHARACTERS', '62^10 ≈ 8 × 10^17']].forEach(([a, b], i) => {
    txt(k, count.g, 16, 28 + i * 24, a, 'tpg-lbl-s');
    txt(k, count.g, 364, 28 + i * 24, b, 'tpg-lbl-s', 'end');
  });
  txt(k, count.g, 16, 132, `1 TEST A SECOND: ~${YEARS_10} BILLION YEARS`, 'tpg-lbl', 'rose');
  readable(count, 13);
  const CARDS: Plane[] = [chain, count];

  /* ---------- helpers ---------- */
  const show = (t: gsap.core.Timeline, on: boolean, ...ps: Prism[]) => (on ? m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, 0, ...ps.filter((o) => o.alpha > 0.01)));
  const ALL = [dev, user, defect, ...MODS.map((id) => M[id]), ...piles, field, ...cells, suite, ...bars, ...phases, ...docs, token];
  /** what a chapter starts from: these parts and cards up, everything else down */
  function scene(t: gsap.core.Timeline, on: Prism[], cards: Plane[] = []) {
    show(t, true, plinth, ...on);
    show(t, false, ...ALL.filter((o) => !on.includes(o)));
    m.drawTrace(t, 0.5, on.includes(phases[0]), flow);
    m.fade(t, 0, false, ...CARDS.filter((p) => !cards.includes(p) && p.alpha > 0.01));
    m.fade(t, 0.5, true, ...cards.filter((p) => p.alpha < 0.99));
  }
  const shop = MODS.map((id) => M[id]);
  const floorAt = (o: Prism): Way => [o.x, o.y, 7, 0];
  /** a user's run through the shop, roof to roof; hits the defect when it passes Promo with the defect there */
  function userRun(t: gsap.core.Timeline, at: number, ids: Mod[], color: Color) {
    t.add(() => m.send([floorAt(user), ...ids.map((id) => m.roof(M[id], 8)).reverse()], color, { speed: 360 }), at);
  }

  /** one wear-out session of `runs` runs: the suite sends its tests, each run's bar rises to its new-bug count */
  function wear(t: gsap.core.Timeline, at: number, runs: number, vary: boolean) {
    let s = at + 0.2;
    for (let r = 1; r <= runs; r++) {
      const n = newBugs(r, vary);
      const b = bars[r - 1];
      const hit: Mod[] = vary && r > 1 ? (r % 2 ? ['checkout', 'promo', 'cart'] : ['promo', 'search', 'checkout']) : ['login', 'search', 'cart'];
      b.H = 4 + n * 12; // read by the raise below, at build time
      t.add(() => {
        hit.forEach((id) => m.send([floorAt(suite), m.roof(M[id], 6)], 'blue', { speed: 520 }));
        m.tone(b, n ? 'green' : 'amber');
        m.setLabel(b, `+${n}`);
      }, s);
      m.raise(t, s + 0.5, b);
      t.add(() => {
        if (n) hit.forEach((id) => m.burst(MOD[id].x, MY, 30, 'green', 6));
        k.readout(vary ? 'VARIED TESTS' : 'SAME TESTS', `RUN ${r} · ${n} NEW BUG${n === 1 ? '' : 'S'}`, n ? 'THEY STILL FIND NEW BUGS' : 'THE SAME TESTS FIND NOTHING NEW', n ? 'green' : 'amber');
      }, s + 0.6);
      s += 0.9;
    }
    return s;
  }

  /* ---------- your turn ---------- */
  const you = { runs: 5, vary: false };
  function play(t: gsap.core.Timeline) {
    m.set(false, ...bars); // outside the timeline: set() kills tweens, so it must not run inside it
    const end = wear(t, 0, you.runs, you.vary);
    t.add(() => {
      const n = newBugs(you.runs, you.vary);
      let sum = 0;
      for (let r = 1; r <= you.runs; r++) sum += newBugs(r, you.vary);
      k.readout(you.vary ? 'VARIED TESTS' : 'SAME TESTS', `RUN ${you.runs} · ${n} NEW BUG${n === 1 ? '' : 'S'}`, `${sum} FOUND IN ${you.runs} RUN${you.runs === 1 ? '' : 'S'}${n ? '' : ' · TIME TO CHANGE THE TESTS'}`, n ? 'green' : 'amber');
    }, end);
  }

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Error',
      title: 'A person makes an error',
      body: '<p>An <b>error</b> is a human mistake. The developer thinks the coupon comes off <b>after</b> tax. The spec meant before.</p><p>That mistake leaves a <b>defect</b> (bug, fault) in the PROMO code. Nothing looks wrong yet: the defect just sits there.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        scene(t, [dev, user, ...shop], [chain]);
        t.add(() => m.send([floorAt(dev), m.roof(M.promo, 8)], 'amber', { speed: 420 }), 2.4);
        m.raise(t, 4.4, defect);
        t.add(() => {
          m.burst(MOD.promo.x, MY, 32, 'rose', 14);
          k.readout('ERROR → DEFECT', 'A FLAW IN PROMO', 'NOBODY HAS SEEN IT YET', 'rose');
        }, 4.6);
        noteAt(k, m, t, 5, [-560, MY, 70], [30, -95], ['error: in the head', 'defect: in the code'], 'amber');
      },
      ambient: () => m.float(defect, 4),
    },
    {
      mark: 'Failure',
      title: 'A failure needs a run that hits it',
      body: '<p>A <b>failure</b> is what a user sees when the app runs and goes wrong. A run with no coupon never touches the defect, so it <b>passes</b>.</p><p>A run that uses a coupon hits PROMO: the total is wrong. A defect can hide for months until the right run comes along.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, fx: 0 });
        scene(t, [dev, user, ...shop, defect], [chain]);
        userRun(t, 1.4, ['login', 'cart', 'checkout'], 'green');
        t.add(() => k.readout('RUN 1 · NO COUPON', 'PASS', 'IT NEVER TOUCHES PROMO', 'green'), 4.2);
        userRun(t, 4.8, ['login', 'cart', 'promo', 'checkout'], 'rose');
        t.add(() => {
          m.burst(MOD.promo.x, MY, 40, 'rose', 20);
          m.burst(370, MY, 70, 'rose', 14);
          k.readout('RUN 2 · COUPON SAVE10', 'FAILURE', 'THE TOTAL IS WRONG: THE USER SEES IT', 'rose');
        }, 7.6);
        noteAt(k, m, t, 8, [MOD.promo.x, MY, 40], [60, -170], ['a defect fails only', 'when a run hits it'], 'rose');
      },
      ambient: () => m.float(defect, 4),
    },
    {
      mark: 'Clusters',
      title: 'Defects cluster together',
      body: '<p>Bugs are not spread evenly. A few modules hold most of them: new, complex or often-changed code. Here 16 of 20 bugs sit in <b>Checkout</b> and <b>Promo</b>.</p><p>So test the hot spots deeper. That is the start of risk-based testing.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -80, zoom: 0.86 });
        scene(t, shop);
        MODS.forEach((id, n) => {
          const mine = piles.filter((o) => o.x === MOD[id].x);
          mine.forEach((o, i) => m.raise(t, 1.4 + n * 0.5 + i * 0.12, o));
        });
        t.add(() => k.readout('DEFECTS CLUSTER', '16 OF 20 IN 2 MODULES', 'CHECKOUT 7 · PROMO 9 · THE REST 4', 'rose'), 4.6);
        noteAt(k, m, t, 5, [MOD.promo.x, MY, 140], [40, -70], ['test the hot spots', 'deeper'], 'rose');
      },
    },
    {
      mark: 'Exhaustive',
      title: 'Exhaustive testing is impossible',
      body: '<p>A 10-character coupon field, 62 choices per character: one character is 62 values, two are 3,844, ten are about <b>8 × 10<sup>17</sup></b>. At one test a second that takes billions of years.</p><p>So you pick: <b>equivalence partitions</b>, <b>boundaries</b> and the riskiest values. A few smart tests stand in for the rest.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -120, zoom: 0.84 });
        scene(t, [field], [count]);
        t.add(() => grid.forEach((g) => m.tone(g.o, '')), 0);
        const WAVES: [number, string, string][] = [[0, '1 CHARACTER', '62'], [1, '2 CHARACTERS', '3,844'], [2, '3 CHARACTERS', '238,328'], [5, '10 CHARACTERS', '≈ 8 × 10^17']];
        WAVES.forEach(([ring, key, val], i) => {
          const at = 1.4 + i * 1.1;
          const from = i ? WAVES[i - 1][0] : -1;
          m.raise(t, at, ...grid.filter((g) => g.ring > from && g.ring <= ring).map((g) => g.o));
          t.add(() => k.readout(`${key} · INPUT VALUES`, val, 'TOO MANY TO TRY THEM ALL', i === 3 ? 'rose' : 'mag'), at + 0.3);
        });
        m.lower(t, 6.4, ...cells.filter((_, i) => !PICKS.includes(i)));
        t.add(() => {
          PICKS.forEach((i) => m.tone(cells[i], 'green'));
          k.readout('EP + BVA + RISK', '4 SMART TESTS', 'INSTEAD OF 8 × 10^17', 'green');
        }, 6.6);
      },
    },
    {
      mark: 'Wear out',
      title: 'Tests wear out (the pesticide paradox)',
      body: '<p>Run the <b>same</b> tests with the same data again and again, and they find fewer <b>new</b> bugs each time. Run 1 finds 5. By run 4 they find nothing new.</p><p>The bugs left are in places these tests never go. Change the data, add cases, explore. Old tests still earn their keep as <b>regression</b> checks.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -230, fy: 70 });
        scene(t, [suite, ...shop]);
        const end = wear(t, 1.4, RUNS, false);
        noteAt(k, m, t, end + 0.2, [-20, 170, 4], [60, -110], ['same tests, same data:', 'nothing new to find'], 'amber');
      },
    },
    {
      mark: 'STLC',
      title: 'The STLC: six phases, each with a deliverable',
      body: '<p>The <b>STLC</b> is the steps testers follow: understand, plan, write tests, prepare, run, report. Each phase has <b>entry criteria</b> (can we start?), <b>exit criteria</b> (are we done?) and a <b>deliverable</b>.</p><p>Requirements give a query log, planning a test plan, and so on, up to the test summary report at closure.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -80, fy: -110, zoom: 0.84 });
        scene(t, [...phases, token]);
        t.set(token, { x: SX(0) }, 0);
        let s = 1.6;
        STLC.forEach((p, i) => {
          if (i) t.to(token, { x: SX(i), duration: 0.45, ease: 'power2.inOut' }, s);
          s += i ? 0.45 : 0;
          m.raise(t, s, docs[i]);
          t.add(() => k.readout(`PHASE ${i + 1} · ${p.name}`, p.out, `EXIT: ${p.exit}`, i === 5 ? 'green' : 'cyan'), s);
          s += 0.7;
        });
      },
      ambient: () => m.float(token, 5),
    },
    {
      mark: 'Your turn',
      title: 'Your turn: run the suite',
      body: '<p>Choose how many times to run the suite, and whether you <b>vary the tests</b> (new data, new cases) between runs. Then <b>run the suite</b>.</p><p>Same tests: the bars shrink to nothing. Varied tests: they keep finding new bugs.</p>',
      enter: () => Object.assign(you, { runs: 5, vary: false }),
      try: () => slider('runs', 'Test runs', 1, RUNS, you.runs, '') + toggle('vary', 'Vary the tests', you.vary) + button('run', 'Run the suite', 'primary'),
      onTry() {
        k.ui.bind('runs', '', (v) => (you.runs = v));
        k.ui.toggle('vary', (on) => (you.vary = on));
        k.ui.click('run', () => {
          k.finishBuild();
          k.readout();
          k.fadeNotes();
          k.rerun('wear', play);
        });
      },
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -230, fy: 70 });
        scene(t, [suite, ...shop]);
        t.add(() => k.readout('THE TEST SUITE', 'HOW MANY NEW BUGS?', 'PICK RUNS, THEN RUN THE SUITE', 'blue'), 1.4);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      token.x = SX(0);
      grid.forEach((g) => m.tone(g.o, ''));
    },
  };
}

const script: TopicScript = {
  label: 'A 3D web shop where a developer error leaves a defect in the Promo module that only fails when a user run hits it, with bugs clustering on two modules, a coupon field whose inputs explode, a test suite that wears out, and the six STLC phases with their deliverables.',
  titleBlock: { title: 'WHY BUGS HIDE', drawing: 'QA-PG-25 · TESTING FUNDAMENTALS', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
