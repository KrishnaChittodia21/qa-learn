// Test artifacts playground, "One thread from requirement to report" as a model. Six documents stand along the back of
// the floor: Requirements → Test plan → Scenarios → Test cases → Execution → Summary report, with the exit-criteria
// gate before the report. In front lies the lesson's coupon RTM (SHOP-412) as a floor grid: REQ-CPN-01..05 down the
// side, TC-CPN-01..09 across. A tile lights where a case covers a requirement; REQ-CPN-04's row stays empty (the gap)
// and TC-CPN-09 sits in the "(none)" row (an orphan). Execution turns tiles pass / fail, BUG-881 puts REQ-CPN-03 at
// risk, and the gate reads the exit criteria before the summary report. The last chapter lets you add or drop cases
// and pick the one that fails.
import { button, seg, toggle } from '../engine/controls';
import type { Pose, Prism, Tag } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { along, card, noteAt, pin, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: -0.25, el: 0.66, zoom: 0.78, fx: -30, fy: 10 };
const GRID: Pose = { az: -0.2, el: 0.78, zoom: 0.9, fx: -70, fy: 50 };

/* ---------- the lesson's coupon RTM ---------- */
const REQS = [
  { id: 'REQ-CPN-01', name: 'a valid coupon applies % or fixed off' },
  { id: 'REQ-CPN-02', name: 'minimum cart value 500 (inclusive)' },
  { id: 'REQ-CPN-03', name: 'an expired or used coupon shows an error' },
  { id: 'REQ-CPN-04', name: 'only one coupon per order' },
  { id: 'REQ-CPN-05', name: 'the code is case-insensitive and trimmed' },
];
const NONE = 5; // the "(none)" row: tests that link to no requirement
// case c is TC-CPN-0(c+1); the row it covers. TC-CPN-10 (for REQ-CPN-04) exists only when the learner adds it
const LINK = [0, 0, 1, 1, 1, 2, 2, 4, NONE, 3];
const tc = (c: number) => `TC-CPN-${String(c + 1).padStart(2, '0')}`;
type Run = { add: boolean; drop: boolean; fail: number };
const LESSON: Run = { add: false, drop: false, fail: 6 };
/** what a test cycle gives: cases run, coverage, gaps (untested reqs) and reqs at risk (a linked case failed) */
function cycle(r: Run) {
  const on = LINK.map((_, c) => c).filter((c) => (c < 9 || r.add) && !(r.drop && c === 7));
  const failed = on.includes(r.fail) ? r.fail : -1;
  const gaps = REQS.map((_, q) => q).filter((q) => !on.some((c) => LINK[c] === q));
  const risk = failed >= 0 && LINK[failed] !== NONE ? [LINK[failed]] : [];
  const covered = REQS.length - gaps.length;
  return { on, failed, gaps, risk, covered, passing: covered - risk.length, met: !gaps.length && failed < 0 };
}
// the lesson's numbers: 4/5 covered (REQ-CPN-04 the gap), 3/5 fully passing (REQ-CPN-03 at risk), 9 cases run
const L0 = cycle(LESSON);
console.assert(L0.covered === 4 && L0.passing === 3 && L0.gaps.join() === '3' && L0.risk.join() === '2' && L0.on.length === 9, 'the RTM must match the lesson');
console.assert(cycle({ add: true, drop: false, fail: -1 }).met && cycle({ add: true, drop: true, fail: -1 }).gaps.join() === '4' && cycle({ add: true, drop: true, fail: 7 }).failed === -1, 'adding / dropping cases must move coverage');

/* ---------- the floor, in world units ---------- */
const CELL = 46;
const GX = -250; // column TC-CPN-01
const GY = 0; // row REQ-CPN-01
const cellXY = (r: number, c: number): [number, number] => [GX + c * CELL, GY + r * CELL];
const DY = -200; // the document row
const DOCS = [
  { name: 'REQUIREMENTS', who: 'PO · BA', x: -470, spec: 'REQUIREMENTS: the stories and rules (REQ-CPN-01..05) every test traces back to.' },
  { name: 'TEST PLAN', who: 'QA LEAD', x: -310, spec: 'TEST PLAN: scope in and out, approach, environments, entry, exit and suspension criteria, schedule, risks. Read by PO and managers.' },
  { name: 'SCENARIOS', who: 'TESTER', x: -150, spec: 'TEST SCENARIOS: one line each, WHAT to test. "Coupon needs a minimum cart of 500."' },
  { name: 'TEST CASES', who: 'TESTER · REVIEWER', x: 10, spec: 'TEST CASES: HOW to test: id, requirement, preconditions, data, steps, expected result. Actual and status come at execution.' },
  { name: 'EXECUTION', who: 'XRAY · CI', x: 170, spec: 'TEST EXECUTION: each case run on a build gets Pass, Fail, Blocked or Not run, and failures link to bugs.' },
  { name: 'SUMMARY REPORT', who: 'PO · MANAGER', x: 390, spec: 'TEST SUMMARY REPORT: what was run, what passed, coverage, open bugs, exit criteria met or not, and a recommendation.' },
];
const GATE_X = 280;

type Line = [string, string, Color | ''];
const CARD: Record<'plan' | 'tc' | 'report', Line[]> = {
  plan: [
    ['TEST PLAN TP-CPN-1.0 · RELEASE 3.3 COUPON', '', ''],
    ['SCOPE IN', 'apply / remove coupon · REQ-CPN-01..05', ''],
    ['SCOPE OUT', 'admin console · native apps · load', ''],
    ['APPROACH', 'risk-based · EP, BVA, decision table', ''],
    ['ENTRY', 'build deployed · smoke 100% · data loaded', 'cyan'],
    ['EXIT', '100% run · 0 Blocker/Critical open', 'amber'],
    ['', 'RTM shows every REQ-CPN covered', 'amber'],
    ['DELIVER', 'cases · bugs · daily status · report', ''],
  ],
  tc: [
    ['TC-CPN-04 · CART EXACTLY AT 500', '', ''],
    ['REQ', 'REQ-CPN-02 · priority P1', ''],
    ['PRE', 'logged in as qa_coupon_01', ''],
    ['DATA', 'cart 500.00 · coupon MIN500 (D-05)', ''],
    ['STEPS', '1 open cart  2 apply MIN500', ''],
    ['EXPECTED', '5% off · total 475.00', 'cyan'],
    ['ACTUAL', 'total 475.00 (at execution)', ''],
    ['STATUS', 'PASS · build 3.3.0', 'green'],
  ],
  report: [
    ['TEST SUMMARY REPORT · COUPON · CYCLE 1', '', ''],
    ['RUN', '9 / 9 executed · 8 pass · 1 fail', ''],
    ['COVERAGE', '4 / 5 requirements (80%)', 'rose'],
    ['PASSING', '3 / 5 requirements fully (60%)', 'amber'],
    ['OPEN BUGS', 'BUG-881 Major on REQ-CPN-03', 'rose'],
    ['EXIT', 'NOT MET: REQ-CPN-04 untested', 'rose'],
    ['NEXT', 'write cases for REQ-CPN-04', ''],
    ['', 'PO: TC-CPN-09 needs a requirement', ''],
  ],
};

function setup(k: Kit) {
  const m = k.iso(HOME);

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: -40, y: 10, w: 1060, d: 560, label: 'COUPON RELEASE 3.3 · FROM REQUIREMENT TO REPORT' });
  const D = DOCS.map((d) => m.box({ x: d.x, y: DY, w: 44, d: 44, h: 40, label: d.name, sub: d.who, look: 'doc', spec: d.spec }));
  const gate = m.box({ x: GATE_X, y: DY, w: 14, d: 110, h: 56, label: 'EXIT GATE', labelAt: 'front', look: 'none', tone: 'amber', glass: 0.5, spec: 'EXIT CRITERIA (from the plan): 100% executed, 0 open Blocker or Critical bugs, RTM shows every requirement covered. No report sign-off until they hold.' });
  const flow = m.trace([[DOCS[0].x, DY], [DOCS[5].x, DY]]);
  const toGrid = m.trace([[DOCS[3].x, DY], [DOCS[3].x, GY - 2 * CELL]], { dashed: true });
  const TILES: Prism[] = LINK.map((r, c) =>
    m.box({ x: cellXY(r, c)[0], y: cellXY(r, c)[1], w: CELL - 10, d: CELL - 10, h: 8, shadow: false, ground: true, spec: `${tc(c)} → ${r === NONE ? 'no requirement (an orphan test)' : REQS[r].id}` }),
  );
  const STAT: Prism[] = REQS.map((q, r) => m.box({ x: GX - CELL, y: cellXY(r, 0)[1], w: 30, d: 30, h: 12, shadow: false, ground: true, spec: `${q.id}: ${q.name}` }));

  // the RTM's headers and lines, painted on the floor
  const ox = GX - 1.5 * CELL - 140;
  const oy = GY - 1.5 * CELL - 6;
  const rtm = card(k, m, { kind: 'floor', x: ox, y: oy, w: 140 + 11 * CELL + 12, h: 7 * CELL + 12, spec: 'THE RTM: requirements down the side, test cases across. A lit tile means "this case covers that requirement".' });
  const lx = (x: number) => x - ox;
  const ly = (y: number) => y - oy;
  let d = '';
  for (let r = 0; r <= 6; r++) d += `M${lx(GX - 1.5 * CELL)},${ly(GY - CELL / 2 + r * CELL)}H${lx(GX + 9.5 * CELL)}`;
  for (let c = -1; c <= 10; c++) d += `M${lx(GX - CELL / 2 + c * CELL)},${ly(GY - CELL)}V${ly(GY + 5.5 * CELL)}`;
  k.mk('path', { d, class: 'tpg-ink-thin' }, rtm.g);
  REQS.forEach((q, r) => txt(k, rtm.g, lx(GX - 1.5 * CELL - 8), ly(GY + r * CELL + 5), q.id, 'tpg-lbl', 'end'));
  const noneLbl = txt(k, rtm.g, lx(GX - 1.5 * CELL - 8), ly(GY + NONE * CELL + 5), '(NO REQ)', 'tpg-lbl', 'end');
  const HDR = LINK.map((_, c) => txt(k, rtm.g, lx(GX + c * CELL), ly(GY - CELL + 4), String(c + 1).padStart(2, '0'), 'tpg-lbl', 'middle'));
  txt(k, rtm.g, lx(GX - 1.5 * CELL - 8), ly(GY - CELL + 4), 'TC-CPN →', 'tpg-lbl', 'end');
  readable(rtm, 15);

  // one card on the right, re-written per chapter
  const cd = card(k, m, { x: 330, y: 170, z: 200, w: 560, h: 200, face: 'full', centred: true, spec: 'THE CARD: the artifact this chapter is about, with the lesson’s coupon example.' });
  const ROWS = [26, 54, 76, 98, 120, 142, 164, 186].map((y, n) => [txt(k, cd.g, 16, y, '', n ? 'tpg-lbl-s' : 'tpg-lbl'), txt(k, cd.g, 120, y, '', 'tpg-lbl')]);
  readable(cd, 13);
  const setCard = (ls: Line[]) =>
    ROWS.forEach(([a, b], n) => {
      a.textContent = ls[n]?.[0] ?? '';
      b.textContent = ls[n]?.[1] ?? '';
      b.style.fill = ls[n]?.[2] ? `var(--${ls[n][2]})` : '';
    });

  /* ---------- helpers ---------- */
  const tags = new Set<Tag>();
  const tag = (x: number, y: number, z: number, s: string, c?: Color) => tags.add(m.tag(x, y, z, s, c));
  const clearTags = () => {
    tags.forEach((g) => m.untag(g));
    tags.clear();
  };
  const show = (t: gsap.core.Timeline, at: number, on: boolean, ...ps: Prism[]) => (on ? m.raise(t, at, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, at, ...ps.filter((o) => o.alpha > 0.01)));
  const hdr = (c: number, color: Color | '', on = true) => {
    HDR[c].style.fill = color ? `var(--${color})` : '';
    HDR[c].style.opacity = on ? '' : '0';
  };
  /** links only (cyan, the orphan amber, the gaps rose) or results (green pass, rose fail) */
  function paint(s: ReturnType<typeof cycle>, results: boolean) {
    s.on.forEach((c) => m.tone(TILES[c], LINK[c] === NONE ? 'amber' : !results ? 'cyan' : c === s.failed ? 'rose' : 'green'));
    STAT.forEach((o, r) => m.tone(o, s.gaps.includes(r) || s.risk.includes(r) ? 'rose' : results ? 'green' : 'cyan'));
  }
  /** the card's centre at sheet (sx, sy) once the camera reaches `pose` */
  const place = (t: gsap.core.Timeline, sx: number, sy: number, pose: Pose) => t.add(() => pin(m, cd, sx, sy, pose), 0);
  const rowEnd = (r: number, s: string) => tag(GX + 10 * CELL + 10, cellXY(r, 0)[1], 12, s, 'rose');
  const send = (a: number, b: number, c: Color) => m.send(along([a, DY], [b, DY]), c, { speed: 420 });

  /* ---------- what each chapter starts from ---------- */
  function scene(t: gsap.core.Timeline, w: { grid: boolean; card?: Line[] }) {
    t.add(clearTags, 0);
    show(t, 0.15, true, plinth, ...D, gate);
    m.drawTrace(t, 0.6, true, flow);
    m.drawTrace(t, 0.6, w.grid, toGrid);
    t.add(() => m.tone(gate, 'amber'), 0);
    if (w.grid) {
      if (rtm.alpha < 0.99) m.fade(t, 0.5, true, rtm);
      show(t, 0.6, true, ...STAT);
    } else {
      if (rtm.alpha > 0.01) m.fade(t, 0, false, rtm);
      show(t, 0, false, ...STAT, ...TILES);
    }
    show(t, 0, false, TILES[9]);
    t.add(() => hdr(9, '', false), 0);
    if (w.card) {
      t.add(() => setCard(w.card ?? []), 0.4);
      if (cd.alpha < 0.99) m.fade(t, 0.5, true, cd);
    } else if (cd.alpha > 0.01) m.fade(t, 0, false, cd);
  }
  /** the lesson's tiles up, toned as links */
  function links(t: gsap.core.Timeline, at: number, step = 0) {
    L0.on.forEach((c, n) => {
      if (TILES[c].alpha < 0.99) m.raise(t, at + n * step, TILES[c]);
      t.add(() => m.tone(TILES[c], LINK[c] === NONE ? 'amber' : 'cyan'), at + n * step);
    });
    t.add(() => paint(L0, false), at + L0.on.length * step);
  }

  /** one test cycle on `t`: tiles up for the cases that exist, each case run in turn, then the gate. Returns its end */
  function execute(t: gsap.core.Timeline, at: number, s: ReturnType<typeof cycle>, step: number, blocked = -1) {
    LINK.forEach((_, c) => show(t, at, s.on.includes(c), TILES[c]));
    t.add(() => {
      paint(s, false);
      hdr(9, '', s.on.includes(9));
      send(DOCS[3].x, DOCS[4].x, 'cyan');
    }, at);
    let e = at + 0.6;
    s.on.forEach((c) => {
      const [x, y] = cellXY(LINK[c], c);
      if (c === blocked) {
        t.add(() => {
          m.tone(TILES[c], 'amber');
          tag(x, y, 24, 'BLOCKED · ENV DOWN', 'amber');
        }, e);
        e += 1.2;
      }
      t.add(() => {
        const bad = c === s.failed;
        m.tone(TILES[c], bad ? 'rose' : 'green');
        m.burst(x, y, 10, bad ? 'rose' : 'green', bad ? 14 : 6);
        if (bad) tag(x, y, 24, 'FAIL · BUG OPEN', 'rose');
      }, e);
      e += step;
    });
    t.add(() => {
      paint(s, true);
      s.risk.forEach((r) => rowEnd(r, 'AT RISK'));
      s.gaps.forEach((r) => rowEnd(r, 'UNTESTED'));
    }, e);
    return e;
  }
  /** the gate reads the exit criteria; the report leaves only if they hold */
  function gateCheck(t: gsap.core.Timeline, at: number, s: ReturnType<typeof cycle>, checks: boolean) {
    t.add(() => send(DOCS[4].x, GATE_X, 'cyan'), at);
    t.add(() => {
      m.tone(gate, s.met ? 'green' : 'rose');
      m.burst(GATE_X, DY, 60, s.met ? 'green' : 'rose', 16);
      if (s.met) send(GATE_X, DOCS[5].x, 'green');
      if (!checks) return;
      tag(GATE_X, DY - 60, 190, '100% EXECUTED ✓', 'green');
      tag(GATE_X, DY - 60, 160, '0 BLOCKER / CRITICAL ✓', 'green');
      tag(GATE_X, DY - 60, 130, s.gaps.length ? 'EVERY REQ COVERED ✗' : 'EVERY REQ COVERED ✓', s.gaps.length ? 'rose' : 'green');
    }, at + 0.5);
  }

  /* ---------- your turn ---------- */
  const you: Run = { ...LESSON };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Documents',
      title: 'Six documents, one thread',
      body: '<p>Testing leaves a paper trail. <b>Requirements</b> say what to build. The <b>test plan</b> says how this release will be tested. <b>Scenarios</b> and <b>test cases</b> say what and how to check. <b>Execution</b> records results, and the <b>summary report</b> tells the PO and managers what it means.</p><p>The plan is where the rules live: scope in and out, and the <b>entry</b> and <b>exit criteria</b>.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        place(t, 640, 430, HOME);
        scene(t, { grid: false, card: CARD.plan });
        t.add(() => {
          send(DOCS[0].x, DOCS[5].x, 'cyan');
          k.readout('TEST ARTIFACTS', '6 DOCUMENTS · 1 THREAD', 'EACH ONE HAS A READER', 'blue');
        }, 2.2);
        noteAt(k, m, t, 3, [DOCS[1].x, DY, 0], { x: 420, y: 320 }, ['exit criteria live in the plan', 'measurable, agreed up front'], 'amber');
      },
    },
    {
      mark: 'Test case',
      title: 'A scenario splits into test cases',
      body: '<p>A <b>scenario</b> is one line of <i>what</i>: "a coupon needs a minimum cart of 500". A <b>test case</b> is the <i>how</i>, and one scenario usually becomes several: carts of <b>499, 500 and 501</b>.</p><p>Each case has an <b>id</b>, its <b>requirement</b>, <b>preconditions</b>, <b>test data</b>, <b>steps</b> and an <b>expected result</b>. The <b>actual</b> result and <b>status</b> are filled in when it runs.</p>',
      build(t) {
        const p2: Pose = { ...HOME, zoom: 0.84, fx: -60, fy: -20 };
        m.pose(t, 0, p2);
        place(t, 700, 440, p2);
        scene(t, { grid: false, card: CARD.tc });
        [0, 0.35, 0.7].forEach((dt, n) =>
          t.add(() => {
            send(DOCS[2].x, DOCS[3].x, 'cyan');
            tag(DOCS[3].x, DY, 140 + n * 30, `TC-CPN-0${n + 3} · CART ${499 + n}`, 'cyan');
          }, 1.6 + dt),
        );
        t.add(() => k.readout('SCENARIO → TEST CASES', '1 WHAT → 3 HOWS', 'MIN CART 500: TRY 499 · 500 · 501', 'cyan'), 2.4);
        noteAt(k, m, t, 3.2, [DOCS[2].x, DY, 0], [-40, 120], ['scenario: what to test', 'case: how, with data'], 'cyan');
      },
    },
    {
      mark: 'RTM',
      title: 'The RTM shows coverage, and the gap',
      body: '<p>The <b>requirements traceability matrix</b> links each requirement to its cases. Forward (requirement → tests) finds <b>untested requirements</b>. Backward (test → requirement) finds <b>orphan tests</b>.</p><p>REQ-CPN-04, "one coupon per order", has <b>no tests</b>: its row stays empty. TC-CPN-09 links to no requirement. Coverage: <b>4 of 5</b>.</p>',
      build(t) {
        m.pose(t, 0, GRID);
        scene(t, { grid: true });
        links(t, 1, 0.2);
        t.add(() => {
          rowEnd(3, 'GAP · NO TESTS');
          tag(cellXY(NONE, 8)[0], cellXY(NONE, 8)[1], 30, 'ORPHAN', 'amber');
          hdr(8, 'amber');
          noneLbl.style.fill = 'var(--amber)';
          k.readout('RTM · FORWARD + BACKWARD', 'COVERAGE 4/5 · 80%', 'REQ-CPN-04 UNTESTED · TC-CPN-09 ORPHAN', 'rose');
        }, 3.2);
        noteAt(k, m, t, 3.8, [GX + 9 * CELL, cellXY(3, 0)[1], 0], [20, 80], ['an empty row = a gap:', 'the rule is never tested'], 'rose');
      },
    },
    {
      mark: 'Execution',
      title: 'Execution: results flow into the RTM',
      body: '<p>Each case runs on a build and gets a status: <b>Pass</b>, <b>Fail</b>, <b>Blocked</b> (something stopped it, like a dead environment) or <b>Not run</b>.</p><p>TC-CPN-07 fails and BUG-881 is logged. REQ-CPN-03 has a passing case too, but it is <b>at risk</b>: one failing test means the requirement is not met.</p>',
      build(t) {
        m.pose(t, 0, GRID);
        scene(t, { grid: true });
        links(t, 0.6);
        const end = execute(t, 1.4, L0, 0.35, 4);
        t.add(() => k.readout('EXECUTION · CYCLE 1', '8 PASS · 1 FAIL', 'REQ-CPN-03 AT RISK · BUG-881 MAJOR', 'rose'), end);
        noteAt(k, m, t, end + 0.4, [cellXY(2, 6)[0], cellXY(2, 6)[1], 8], { x: 880, y: 250 }, ['one failed case:', 'the requirement is not met'], 'rose');
      },
    },
    {
      mark: 'Exit gate',
      title: 'Exit criteria, then the summary report',
      body: '<p>Before the report goes out, the <b>exit criteria</b> from the plan are checked: 100% executed, no open Blocker or Critical bugs, every requirement covered in the RTM.</p><p>Two hold, one does not. The <b>summary report</b> says so in numbers: coverage 80%, fully passing 60%, BUG-881 open, and what to do next.</p>',
      build(t) {
        const p5: Pose = { ...HOME, zoom: 0.76, fx: 60, fy: 0 };
        m.pose(t, 0, p5);
        place(t, 920, 470, p5);
        scene(t, { grid: true, card: CARD.report });
        links(t, 0.4);
        t.add(() => paint(L0, true), 0.6);
        gateCheck(t, 1.4, L0, true);
        t.add(() => k.readout('EXIT CRITERIA', 'NOT MET · 2 OF 3', 'THE RTM GAP BLOCKS SIGN-OFF', 'rose'), 2.4);
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: close the gap',
      body: '<p>Add a case for REQ-CPN-04, drop one, and pick which case fails. Then <b>run the cycle</b>.</p><p>Watch the RTM: an empty row or a failing case keeps the exit gate shut.</p>',
      enter: () => Object.assign(you, LESSON),
      try: () =>
        seg('add', 'Tests for REQ-CPN-04', [['0', 'None'], ['1', 'Add TC-CPN-10']], you.add ? '1' : '0') +
        toggle('drop', 'Drop TC-CPN-08 (REQ-CPN-05)', you.drop) +
        seg('fail', 'Which case fails', [['-1', 'None'], ['1', 'TC-02'], ['3', 'TC-04'], ['6', 'TC-07'], ['7', 'TC-08']], String(you.fail)) +
        button('run', 'Run the cycle', 'primary'),
      onTry() {
        k.ui.seg('add', (v) => (you.add = v === '1'));
        k.ui.toggle('drop', (on) => (you.drop = on));
        k.ui.seg('fail', (v) => (you.fail = +v));
        k.ui.click('run', () => {
          k.finishBuild();
          k.readout();
          k.fadeNotes();
          const s = cycle(you);
          k.rerun('cycle', (t) => {
            t.add(clearTags, 0);
            t.add(() => m.tone(gate, 'amber'), 0);
            const end = execute(t, 0.1, s, 0.25);
            gateCheck(t, end, s, false);
            t.add(() => {
              const run = `${s.on.length}/${s.on.length} RUN · ${s.failed >= 0 ? '1 FAILED' : '0 FAILED'}`;
              const cov = `COVERAGE ${s.covered}/${REQS.length}`;
              if (s.gaps.length) k.readout('RTM', `${cov} · ${s.gaps.length === 1 ? REQS[s.gaps[0]].id : `${s.gaps.length} REQS`} UNTESTED`, `EXIT NOT MET · ${run}`, 'rose');
              else if (s.failed >= 0) k.readout('RTM', `${cov} · ${s.risk.length ? `${REQS[s.risk[0]].id} AT RISK` : 'ORPHAN FAILED'}`, `EXIT NOT MET · ${run} · BUG OPEN`, 'rose');
              else k.readout('RTM', `${cov} · EXIT CRITERIA MET`, `${run} · REPORT READY`, 'green');
            }, end + 0.8);
          });
        });
      },
      build(t) {
        m.pose(t, 0, { ...GRID, zoom: 0.82, fx: -20, fy: 0 });
        scene(t, { grid: true });
        links(t, 0.4);
        t.add(() => k.readout('COUPON RTM', 'COVERAGE 4/5', 'ADD, DROP, PICK A FAILURE, THEN RUN', 'blue'), 1.4);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      tags.clear();
      setCard([]);
      [...TILES, ...STAT, gate].forEach((o) => m.tone(o, ''));
      m.tone(gate, 'amber');
      HDR.forEach((_, c) => hdr(c, '', c < 9));
      noneLbl.style.fill = '';
    },
  };
}

const script: TopicScript = {
  label: 'A 3D pipeline of test documents from requirements to the summary report, with a requirements traceability matrix on the floor whose tiles light where test cases cover requirements, show a gap and an orphan, turn pass or fail on execution, and an exit-criteria gate before the report.',
  titleBlock: { title: 'REQUIREMENT TO REPORT', drawing: 'QA-PG-26 · TEST ARTIFACTS', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
