// Agile testing & release playground, "Test from day one" as a sprint board. Six stations stand along the back of the
// floor: Backlog → Refinement → Dev → Test → Done → Release. The lesson's coupon story ("Apply a coupon at checkout",
// SAVE10 on a 79.98 cart) travels along them as a small cyan block, and at each station the tester's part appears:
// questions in refinement (three amigos, Definition of Ready), AC turned into Gherkin while the code is written, the
// Definition of Done gate, then smoke + regression and the go/no-go call for release 4.2. Along the front, cost bars
// grow to the right: a bug found in refinement costs little, one found in production a lot. The last chapter lets you
// pick where a bug is found and whether the DoD includes tests, and shows what it costs.
import { button, seg, toggle } from '../engine/controls';
import type { Pose, Prism, Tag } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: 0.35, el: 0.62, zoom: 0.82, fx: -80, fy: 0 };

/* ---------- the board: the lesson's sprint flow, left to right ---------- */
const ST = {
  backlog: { name: 'BACKLOG', who: 'PRODUCT OWNER', x: -480, spec: 'PRODUCT BACKLOG: the ordered list of all work. The tester asks "how will we test this?" before a story is picked.' },
  refine: { name: 'REFINEMENT', who: 'THREE AMIGOS', x: -320, spec: 'REFINEMENT: business, development and testing agree examples before coding. Output: acceptance criteria, open questions, maybe a split story.' },
  dev: { name: 'IN SPRINT', who: 'DEV + TEST', x: -160, spec: 'IN SPRINT: while the code is written, the tester writes Gherkin and API checks, prepares data and pairs with the developer.' },
  test: { name: 'TEST', who: 'WITHIN A DAY', x: 0, spec: 'TEST: each story is tested as soon as it is deployed, bugs logged, fixes retested, affected regression re-run.' },
  done: { name: 'DONE', who: 'DoD GATE', x: 160, spec: 'DEFINITION OF DONE: the quality bar every item must meet. If testing is not finished, the story is not Done.' },
  release: { name: 'RELEASE', who: 'GO / NO-GO', x: 320, spec: 'RELEASE: smoke + regression on the release candidate, then go/no-go. QA recommends with evidence; the release owner decides.' },
} as const;
type Id = keyof typeof ST;
const ORDER: Id[] = ['backlog', 'refine', 'dev', 'test', 'done', 'release'];
const SY = -90; // station row
const H0 = 30; // the story floats over the stations

/* ---------- what a bug costs, by where it is found ---------- */
// illustrative multipliers: the lesson gives no numbers, these show the usual "the later, the dearer" shape
type Stage = 'refine' | 'dev' | 'test' | 'prod';
const COST: Record<Stage, { x: number; c: number; name: string; tone: Color; stop: Id }> = {
  refine: { x: ST.refine.x, c: 1, name: 'REFINEMENT', tone: 'green', stop: 'refine' },
  dev: { x: ST.dev.x, c: 5, name: 'DEV', tone: 'cyan', stop: 'dev' },
  test: { x: ST.test.x, c: 10, name: 'TEST', tone: 'amber', stop: 'test' },
  prod: { x: ST.release.x, c: 100, name: 'PRODUCTION', tone: 'rose', stop: 'release' },
};
const STAGES: Stage[] = ['refine', 'dev', 'test', 'prod'];
const BY = 160; // cost-bar row, in front
// bars grow with the log of the cost so 100× stays short enough not to hide the board; the labels carry the real ratio
const barH = (c: number) => Math.round(16 + 30 * Math.log10(c));
/** where a bug is really found: without tests in the DoD, the bugs tests would catch slip through the gate */
const foundAt = (where: Stage, dodTests: boolean): Stage => (!dodTests && (where === 'dev' || where === 'test') ? 'prod' : where);
console.assert(foundAt('refine', false) === 'refine' && foundAt('test', true) === 'test' && foundAt('dev', false) === 'prod' && foundAt('prod', true) === 'prod', 'a DoD without tests must let dev/test bugs escape');
console.assert(barH(1) < barH(5) && barH(10) < barH(100) && COST.prod.c / COST.refine.c === 100, 'cost bars must grow to the right');

type Line = [string, Color | ''];
const CARD: Record<'story' | 'amigos' | 'gherkin' | 'dod' | 'gonogo', Line[]> = {
  story: [
    ['STORY · APPLY A COUPON AT CHECKOUT', ''],
    ['As a shopper I want to use a promo code so that I pay less', ''],
    ['AC1  SAVE10 on 79.98 → discount -8.00, total 71.98', ''],
    ['AC2  EXPIRED24 → "This coupon has expired"', ''],
    ['AC3  save10x → "Coupon code not recognised"', ''],
  ],
  amigos: [
    ['THREE AMIGOS · BEFORE ANY CODE', ''],
    ['PO: the rule · DEV: how to build it · TEST: what can go wrong', ''],
    ['Q: MIN100 — is a basket of exactly 100.00 enough?', 'cyan'],
    ['Q: lowercase "save10" — accepted or rejected?', 'cyan'],
    ['DoR: AC with a negative example · test data · dependencies', ''],
  ],
  gherkin: [
    ['AC → GHERKIN, WRITTEN WHILE THE CODE IS', ''],
    ['Scenario: Valid 10% coupon', ''],
    ['  Given my cart totals 79.98', ''],
    ['  When I apply coupon "SAVE10"', ''],
    ['  Then the item total shows "71.98"', 'green'],
  ],
  dod: [
    ['DEFINITION OF DONE · ALL MUST BE TRUE', ''],
    ['✓ every AC verified on staging', 'green'],
    ['✓ regression (smoke + affected areas) passed', 'green'],
    ['✓ no open Critical or High bugs on the story', 'green'],
    ['✓ new Playwright / API checks for the happy path', 'green'],
  ],
  gonogo: [
    ['RELEASE 4.2 · GO / NO-GO', ''],
    ['RC: smoke ✓ · regression ✓ · pass rate 97%', ''],
    ['open: 1 High in refunds, behind a feature flag', 'amber'],
    ['QA RECOMMENDS: GO WITH CONDITIONS', 'green'],
    ['refunds flag OFF · canary at 5% · rollback ready', ''],
  ],
};

function setup(k: Kit) {
  const m = k.iso(HOME);

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: -80, y: 40, w: 980, d: 420, label: 'COUPON STORY · ONE SPRINT, ONE RELEASE' });
  const S = {} as Record<Id, Prism>;
  ORDER.forEach((id) => {
    const s = ST[id];
    S[id] = m.box({ x: s.x, y: SY, w: 100, d: 60, h: 16, label: s.name, sub: s.who, labelAt: 'front', tone: id === 'done' ? 'green' : id === 'release' ? 'mag' : '', spec: s.spec });
  });
  const flow = m.trace([[ST.backlog.x, SY], [ST.release.x, SY]]);
  const BARS = {} as Record<Stage, Prism>;
  STAGES.forEach((st) => {
    const c = COST[st];
    BARS[st] = m.box({ x: c.x, y: BY, w: 56, d: 40, h: barH(c.c), label: `${c.c}×`, sub: c.name, labelAt: 'front', tone: c.tone, spec: `COST OF A BUG FOUND IN ${c.name}: about ${c.c}× (illustrative). The later a bug is found, the more work it undoes.` });
  });
  const story = m.box({ x: ST.backlog.x, y: SY, z0: H0, w: 30, d: 30, h: 18, tone: 'cyan', shadow: false, label: 'COUPON', spec: 'THE STORY: apply a coupon at checkout. SAVE10 on a 79.98 cart gives a total of 71.98.' });
  const bug = m.box({ x: ST.backlog.x, y: SY + 30, z0: H0, w: 16, d: 16, h: 12, tone: 'rose', shadow: false, spec: 'A BUG riding with the story. Where it is found decides what it costs.' });

  // one card at the back, re-written per chapter
  const cd = card(k, m, { x: -80, y: -280, z: 190, w: 600, h: 140, face: 'full', centred: true, spec: 'THE CARD: the story, its acceptance criteria and the tester’s checklists at each step.' });
  const LINES = [24, 52, 76, 100, 124].map((y, n) => txt(k, cd.g, 18, y, '', n ? 'tpg-lbl' : 'tpg-lbl-s'));
  readable(cd, 13);
  const setCard = (ls: Line[]) =>
    LINES.forEach((e, n) => {
      e.textContent = ls[n]?.[0] ?? '';
      e.style.fill = ls[n]?.[1] ? `var(--${ls[n][1]})` : '';
    });

  /* ---------- helpers ---------- */
  const tags = new Set<Tag>();
  const tag = (id: Id, s: string, c?: Color, dz = 0) => tags.add(m.tag(ST[id].x, SY, 110 + dz, s, c));
  const clearTags = () => {
    tags.forEach((g) => m.untag(g));
    tags.clear();
  };
  const show = (t: gsap.core.Timeline, on: boolean, ...ps: Prism[]) => (on ? m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, 0, ...ps.filter((o) => o.alpha > 0.01)));
  /** move the story (and anything it carries) station by station; `arrive` runs on landing. Returns the end time */
  function walk(t: gsap.core.Timeline, at: number, ids: Id[], arrive?: (id: Id) => void, pause = 0.5, carry: Prism[] = []) {
    let s = at;
    t.set([story, ...carry], { x: ST[ids[0]].x }, at);
    for (let i = 1; i < ids.length; i++) {
      const id = ids[i];
      t.to([story, ...carry], { x: ST[id].x, duration: 0.45, ease: 'power2.inOut' }, s);
      s += 0.45;
      t.add(() => {
        m.burst(ST[id].x, SY, 20, 'cyan', 8);
        arrive?.(id);
      }, s);
      s += pause;
    }
    return s;
  }

  /* ---------- what each chapter starts from ---------- */
  function scene(t: gsap.core.Timeline, w: { at: Id; bars: Stage[]; card?: Line[] }) {
    t.add(clearTags, 0);
    t.set(story, { x: ST[w.at].x }, 0);
    show(t, true, plinth, ...ORDER.map((id) => S[id]), story);
    show(t, false, bug, ...STAGES.filter((st) => !w.bars.includes(st)).map((st) => BARS[st]));
    m.drawTrace(t, 0.5, true, flow);
    w.bars.forEach((st, n) => BARS[st].alpha < 0.99 && m.raise(t, 0.8 + n * 0.25, BARS[st]));
    if (w.card) t.add(() => setCard(w.card ?? []), 0.3);
    if (w.card && cd.alpha < 0.99) m.fade(t, 0.5, true, cd);
    if (!w.card && cd.alpha > 0.01) m.fade(t, 0, false, cd);
  }

  /* ---------- your turn ---------- */
  const you = { where: 'test' as Stage, dod: true };
  function play(t: gsap.core.Timeline) {
    const real = foundAt(you.where, you.dod);
    const c = COST[real];
    const path = ORDER.slice(0, ORDER.indexOf(c.stop) + 1);
    t.add(clearTags, 0);
    m.raise(t, 0, bug);
    const end = walk(
      t,
      0.3,
      path,
      (id) => {
        if (id === 'done' && !you.dod) tag('done', 'DoD: NO TESTS · PASSES', 'amber');
      },
      0.35,
      [bug],
    );
    t.add(() => {
      clearTags();
      m.burst(c.x, SY, H0 + 30, c.tone, 18);
      m.burst(c.x, BY, barH(c.c), c.tone, 14);
      tag(c.stop, real === 'prod' ? 'ESCAPED · USERS HIT IT' : `CAUGHT IN ${c.name}`, c.tone, 30);
      const sub = real !== you.where ? 'THE DoD HAD NO TESTS, SO IT SLIPPED THROUGH' : real === 'prod' ? 'HOTFIX, ROLLBACK, UNHAPPY USERS' : 'FIXED BEFORE ANY USER SAW IT';
      k.readout('WHERE THE BUG IS FOUND', `FOUND IN ${c.name} · COST ${c.c}×`, sub, c.tone);
    }, end);
  }

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Story',
      title: 'A story and its acceptance criteria',
      body: '<p>The sprint board runs left to right: <b>backlog</b>, <b>refinement</b>, <b>in sprint</b>, <b>test</b>, <b>done</b>, <b>release</b>. One story travels along it: apply a coupon at checkout.</p><p>Its <b>acceptance criteria</b> give a clear pass or fail: SAVE10 on a 79.98 cart shows a total of <b>71.98</b>. An expired code shows a message.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        scene(t, { at: 'backlog', bars: [], card: CARD.story });
        t.add(() => k.readout('PRODUCT BACKLOG', 'APPLY A COUPON', 'AC: TESTABLE · SPECIFIC · WITH NEGATIVES', 'cyan'), 2.6);
        noteAt(k, m, t, 3, [ST.backlog.x, SY, H0 + 18], { x: 520, y: 190 }, ['"users can apply a coupon" is a wish', '"79.98 → 71.98" is a test'], 'cyan');
      },
      ambient: () => m.float(story, 6),
    },
    {
      mark: 'Refine',
      title: 'Refinement: the tester asks first',
      body: '<p>In the <b>three amigos</b> talk, business, development and testing agree examples <b>before any code</b>. The tester asks what can go wrong: a basket of exactly 100.00? A lowercase code?</p><p>That is <b>shift-left</b>. A question answered here costs almost nothing. The story is <b>Ready</b> when its AC include a negative example and the test data is known.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -200 });
        scene(t, { at: 'backlog', bars: ['refine'], card: CARD.amigos });
        walk(t, 1.2, ['backlog', 'refine'], () => {
          tag('refine', 'HOW WILL WE TEST THIS?', 'cyan');
          k.readout('REFINEMENT · SHIFT-LEFT', 'QUESTIONS, NOT BUGS', 'A BUG CAUGHT HERE COSTS ABOUT 1×', 'green');
        });
        noteAt(k, m, t, 2.8, [COST.refine.x, BY, barH(1)], [-130, -170], ['found in refinement:', 'nothing to undo yet'], 'green');
      },
      ambient: () => m.float(story, 6),
    },
    {
      mark: 'In sprint',
      title: 'In the sprint: tests are written with the code',
      body: '<p>While the developer builds, the tester turns each AC into a <b>Gherkin</b> scenario and API checks, and prepares test data. Each story is tested <b>within a day</b> of being deployed.</p><p>No pile of first-time testing on day 9. A bug found here costs more than a question did, but far less than one in production.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -110 });
        scene(t, { at: 'refine', bars: ['refine', 'dev', 'test'], card: CARD.gherkin });
        walk(t, 1.4, ['refine', 'dev', 'test'], (id) => {
          if (id === 'dev') tag('dev', 'AC → GHERKIN + API CHECKS', 'cyan');
          if (id === 'test') {
            clearTags();
            tag('test', 'TESTED AS IT LANDS', 'amber');
            k.readout('IN SPRINT', 'TEST AS CODE LANDS', 'DEV ≈ 5× · TEST ≈ 10× THE COST OF A QUESTION', 'amber');
          }
        }, 0.9);
      },
      ambient: () => m.float(story, 6),
    },
    {
      mark: 'Done',
      title: 'The Definition of Done gate',
      body: '<p>The <b>Definition of Done</b> applies to every story. The tester makes sure testing is written into it: every AC checked, regression passed, no open Critical or High bug, new automated checks.</p><p>A story that fails it goes back to In Progress, <b>whatever the date</b>. "QA tests next sprint" is a mini-waterfall.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, fx: 20 });
        scene(t, { at: 'test', bars: ['refine', 'dev', 'test'], card: CARD.dod });
        walk(t, 1.4, ['test', 'done'], () => {
          tag('done', 'ALL TRUE → DONE', 'green');
          k.readout('DEFINITION OF DONE', 'DONE = ALL TRUE', 'ONE BOX UNTICKED: BACK TO IN PROGRESS', 'green');
        });
      },
      ambient: () => m.float(story, 6),
    },
    {
      mark: 'Release',
      title: 'Release: smoke, regression, go / no-go',
      body: '<p>On the release candidate: a <b>smoke</b> check, then <b>regression</b>. Release 4.2 passes 97%, with one High bug open in refunds, which sit behind a feature flag.</p><p>QA recommends <b>Go with conditions</b>: refunds flag OFF, canary at 5%, rollback ready. The product owner decides. A bug that escapes past here is the dearest of all.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, fx: 0, zoom: 0.78 });
        scene(t, { at: 'done', bars: STAGES, card: CARD.gonogo });
        walk(t, 1.4, ['done', 'release'], () => {
          tag('release', 'SMOKE ✓ · REGRESSION ✓', 'mag');
          k.readout('RELEASE 4.2', 'GO WITH CONDITIONS', 'PASS 97% · 1 HIGH, FLAGGED · CANARY 5%', 'green');
        });
        noteAt(k, m, t, 3.4, [COST.prod.x, BY, barH(100)], [60, -210], ['escaped to production:', 'hotfix, rollback, users hit it'], 'rose');
      },
      ambient: () => m.float(story, 6),
    },
    {
      mark: 'Your turn',
      title: 'Your turn: where is the bug found?',
      body: '<p>Pick where a bug in the coupon story is found, and whether the <b>Definition of Done</b> includes tests. Then <b>run the sprint</b>.</p><p>Without tests in the DoD, the bugs tests would catch walk straight through the Done gate and are found by users.</p>',
      enter: () => Object.assign(you, { where: 'test', dod: true }),
      try: () =>
        seg('where', 'Bug found in', [['refine', 'Refinement'], ['dev', 'Dev'], ['test', 'Test'], ['prod', 'Production']], you.where) +
        toggle('dod', 'DoD includes tests', you.dod) +
        button('run', 'Run the sprint', 'primary'),
      onTry() {
        k.ui.seg('where', (v) => (you.where = v as Stage));
        k.ui.toggle('dod', (on) => (you.dod = on));
        k.ui.click('run', () => {
          k.finishBuild();
          k.readout();
          k.fadeNotes();
          k.rerun('sprint', play);
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, { at: 'backlog', bars: STAGES });
        t.add(() => k.readout('A BUG IN THE COUPON STORY', 'WHERE IS IT FOUND?', 'PICK A STAGE, THEN RUN THE SPRINT', 'blue'), 1.4);
      },
      ambient: () => m.float(story, 6),
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      tags.clear();
      setCard([]);
      Object.assign(story, { x: ST.backlog.x });
      Object.assign(bug, { x: ST.backlog.x });
    },
  };
}

const script: TopicScript = {
  label: 'A 3D sprint board where a coupon user story travels from backlog through refinement, development, test and the Definition of Done to release, with the tester’s work shown at each station and cost bars that grow the later a bug is found.',
  titleBlock: { title: 'TEST FROM DAY ONE', drawing: 'QA-PG-19 · AGILE & RELEASE', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
