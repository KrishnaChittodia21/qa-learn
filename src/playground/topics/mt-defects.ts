// Defect management playground, "A bug's journey" as a board game. The life-cycle statuses stand on the floor as
// stations joined by traces: the core path runs New → Assigned → Open → Fixed → Ready for retest along the back row,
// then Retest → Verified → Closed along the front. Reopened sits in the middle and loops back to Open; the side exits
// (Rejected, Duplicate, Deferred) hang off New on the left. BUG-210, a small rose block, hops from station to station.
// Cards show what a good report holds and the severity vs priority grid. The last chapter hands over the branch points.
import { button, seg } from '../engine/controls';
import type { Plane, Pose, Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: 0.42, el: 0.62, zoom: 0.84, fx: -150, fy: 0 };
type XY = [number, number];

// the statuses, the lesson's names; who holds the bug there; where it stands on the board
const ST = {
  new: { name: 'NEW', who: 'TESTER', at: [-400, -130], tone: '', spec: 'NEW: the tester has logged the bug. Nobody has reviewed it yet.' },
  assigned: { name: 'ASSIGNED', who: 'LEAD / TRIAGE', at: [-230, -130], tone: '', spec: 'ASSIGNED: triage accepted it as a real bug and gave it to a developer.' },
  open: { name: 'OPEN', who: 'DEVELOPER', at: [-60, -130], tone: '', spec: 'OPEN (in progress): the developer is analysing and fixing it.' },
  fixed: { name: 'FIXED', who: 'DEVELOPER', at: [110, -130], tone: '', spec: 'FIXED: the code change is made, unit-tested and merged.' },
  ready: { name: 'READY FOR RETEST', who: 'DEV / BUILD', at: [280, -130], tone: '', spec: 'READY FOR RETEST: the fix is deployed to the test environment.' },
  retest: { name: 'RETEST', who: 'TESTER', at: [280, 130], tone: 'cyan', spec: 'RETEST: the tester re-runs the exact failing steps on the fixed build.' },
  verified: { name: 'VERIFIED', who: 'TESTER', at: [110, 130], tone: 'green', spec: 'VERIFIED: the fix works in the stated build.' },
  closed: { name: 'CLOSED', who: 'TESTER / LEAD', at: [-60, 130], tone: 'green', spec: 'CLOSED: done, including a regression check around the fix.' },
  reopened: { name: 'REOPENED', who: 'TESTER', at: [20, 0], tone: 'rose', spec: 'REOPENED: the retest failed, or the bug came back later. Back to the developer.' },
  rejected: { name: 'REJECTED', who: 'NOT A BUG', at: [-590, -130], tone: 'amber', spec: 'REJECTED / NOT A BUG: works as designed, user error, environment fault or a misread requirement.' },
  duplicate: { name: 'DUPLICATE', who: 'LINK THE ORIGINAL', at: [-590, 0], tone: 'amber', spec: 'DUPLICATE: the same problem is already logged. Link it to the original.' },
  deferred: { name: 'DEFERRED', who: 'NEXT RELEASE', at: [-590, 130], tone: 'amber', spec: 'DEFERRED: a real bug, but the fix moves to a later release.' },
} as const;
type Id = keyof typeof ST;

// the board's paths, centre to centre (the stations hide the ends)
const EDGES: Record<string, XY[]> = {
  'new>assigned': [[-400, -130], [-230, -130]],
  'assigned>open': [[-230, -130], [-60, -130]],
  'open>fixed': [[-60, -130], [110, -130]],
  'fixed>ready': [[110, -130], [280, -130]],
  'ready>retest': [[280, -130], [280, 130]],
  'retest>verified': [[280, 130], [110, 130]],
  'verified>closed': [[110, 130], [-60, 130]],
  'retest>reopened': [[280, 130], [200, 130], [200, 0], [20, 0]],
  'reopened>open': [[20, 0], [-60, 0], [-60, -130]],
  'new>rejected': [[-400, -130], [-590, -130]],
  'new>duplicate': [[-400, -130], [-495, -130], [-495, 0], [-590, 0]],
  'new>deferred': [[-400, -130], [-495, -130], [-495, 130], [-590, 130]],
};
const CORE: Id[] = ['new', 'assigned', 'open', 'fixed', 'ready', 'retest', 'verified', 'closed'];

type Triage = 'valid' | 'rejected' | 'duplicate' | 'deferred';
type Result = 'pass' | 'fail';
/** the statuses a bug visits for a triage decision and a first retest result (a failed retest passes the second time) */
function journey(tri: Triage, res: Result): Id[] {
  if (tri !== 'valid') return ['new', tri];
  if (res === 'pass') return CORE;
  return [...CORE.slice(0, 6), 'reopened', 'open', 'fixed', 'ready', 'retest', 'verified', 'closed'];
}

function setup(k: Kit) {
  const { clock, mk } = k;
  const m = k.iso(HOME);

  /* ---------- the board ---------- */
  const plinth = m.floor({ x: -150, y: 0, w: 1000, d: 400, label: 'BUG-210 · ITS LIFE CYCLE' });
  const S = {} as Record<Id, Prism>;
  (Object.keys(ST) as Id[]).forEach((id) => {
    const s = ST[id];
    S[id] = m.box({ x: s.at[0], y: s.at[1], w: 84, d: 56, h: 16, label: s.name, sub: s.who, labelAt: 'front', tone: s.tone, spec: s.spec });
  });
  const TR = Object.fromEntries(Object.entries(EDGES).map(([key, pts]) => [key, m.trace(pts, key.includes('>rej') || key.includes('>dup') || key.includes('>def') ? { dashed: true } : {})]));
  const back = m.trace([[-60, 130], [20, 130], [20, 0]], { dashed: true, color: 'rose' }); // closed → reopened, "came back later"
  const SIDE: Id[] = ['rejected', 'duplicate', 'deferred'];
  const MAIN = (Object.keys(ST) as Id[]).filter((id) => !SIDE.includes(id) && id !== 'reopened');

  /* ---------- the bug ---------- */
  const H0 = 30; // the token hovers over the stations
  const bug = m.box({ x: -400, y: -130, z0: H0, w: 24, d: 24, h: 16, tone: 'rose', shadow: false, label: 'BUG-210', spec: 'BUG-210: the cart badge still shows "1" after removing the last item. Watch it move through its statuses.' });
  const home = () => Object.assign(bug, { x: ST.new.at[0], y: ST.new.at[1] });

  /* ---------- the bug report, on a card ---------- */
  const rep = card(k, m, { x: 250, y: -60, z: 360, w: 330, h: 214, face: 'full', centred: true, spec: 'BUG REPORT: one bug, a specific title, environment, numbered steps, expected vs actual, evidence, severity and priority.' });
  txt(k, rep.g, 14, 22, 'BUG-210 · BUG REPORT', 'tpg-lbl');
  const R = (y: number, key: string, val: string) => {
    txt(k, rep.g, 14, y, key, 'tpg-lbl-s');
    txt(k, rep.g, 104, y, val, 'tpg-lbl-s');
  };
  R(46, 'TITLE', 'Cart: badge shows "1"');
  R(62, '', 'after last item removed');
  R(84, 'ENV', 'QA · build 3.4.1 · Chrome');
  R(106, 'STEPS', '1 add item  2 open cart');
  R(122, '', '3 remove it');
  R(144, 'EXPECTED', 'badge disappears');
  R(164, 'ACTUAL', 'badge still shows "1"');
  R(186, 'SEV / PRI', 'Minor · P3 + reason');
  R(204, 'EVIDENCE', 'screenshot attached');
  // Bugsy, the mascot, in the corner of the report
  const bugsy = mk('g', { transform: 'translate(304 28)' }, rep.g);
  mk('path', { d: 'M-10,-4L-17,-9M-10,2L-18,2M-10,8L-17,13M10,-4L17,-9M10,2L18,2M10,8L17,13M-4,-14L-8,-21M4,-14L8,-21', class: 'tpg-ink-thin' }, bugsy);
  const shell = mk('ellipse', { cx: 0, cy: 3, rx: 10, ry: 12, class: 'tpg-ink' }, bugsy);
  shell.style.fill = 'var(--rose)';
  mk('circle', { cx: 0, cy: -11, r: 6, class: 'tpg-ink' }, bugsy);
  mk('path', { d: 'M-2,-12h.01M2,-12h.01M0,-9v15', class: 'tpg-ink-thin' }, bugsy);

  /* ---------- severity vs priority, a 2 × 2 card ---------- */
  const grid = card(k, m, { x: 100, y: -200, z: 300, w: 430, h: 262, face: 'full', centred: true, spec: 'SEVERITY vs PRIORITY: severity is how badly it hurts (set by QA). Priority is how soon to fix it (set by the PO or lead). All four mixes happen.' });
  txt(k, grid.g, 14, 24, 'SEVERITY (QA) vs PRIORITY (PO)', 'tpg-lbl');
  txt(k, grid.g, 160, 52, 'HIGH PRIORITY', 'tpg-lbl-s', 'middle');
  txt(k, grid.g, 332, 52, 'LOW PRIORITY', 'tpg-lbl-s', 'middle');
  txt(k, grid.g, 14, 106, 'HIGH', 'tpg-lbl-s');
  txt(k, grid.g, 14, 122, 'SEV', 'tpg-lbl-s');
  txt(k, grid.g, 14, 202, 'LOW', 'tpg-lbl-s');
  txt(k, grid.g, 14, 218, 'SEV', 'tpg-lbl-s');
  mk('path', { d: 'M74,64H418M74,160H418M74,252H418M74,64V252M246,64V252M418,64V252', class: 'tpg-ink-thin' }, grid.g);
  const cell = (x: number, y: number, lines: string[], c: Color) => lines.forEach((l, i) => txt(k, grid.g, x, y + i * 20, l, 'tpg-lbl-s', 'middle', c));
  cell(160, 92, ['Payment fails', 'for every card', 'FIX NOW'], 'rose');
  cell(332, 92, ['Old export', 'crashes >10k', 'rows · can wait'], 'amber');
  cell(160, 186, ['Brand name', 'misspelled', 'before launch'], 'amber');
  cell(332, 186, ['Typo in the', 'FAQ footer', 'whenever'], 'green');
  const CARDS: Plane[] = [rep, grid];
  readable(rep, 12);
  readable(grid, 14);

  /* ---------- helpers ---------- */
  function tag(text: string, at: [number, number, number], c: Color, life = 1.6) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  const above = (id: Id, dz = 110): [number, number, number] => [ST[id].at[0], ST[id].at[1], dz];
  const SPEED = 420;
  /** the points from station a to b along the board */
  function pathOf(a: Id, b: Id): XY[] {
    const f = EDGES[`${a}>${b}`];
    if (f) return f;
    return [...EDGES[`${b}>${a}`]].reverse();
  }
  /** move the bug along `ids` on timeline `t` from `at`; `arrive(id, i)` runs as it lands on each one. Returns the end time */
  function walk(t: gsap.core.Timeline, at: number, ids: Id[], arrive?: (id: Id, i: number) => void, pause = 0.35, speed = SPEED) {
    let s = at;
    t.set(bug, { x: ST[ids[0]].at[0], y: ST[ids[0]].at[1] }, at);
    for (let i = 1; i < ids.length; i++) {
      const pts = pathOf(ids[i - 1], ids[i]);
      for (let j = 1; j < pts.length; j++) {
        const d = Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
        t.to(bug, { x: pts[j][0], y: pts[j][1], duration: d / speed, ease: j === pts.length - 1 ? 'power2.out' : 'none' }, s);
        s += d / speed;
      }
      const id = ids[i];
      t.add(() => {
        m.burst(ST[id].at[0], ST[id].at[1], 20, (ST[id].tone || 'blue') as Color, 8);
        arrive?.(id, i);
      }, s);
      s += pause;
    }
    return s;
  }
  const say = (id: Id, sub?: string) => k.readout('BUG-210', ST[id].name, sub ?? `HELD BY: ${ST[id].who}`, (ST[id].tone || 'blue') as Color);

  /* ---------- what each chapter shows ---------- */
  function scene(t: gsap.core.Timeline, on: Plane[] = []) {
    const show = (yes: boolean, ...ps: Prism[]) => (yes ? m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, 0, ...ps.filter((o) => o.alpha > 0.01)));
    show(true, plinth, ...MAIN.map((id) => S[id]), S.reopened, ...SIDE.map((id) => S[id]), bug);
    m.drawTrace(t, 0.6, true, ...Object.values(TR));
    m.fade(t, 0, false, ...CARDS.filter((p) => !on.includes(p) && p.alpha > 0.01));
    m.fade(t, 0.5, true, ...on.filter((p) => p.alpha < 0.99));
  }

  /* ---------- your turn ---------- */
  const you = { tri: 'valid' as Triage, res: 'fail' as Result };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Reported',
      title: 'Found and reported: New',
      body: '<p>You find a bug and log it. Its status is <b>New</b>: logged, not yet reviewed. You, the tester, hold it.</p><p>A good report lets a developer repeat the bug in five minutes: a specific <b>title</b>, the <b>environment</b>, numbered <b>steps</b>, <b>expected vs actual</b>, evidence, <b>severity</b> and <b>priority</b>.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        t.set(bug, { x: ST.new.at[0], y: ST.new.at[1] }, 0);
        scene(t, [rep]);
        t.add(() => (say('new', 'HELD BY: TESTER · LOGGED, NOT YET REVIEWED'), m.burst(ST.new.at[0], ST.new.at[1], H0 + 16, 'rose', 12)), 2.6);
        noteAt(k, m, t, 3.2, [ST.new.at[0], ST.new.at[1] - 20, H0 + 16], { x: 500, y: 90 }, ['one bug per report', 'a dev repeats it in 5 min'], 'rose');
      },
      ambient: () => m.float(bug, 6),
    },
    {
      mark: 'Triage',
      title: 'Triage: Assigned, or a side exit',
      body: '<p><b>Triage</b> asks: is it valid, is it a duplicate, how severe, how urgent, who owns it? A valid bug goes to a developer: <b>Assigned</b>, then <b>Open</b> while they work on it.</p><p>Side exits: <b>Rejected</b> (not a bug), <b>Duplicate</b> (already logged, link it) and <b>Deferred</b> (real, but fixed in a later release).</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -230, zoom: 0.9 });
        scene(t);
        const ghost = (id: Id, at: number) =>
          t.add(() => {
            m.send(pathOf('new', id).map(([x, y]) => [x, y, 7, 0]), 'amber', { speed: 380 });
            tag(id === 'rejected' ? 'WORKS AS DESIGNED' : id === 'duplicate' ? 'SAME AS BUG-88' : 'NEXT RELEASE', above(id, 50), 'amber', 2.2);
          }, at);
        ghost('rejected', 1.6);
        ghost('duplicate', 2.2);
        ghost('deferred', 2.8);
        walk(t, 4, ['new', 'assigned', 'open'], (id) => {
          say(id);
          tag(id === 'assigned' ? 'LEAD: GIVEN TO SANA' : 'SANA IS ON IT', above(id), 'blue', 1.8);
        }, 0.8);
        noteAt(k, m, t, 6.4, [ST.deferred.at[0], ST.deferred.at[1] + 30, 0], [80, 120], ['Rejected = not a bug', 'Deferred = a real bug, fixed later'], 'amber');
      },
      ambient: () => m.float(bug, 6),
    },
    {
      mark: 'Fix & retest',
      title: 'Fix, retest, verify, close',
      body: '<p>The developer fixes it in build 3.4.2: <b>Fixed</b>, then <b>Ready for retest</b> once it is deployed. You re-run the exact failing steps: <b>Retest</b>.</p><p>The badge is gone: <b>Verified</b>. You also check nearby (regression), then <b>Closed</b>. The developer does not close their own fix.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -40 });
        scene(t);
        walk(t, 1.4, ['open', 'fixed', 'ready', 'retest', 'verified', 'closed'], (id) => {
          say(id);
          const word: Partial<Record<Id, [string, Color]>> = { fixed: ['BUILD 3.4.2', 'blue'], ready: ['DEPLOYED', 'blue'], retest: ['SAME STEPS', 'cyan'], verified: ['BADGE GONE', 'green'], closed: ['+ REGRESSION', 'green'] };
          const w = word[id];
          if (w) tag(w[0], above(id), w[1], 1.8);
        }, 0.6);
        noteAt(k, m, t, 7, [ST.verified.at[0], ST.verified.at[1] + 30, 0], [-200, 110], ['retest: the failing steps', 'regression: what is nearby'], 'cyan');
      },
      ambient: () => m.float(bug, 6),
    },
    {
      mark: 'Reopened',
      title: 'The retest fails: Reopened',
      body: '<p>If the same steps still fail, the bug is <b>Reopened</b> and goes back to the developer. It also reopens if it comes back after it was closed.</p><p>Those steps pass but you see a <b>different</b> failure? Do not reopen. Log a <b>new</b> bug and link it.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -40, az: 0.5 });
        scene(t);
        m.drawTrace(t, 0.8, true, back);
        const end = walk(t, 1.4, ['ready', 'retest', 'reopened', 'open'], (id) => {
          say(id);
          if (id === 'retest') tag('STILL SHOWS "1"', above(id), 'rose', 1.8);
          if (id === 'reopened') tag('SAME STEPS FAIL', above(id), 'rose', 1.8);
          if (id === 'open') tag('BACK TO SANA', above(id), 'blue', 1.8);
        }, 0.7);
        t.add(() => m.send(m.run(back), 'rose', { speed: 300 }), end + 0.2);
        noteAt(k, m, t, end + 0.6, [-20, 130, 0], [-150, 90], ['it came back after closing?', 'reopen it too'], 'rose');
      },
      ambient: () => m.float(bug, 6),
    },
    {
      mark: 'Severity',
      title: 'Severity vs priority',
      body: '<p><b>Severity</b> is how badly the bug hurts the app or the user. The tester sets it. <b>Priority</b> is how soon it must be fixed. The product owner or lead sets it.</p><p>They are independent. A crash two staff members hit twice a year can wait. A misspelt brand name on launch day cannot.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, zoom: 0.74, fy: -170 });
        scene(t, [grid]);
        t.add(() => k.readout('SEVERITY vs PRIORITY', 'IMPACT ≠ URGENCY', 'SEVERITY: QA · PRIORITY: PO / LEAD', 'amber'), 1.6);
      },
      ambient: () => m.float(bug, 6),
    },
    {
      mark: 'Your turn',
      title: 'Your turn: send the bug',
      body: '<p>Decide at the two branch points: what triage says, and how the first retest goes. Then <b>send the bug</b> and watch its path.</p><p>Count the hops. A failed retest costs a whole loop back through the developer.</p>',
      enter: () => Object.assign(you, { tri: 'valid', res: 'fail' }),
      try: () =>
        seg('tri', 'Triage decides', [['valid', 'Valid'], ['rejected', 'Rejected'], ['duplicate', 'Duplicate'], ['deferred', 'Deferred']], you.tri) +
        seg('res', 'First retest', [['pass', 'Passes'], ['fail', 'Fails']], you.res) +
        button('send', 'Send the bug', 'primary'),
      onTry() {
        k.ui.seg('tri', (v) => (you.tri = v as Triage));
        k.ui.seg('res', (v) => (you.res = v as Result));
        k.ui.click('send', () => {
          k.finishBuild();
          k.readout();
          const ids = journey(you.tri, you.res);
          const hops = ids.length - 1;
          k.rerun('send', (t) => {
            const end = walk(t, 0.2, ids, (id, i) => {
              say(id, `HOP ${i} · HELD BY: ${ST[id].who}`);
              if (id === 'reopened') tag('RETEST FAILED', above(id), 'rose', 1.4);
            }, 0.2, 640);
            t.add(() => {
              const last = ids[ids.length - 1];
              const loop = ids.includes('reopened') ? ' · REOPENED ONCE' : '';
              k.readout('FINAL STATE', ST[last].name, `${hops} HOP${hops === 1 ? '' : 'S'}${loop}`, (ST[last].tone || 'blue') as Color);
              tag(last === 'closed' ? 'DONE' : 'OFF THE PATH', above(last), (ST[last].tone || 'blue') as Color, 2.4);
            }, end);
          });
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        t.set(bug, { x: ST.new.at[0], y: ST.new.at[1] }, 0);
        scene(t);
        t.add(() => k.readout('BUG-210', 'NEW', 'PICK THE BRANCHES, THEN SEND IT', 'rose'), 1.4);
      },
      ambient: () => m.float(bug, 6),
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      home();
    },
  };
}

const script: TopicScript = {
  label: 'A 3D board of the defect life cycle: a bug moves from New through Assigned, Open, Fixed, Ready for retest, Retest and Verified to Closed, loops back through Reopened when a retest fails, or leaves early as Rejected, Duplicate or Deferred.',
  titleBlock: { title: "A BUG'S JOURNEY", drawing: 'QA-PG-04 · DEFECT LIFE CYCLE', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
