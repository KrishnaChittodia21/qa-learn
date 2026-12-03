// AI in daily QA work, "AI drafts, you decide" as a review line. At the left an AI DRAFT desk turns a story into first
// drafts (test cases, booking data, a Playwright script, an explanation). They ride a belt past five review stations
// taken from the lesson: GAPS (the five things AI misses), RULES (invented rules and vague results), DATA (nothing
// real, every row labelled), CODE (the script checklist) and RUN IT (run it twice, check the trace). Only what passes
// reaches the TEST SUITE shelf on the right. A card at the back shows the lesson's own example at each station. The last
// chapter lets you switch stations off and run a draft with seven issues through the line.
import { button, toggle } from '../engine/controls';
import type { Pose, Prism, Tag } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: 0.35, el: 0.62, zoom: 0.82, fx: -60, fy: 0 };

/* ---------- the line: a draft desk, five review stations, the suite ---------- */
const ST = {
  desk: { name: 'AI DRAFT', who: 'FIRST DRAFTS', x: -480, tone: 'blue', spec: 'THE AI DRAFT DESK: a fast junior colleague who has read every testing blog but never seen your product. Great at first drafts, bad at knowing your rules.' },
  gaps: { name: 'GAPS', who: 'WHAT’S MISSING', x: -340, tone: '', spec: 'GAPS: the five things AI drafts usually miss: negative, boundary, state and navigation, permissions, non-functional.' },
  rules: { name: 'RULES', who: 'INVENTED?', x: -200, tone: '', spec: 'RULES: remove invented rules and error texts (not in the story → Open questions), rewrite vague expected results, merge duplicates.' },
  data: { name: 'DATA', who: 'NOTHING REAL', x: -60, tone: '', spec: 'DATA: synthetic only, reserved domains, formats checked, each row labelled with its purpose and saved for repeatable runs.' },
  code: { name: 'CODE', who: 'CHECKLIST', x: 80, tone: '', spec: 'CODE: the 8-smell checklist: hard waits, CSS/XPath chains, no assertions, missing await, secrets, invented APIs, isVisible() as an assertion, shared state.' },
  run: { name: 'RUN IT', who: 'TWICE + TRACE', x: 220, tone: '', spec: 'RUN IT: a test that runs is not a test that checks. Run it, repeat it (--repeat-each=3) and confirm causes in the trace.' },
  suite: { name: 'TEST SUITE', who: 'REVIEWED, OWNED', x: 370, tone: 'green', spec: 'THE TEST SUITE: reviewed cases in your test tool, data in the repo, code through normal PR review. The AI chat is not your test repository.' },
} as const;
type Id = keyof typeof ST;
const ORDER: Id[] = ['desk', 'gaps', 'rules', 'data', 'code', 'run', 'suite'];
type Station = Exclude<Id, 'desk' | 'suite'>;
const STATIONS: Station[] = ['gaps', 'rules', 'data', 'code', 'run'];
const SY = -60; // the belt
const H0 = 22; // drafts ride just above the station roofs

/* ---------- the try-it draft: seven issues from the lesson, each caught by one station ---------- */
const ISSUES: { at: Station; what: string }[] = [
  { at: 'gaps', what: 'MISSING: Cancel → the cart still shows the same items (state)' },
  { at: 'gaps', what: 'MISSING: a logged-out user opens step one directly (permissions)' },
  { at: 'rules', what: 'TC4 "postal code must be 5 digits": not in the story' },
  { at: 'data', what: 'checkout 2026-08-01 before check-in 2026-08-05, unlabelled' },
  { at: 'code', what: 'page.waitForTimeout(3000): slow and still flaky' },
  { at: 'code', what: 'no assertion: passes even if the order never completes' },
  { at: 'run', what: 'toBeDisplayed(): an invented API, fails when run' },
];
/** which issues a line with these stations switched on lets through */
const shipped = (on: Record<Station, boolean>) => ISSUES.filter((i) => !on[i.at]);
console.assert(shipped({ gaps: true, rules: true, data: true, code: true, run: true }).length === 0 && shipped({ gaps: false, rules: true, data: true, code: false, run: true }).length === 4, 'each issue must be caught only by its own station');

type Line = [string, Color | ''];
const CARD: Record<'fits' | 'prompt' | 'review' | 'data' | 'code' | 'explain', Line[]> = {
  fits: [
    ['WHERE AI FITS IN A TESTER’S DAY', ''],
    ['test cases from a story · risk: happy-path bias, invented rules', ''],
    ['test data · risk: real data leaking in or out, invalid formats', ''],
    ['bug reports and logs · risk: facts you never observed', ''],
    ['Playwright code · risk: flaky patterns, invented APIs, no assertions', ''],
  ],
  prompt: [
    ['PROMPT · SCENARIOS FIRST, DETAILS LATER', ''],
    ['ROLE: senior QA engineer · <story> checkout step one </story>', ''],
    ['TASK: one-line scenarios: positive | negative | boundary | state …', ''],
    ['RULE: cite the story line for each, or write "NOT IN STORY"', 'cyan'],
    ['RULE: don’t invent error texts or limits → "Open questions"', 'cyan'],
  ],
  review: [
    ['REVIEW NOTES · CHECKOUT STEP ONE', ''],
    ['TC3 First name not provided → DELETE (duplicate of TC2)', 'rose'],
    ['TC4 Postal code must be 5 digits → QUESTION (not in story)', 'amber'],
    ['TC5 Names should work correctly → REWRITE (vague)', 'amber'],
    ['ADDED: Cancel keeps items · logged out · keyboard only', 'green'],
  ],
  data: [
    ['BOOKING DATA · RESTFUL BOOKER POST /booking', ''],
    ['valid-basic · Asha Verma · 150 · 05-01 → 05-03', 'green'],
    ['valid-apostrophe-and-accent · José O’Brien · 99', 'green'],
    ['boundary-zero-price · totalprice 0', 'green'],
    ['invalid-checkout-before-checkin · 08-05 → 08-01 · LABELLED', 'amber'],
  ],
  code: [
    ['AI SCRIPT · READ THE ASSERTIONS FIRST', ''],
    ['waitForTimeout(3000) → await expect(locator).toBeVisible()', ''],
    ['//*[@id="login-button"] → getByRole(\'button\', { name: … })', ''],
    ['\'secret_sauce\' in the code → process.env.SAUCE_PASSWORD', ''],
    ['no assertion → expect "Thank you for your order!"', 'green'],
  ],
  explain: [
    ['EXPLAIN THIS FAILURE · GIVE IT THE SYMPTOMS', ''],
    ['ERROR: strict mode violation: resolved to 6 elements', 'rose'],
    ['CODE: getByRole(\'button\', { name: \'Add to cart\' }).click()', ''],
    ['TRIED: waitForTimeout(2000), no change', ''],
    ['FIX: .filter({ hasText: \'Sauce Labs Backpack\' }), then the trace', 'green'],
  ],
};

const DOT = ' · '; // the display font collapses normal spaces

function setup(k: Kit) {
  const m = k.iso(HOME);

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: -55, y: 40, w: 1010, d: 380, label: 'ONE DRAFT · FIVE REVIEWS · ONE SUITE' });
  const S = {} as Record<Id, Prism>;
  ORDER.forEach((id) => {
    const s = ST[id];
    const big = id === 'desk' || id === 'suite';
    S[id] = m.box({ x: s.x, y: SY, w: big ? 104 : 86, d: big ? 84 : 60, h: 16, label: s.name, sub: s.who, labelAt: 'front', tone: s.tone, spec: s.spec });
  });
  const belt = m.trace([[ST.desk.x, SY], [ST.suite.x, SY]]);
  // seven drafts: hidden until a chapter needs them; parked on the desk in two rows
  const park = (i: number): [number, number] => [ST.desk.x - 30 + (i % 4) * 20, SY - 14 + Math.floor(i / 4) * 26];
  const D: Prism[] = ISSUES.map((iss, i) => m.box({ x: park(i)[0], y: park(i)[1], z0: H0, w: 15, d: 15, h: 12, tone: 'blue', shadow: false, spec: `A DRAFT ITEM WITH AN ISSUE: ${iss.what}` }));
  // cases the tester adds at GAPS
  const ADD: Prism[] = [0, 1, 2].map((i) => m.box({ x: ST.gaps.x - 22 + i * 22, y: SY - 58, w: 15, d: 15, h: 12, tone: 'green', spec: 'A CASE THE TESTER ADDED: state, permissions or accessibility, the categories AI drafts usually miss.' }));

  const cd = card(k, m, { x: -60, y: -270, z: 190, w: 620, h: 140, face: 'full', centred: true, spec: 'THE CARD: the lesson’s own example at each station.' });
  const LINES = [24, 52, 76, 100, 124].map((y, n) => txt(k, cd.g, 18, y, '', n ? 'tpg-lbl' : 'tpg-lbl-s'));
  readable(cd, 13);
  const setCard = (ls: Line[]) =>
    LINES.forEach((e, n) => {
      e.textContent = ls[n]?.[0] ?? '';
      e.style.fill = ls[n]?.[1] ? `var(--${ls[n][1]})` : '';
    });

  /* ---------- helpers ---------- */
  const tags = new Set<Tag>();
  const tag = (id: Id, s: string, c?: Color, dz = 0) => tags.add(m.tag(ST[id].x, SY, 90 + dz, s, c));
  const clearTags = () => {
    tags.forEach((g) => m.untag(g));
    tags.clear();
  };
  const show = (t: gsap.core.Timeline, on: boolean, ...ps: Prism[]) => (on ? m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, 0, ...ps.filter((o) => o.alpha > 0.01)));
  const lit = (on: Partial<Record<Id, Color>>) => ORDER.forEach((id) => m.tone(S[id], on[id] ?? ST[id].tone));
  /** park the drafts on the desk (blue) and show the first `n` */
  function parkDrafts(t: gsap.core.Timeline, n: number) {
    t.add(() => D.forEach((o, i) => (Object.assign(o, { x: park(i)[0], y: park(i)[1] }), m.tone(o, 'blue'))), 0);
    show(t, true, ...D.slice(0, n));
    show(t, false, ...D.slice(n));
  }
  /** glide draft `i` to station `id` from `at`; returns the arrival time */
  function glide(t: gsap.core.Timeline, at: number, i: number, id: Id, dy = 0) {
    const dist = Math.abs(ST[id].x - D[i].x);
    const dur = 0.3 + dist / 700;
    t.to(D[i], { x: ST[id].x, y: SY + dy, duration: dur, ease: 'power1.inOut' }, at);
    return at + dur;
  }
  /** a draft is stopped at a station: it turns `c` and drops below the belt */
  function stop(t: gsap.core.Timeline, when: number, i: number, id: Id, c: Color) {
    t.add(() => {
      m.tone(D[i], c);
      m.burst(ST[id].x, SY, H0 + 12, c, 10);
    }, when);
    t.to(D[i], { y: SY + 44 + (i % 2) * 18, duration: 0.3, ease: 'power2.in' }, when + 0.1);
  }

  /* ---------- what each chapter starts from ---------- */
  function scene(t: gsap.core.Timeline, w: { drafts: number; added?: boolean; card?: Line[]; lit?: Partial<Record<Id, Color>> }) {
    t.add(clearTags, 0);
    t.add(() => lit(w.lit ?? {}), 0.2);
    show(t, true, plinth, ...ORDER.map((id) => S[id]));
    parkDrafts(t, w.drafts);
    show(t, !!w.added, ...ADD);
    m.drawTrace(t, 0.5, true, belt);
    if (w.card) t.add(() => setCard(w.card ?? []), 0.3);
    if (w.card && cd.alpha < 0.99) m.fade(t, 0.5, true, cd);
    if (!w.card && cd.alpha > 0.01) m.fade(t, 0, false, cd);
  }

  /* ---------- your turn ---------- */
  const you: Record<Station, boolean> = { gaps: true, rules: true, data: true, code: true, run: true };
  function play(t: gsap.core.Timeline) {
    t.add(clearTags, 0);
    t.add(() => lit(Object.fromEntries(STATIONS.map((s) => [s, you[s] ? 'cyan' : 'grey'])) as Partial<Record<Id, Color>>), 0);
    parkDrafts(t, ISSUES.length);
    let slot = 0;
    let end = 0.6;
    ISSUES.forEach((iss, i) => {
      const at = 0.6 + i * 0.35;
      if (you[iss.at]) {
        const arrive = glide(t, at, i, iss.at);
        stop(t, arrive, i, iss.at, 'green');
        end = Math.max(end, arrive + 0.4);
      } else {
        const n = slot++;
        const arrive = glide(t, at, i, 'suite', -26 + (n % 3) * 26);
        t.to(D[i], { x: ST.suite.x - 26 + Math.floor(n / 3) * 26, duration: 0.2 }, arrive);
        t.add(() => {
          m.tone(D[i], 'rose');
          m.burst(ST.suite.x, SY, H0 + 12, 'rose', 10);
        }, arrive);
        end = Math.max(end, arrive + 0.3);
      }
    });
    t.add(() => {
      const out = shipped(you);
      const caught = ISSUES.length - out.length;
      if (out.length) tag('suite', `${out.length} ISSUE${out.length > 1 ? 'S' : ''} SHIPPED`, 'rose');
      else tag('suite', 'CLEAN DRAFT IN', 'green');
      const sub = out.length ? `LET THROUGH: ${[...new Set(out.map((o) => ST[o.at].name))].join(', ')}` : 'EVERY ISSUE STOPPED BY ITS STATION';
      k.readout('THE DRAFT THROUGH YOUR LINE', [`${ISSUES.length} ISSUES IN DRAFT`, `${caught} CAUGHT`, `${out.length} SHIPPED TO THE SUITE`].join(DOT), sub, out.length ? 'rose' : 'green');
    }, end);
  }

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Where AI fits',
      title: 'Where AI fits in a tester’s day',
      body: '<p>AI is a fast, tireless <b>junior colleague</b> who has read every testing blog but has never seen your product. It is great at <b>first drafts</b>: test cases, test data, bug reports, log summaries, Playwright code.</p><p>Every one of those tasks has a typical risk, so every draft passes a <b>review station</b> before it reaches your suite. Draft with AI, decide as a tester.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        scene(t, { drafts: 0, card: CARD.fits, lit: { desk: 'blue' } });
        t.add(() => k.readout('A TESTER’S DAY WITH AI', 'DRAFT WITH AI', 'DECIDE AS A TESTER', 'blue'), 2.6);
        noteAt(k, m, t, 3, [ST.desk.x, SY, 20], { x: 420, y: 530 }, ['great at first drafts', 'bad at knowing your rules'], 'blue');
      },
    },
    {
      mark: 'Draft',
      title: 'Generating test cases: scenarios first',
      body: '<p>Think of your own top risks first, then prompt with the <b>real story</b>: checkout step one, three required fields. Ask for scenarios grouped by category, each citing its story line or marked <b>NOT IN STORY</b>.</p><p>Ask for <b>one-line scenarios first</b>. Reviewing 15 one-liners is much faster than reviewing 15 full test cases. Details come later, for the ones you keep.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -140 });
        scene(t, { drafts: 0, card: CARD.prompt, lit: { desk: 'blue' } });
        show(t, true, ...D.slice(0, 6));
        t.add(() => {
          m.burst(ST.desk.x, SY, H0 + 12, 'blue', 14);
          tag('desk', 'SCENARIOS, ONE LINE EACH', 'blue');
          k.readout('CHECKOUT STEP ONE', 'SCENARIOS FIRST', 'CITE THE STORY · UNKNOWNS → OPEN QUESTIONS', 'cyan');
        }, 1.6);
      },
    },
    {
      mark: 'Review',
      title: 'Review: what the draft misses and makes up',
      body: '<p>AI covers what the story <i>says</i>; it rarely asks what it <i>doesn’t</i>. At <b>GAPS</b> you add the missing categories: Cancel keeps the cart, a logged-out user, keyboard only. At <b>RULES</b> you question invented rules ("must be 5 digits"), rewrite vague results and delete duplicates.</p><p>Then quantify it: "18 cases; I removed 3 duplicates and 2 invented rules, and added 7."</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -230 });
        scene(t, { drafts: 6, card: CARD.review, lit: { gaps: 'cyan', rules: 'cyan' } });
        // two drafts stop at RULES (a duplicate, an invented rule); the rest pass to DATA
        [0, 1, 2, 3, 4, 5].forEach((i) => {
          const at = 1.3 + i * 0.25;
          if (i === 2 || i === 4) stop(t, glide(t, at, i, 'rules'), i, 'rules', i === 2 ? 'rose' : 'amber');
          else glide(t, at, i, 'data', -20 + (i % 3) * 20);
        });
        show(t, true, ...ADD);
        t.add(() => {
          tag('rules', 'DUPLICATE · NOT IN STORY', 'amber', 40);
          k.readout('REVIEWING THE AI DRAFT', '18 → 20 CASES', '3 DUPLICATES, 2 INVENTED RULES OUT · 7 MISSING CASES IN', 'green');
        }, 3.4);
        noteAt(k, m, t, 3.6, [ST.gaps.x, SY - 58, 12], { x: 540, y: 520 }, ['added by the tester:', 'Cancel keeps items,', 'logged out, keyboard only'], 'green');
      },
    },
    {
      mark: 'Test data',
      title: 'Test data: synthetic in, labelled out',
      body: '<p>AI is an excellent fake-data factory: names with apostrophes and accents, boundary values, JSON bodies for <b>POST /booking</b>. Nothing real goes in: describe the shape, never paste production rows.</p><p>Check what comes out. A checkout before the check-in is fine as <b>negative data</b> only once it is <b>labelled</b>. Save the rows so every run uses the same data.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -110 });
        scene(t, { drafts: 4, card: CARD.data, lit: { data: 'cyan' } });
        [0, 1, 2, 3].forEach((i) => {
          const arrive = glide(t, 1.3 + i * 0.3, i, 'data', -24 + i * 16);
          t.add(() => m.tone(D[i], i === 3 ? 'amber' : 'green'), arrive);
        });
        t.add(() => {
          tag('data', 'DATES SWAPPED → LABELLED', 'amber');
          k.readout('RESTFUL BOOKER DATA', 'NOTHING REAL IN', 'CHECK FORMATS · LABEL EACH ROW · SAVE IT', 'amber');
        }, 3.2);
        noteAt(k, m, t, 3.4, [ST.data.x, SY, 30], { x: 560, y: 520 }, ['20 production orders "to copy"', 'is a data leak, not test data'], 'rose');
      },
    },
    {
      mark: 'Script',
      title: 'An AI-written Playwright script',
      body: '<p>AI test code usually <b>runs</b> the first time. That is the danger: a test that runs is not a test that checks. Read the <b>assertions first</b>: the generated checkout test has none, so it passes even if the order never completes.</p><p>Then the checklist: hard waits become web-first assertions, XPath becomes <b>getByRole</b>, secrets move to <b>process.env</b>. Then run it, and run it again.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, { drafts: 0, card: CARD.code, lit: { code: 'cyan', run: 'cyan' } });
        show(t, true, D[4]);
        stop(t, glide(t, 1.3, 4, 'code'), 4, 'code', 'amber');
        t.add(() => {
          tag('code', 'NO ASSERTION · HARD WAIT · XPATH', 'amber');
          k.readout('AI SCRIPT REVIEW', 'RUNS ≠ CHECKS', 'NO MEANINGFUL ASSERTION = NO TEST', 'amber');
        }, 2.4);
      },
    },
    {
      mark: 'Explain',
      title: 'Asking AI to explain a failing test',
      body: '<p>Give it the symptoms: the <b>exact error</b>, the line of code, what you expected, where it fails and what you already tried. Ask for causes ranked, and how to confirm each.</p><p>Here the locator matches <b>6 Add to cart buttons</b>. The answer, filter by the product card, is a <b>hypothesis</b> until <b>RUN IT</b> and the trace confirm it. AI can’t see the DOM, the CI machine or the timing.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, { drafts: 0, card: CARD.explain, lit: { run: 'cyan' } });
        show(t, true, D[6]);
        t.add(() => m.tone(D[6], 'amber'), 1.2);
        const arrive = glide(t, 1.3, 6, 'run');
        t.add(() => {
          m.tone(D[6], 'green');
          m.burst(ST.run.x, SY, H0 + 12, 'green', 12);
          tag('run', 'CONFIRMED IN THE TRACE', 'green');
        }, arrive + 0.2);
        glide(t, arrive + 0.6, 6, 'suite');
        t.add(() => k.readout('STRICT MODE VIOLATION', '6 MATCHES → 1', 'AI EXPLAINS THE ERROR · THE TRACE CONFIRMS IT', 'green'), arrive + 1.4);
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: which reviews do you skip?',
      body: '<p>The draft holds <b>seven issues</b> from this lesson: two missing cases, an invented rule, swapped dates, a hard wait, no assertion and an invented API. Each is stopped by one station.</p><p>Switch stations off, then <b>run the draft</b>. Whatever no station stops lands in your suite.</p>',
      enter: () => Object.assign(you, { gaps: true, rules: true, data: true, code: true, run: true }),
      try: () => STATIONS.map((s) => toggle(s, `${ST[s].name} review`, you[s])).join('') + button('go', 'Run the draft', 'primary'),
      onTry() {
        STATIONS.forEach((s) => k.ui.toggle(s, (on) => (you[s] = on)));
        k.ui.click('go', () => {
          k.finishBuild();
          k.readout();
          k.fadeNotes();
          k.rerun('draft', play);
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, { drafts: 7 });
        t.add(() => k.readout('A DRAFT WITH 7 ISSUES', 'WHICH REVIEWS RUN?', 'SWITCH STATIONS OFF, THEN RUN THE DRAFT', 'blue'), 1.4);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      tags.clear();
      setCard([]);
      D.forEach((o, i) => Object.assign(o, { x: park(i)[0], y: park(i)[1] }));
    },
  };
}

const script: TopicScript = {
  label: 'A 3D review line where an AI draft desk sends test cases, test data, a Playwright script and a failure explanation past five review stations (gaps, invented rules, data, code checklist, run it) and only reviewed work reaches the test suite.',
  titleBlock: { title: 'AI DRAFTS, YOU DECIDE', drawing: 'QA-PG-29 · AI IN DAILY QA', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
