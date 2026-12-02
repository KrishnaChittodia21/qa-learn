// Exploratory & risk-based testing playground, "Test the riskiest thing first" as a model. The lesson's coupon
// release (sprint 14) has five charters. A 5 × 5 likelihood × impact grid lies on the floor, each cell tinted by its
// band (green low 1–7, amber medium 8–14, rose high 15–25). Each charter is a tower standing on its cell, as tall as
// its risk score. The towers then line up tallest-first into a test queue, the top charter is written out in the
// Hendrickson template, and a 90-minute SBTM session runs on the coupon-totals charter (Test 60 · Bug 30 · Setup 10)
// and finds BUG-812. The last chapter lets you re-score a charter and watch the queue re-sort.
import { button, seg, slider } from '../engine/controls';
import type { Pose, Prism, Tag } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: -0.35, el: 0.7, zoom: 0.9, fx: 20, fy: -10 };

/* ---------- the charters and the scale (the lesson's backlog; L and I are 1–5 each) ---------- */
type Band = 'high' | 'medium' | 'low';
interface Charter {
  id: string;
  name: string;
  l: number;
  i: number;
  spec: string;
}
const CHARTERS: Charter[] = [
  { id: 'apply', name: 'APPLY', l: 4, i: 5, spec: 'CHARTER #1 · COUPON APPLICATION: expired, future-dated, lowercase and stacked codes. Pricing errors cost money: HIGH.' },
  { id: 'totals', name: 'TOTALS', l: 4, i: 4, spec: 'CHARTER #2 · ORDER TOTALS: quantity changes, item removal and re-adding after a coupon. Double or lost discounts: HIGH.' },
  { id: 'api', name: 'API', l: 3, i: 4, spec: 'CHARTER #3 · COUPON API (POST /cart/coupon): replayed requests, missing auth, huge payloads. MEDIUM.' },
  { id: 'mobile', name: 'MOBILE UI', l: 3, i: 3, spec: 'CHARTER #4 · COUPON UI on mobile Safari and Android Chrome, zoom 200% and a screen reader. MEDIUM.' },
  { id: 'copy', name: 'COPY', l: 2, i: 2, spec: 'CHARTER #5 · COUPON MESSAGES AND COPY in UK and US locales. Misleading text is annoying, rarely costly: LOW.' },
];
const score = (c: { l: number; i: number }) => c.l * c.i;
const band = (s: number): Band => (s >= 15 ? 'high' : s >= 8 ? 'medium' : 'low');
const TONE: Record<Band, Color> = { high: 'rose', medium: 'amber', low: 'green' };
const PLAN_OF: Record<Band, string> = { high: 'TEST FIRST', medium: 'KEY PATHS + 1 SESSION', low: 'SMOKE ONLY' };
/** charter indexes, riskiest first (ties keep backlog order) */
const rank = (cs: { l: number; i: number }[]) => cs.map((_, k) => k).sort((a, b) => score(cs[b]) - score(cs[a]) || a - b);
// the lesson's bands and its ranked backlog: 15 is high, 14 medium, 7 low; the coupon charters rank #1 to #5
console.assert(band(15) === 'high' && band(14) === 'medium' && band(8) === 'medium' && band(7) === 'low' && score({ l: 3, i: 5 }) === 15, 'risk bands must match the lesson table');
console.assert(rank(CHARTERS).join() === '0,1,2,3,4' && rank([{ l: 1, i: 1 }, { l: 5, i: 5 }]).join() === '1,0', 'the queue must sort riskiest first');

/* ---------- the floor, in world units ---------- */
const CELL = 66;
const GX = -230; // grid centre
const GY = 0;
const cellXY = (l: number, i: number): [number, number] => [GX + (i - 3) * CELL, GY - (l - 3) * CELL]; // impact → right, likelihood → back
const QX = (r: number) => -10 + r * 110; // queue slot r, riskiest at the left
const QY = -40;
const towerH = (s: number) => 16 + s * 8;
const BAR = { x0: 0, y: 150, len: 420 };
const TBS: [string, number, Color][] = [
  ['SETUP 10%', 0.1, 'blue'],
  ['TEST 60%', 0.6, 'cyan'],
  ['BUG 30%', 0.3, 'rose'],
];

function setup(k: Kit) {
  const m = k.iso(HOME);

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: 30, y: 0, w: 900, d: 460, label: 'COUPON RELEASE · SPRINT 14' });
  const TILES: Prism[] = [];
  for (let l = 1; l <= 5; l++) {
    for (let i = 1; i <= 5; i++) {
      const [x, y] = cellXY(l, i);
      TILES.push(m.box({ x, y, w: CELL - 6, d: CELL - 6, h: 4, shadow: false, ground: true, ...(l === 3 && i === 3 ? { spec: 'THE RISK MATRIX: likelihood (back) × impact (right), 1–5 each. Green 1–7 low, amber 8–14 medium, rose 15–25 high.' } : {}) }));
    }
  }
  const TOWERS: Prism[] = CHARTERS.map((c, r) => m.box({ x: QX(r), y: QY, w: 40, d: 40, h: 30, label: `#${r + 1} ${c.name}`, tone: 'blue', spec: c.spec }));
  const SEGS: Prism[] = TBS.map(([s, f, c], n) => {
    const x0 = BAR.x0 + TBS.slice(0, n).reduce((a, b) => a + b[1], 0) * BAR.len;
    return m.box({ x: x0 + (f * BAR.len) / 2, y: BAR.y, w: f * BAR.len - 4, d: 30, h: 14, tone: c, label: s, labelAt: 'front', spec: `SESSION TIME (TBS): ${s} of a 90-minute session. High Bug % means a buggy area; high Setup % means environment trouble.` });
  });

  // one card at the back right: a charter, then a session sheet
  const cd = card(k, m, { x: 210, y: -230, z: 200, w: 480, h: 120, face: 'full', centred: true, spec: 'THE CARD: a charter is a one-line mission for one session. The session sheet records what the session did.' });
  const LINES = [txt(k, cd.g, 16, 24, '', 'tpg-lbl-s'), txt(k, cd.g, 16, 50, '', 'tpg-lbl'), txt(k, cd.g, 16, 74, '', 'tpg-lbl'), txt(k, cd.g, 16, 98, '', 'tpg-lbl')];
  readable(cd, 13);
  const setCard = (ls: [string, Color | ''][]) =>
    LINES.forEach((e, n) => {
      e.textContent = ls[n]?.[0] ?? '';
      e.style.fill = ls[n]?.[1] ? `var(--${ls[n][1]})` : '';
    });

  /* ---------- state and helpers ---------- */
  const cur = CHARTERS.map((c) => ({ l: c.l, i: c.i }));
  const restore = () => cur.forEach((c, n) => Object.assign(c, { l: CHARTERS[n].l, i: CHARTERS[n].i }));
  const tags = new Set<Tag>();
  const tag = (x: number, y: number, z: number, s: string, c?: Color) => tags.add(m.tag(x, y, z, s, c));
  const clearTags = () => {
    tags.forEach((g) => m.untag(g));
    tags.clear();
  };
  const show = (t: gsap.core.Timeline, on: boolean, ...ps: Prism[]) => (on ? m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, 0, ...ps.filter((o) => o.alpha > 0.01)));
  const toneTiles = (on: boolean) => TILES.forEach((o, n) => m.tone(o, on ? TONE[band((Math.floor(n / 5) + 1) * ((n % 5) + 1))] : ''));
  const scoreLine = (n: number) => `${cur[n].l} × ${cur[n].i} = ${score(cur[n])}`;
  /** towers to their grid cells or queue slots, at their score heights (`flat`: all the same, unscored) */
  function place(t: gsap.core.Timeline, at: number, where: 'grid' | 'queue', flat = false) {
    const order = rank(cur);
    TOWERS.forEach((o, n) => {
      const [x, y] = where === 'grid' ? cellXY(cur[n].l, cur[n].i) : [QX(order.indexOf(n)), QY];
      const h = flat ? 30 : towerH(score(cur[n]));
      o.H = h; // read by raise, at build time
      t.to(o, { x, y, ...(o.alpha > 0.01 ? { h } : {}), duration: 0.9, ease: 'power2.inOut' }, at + n * 0.06);
      t.add(() => {
        m.tone(o, flat ? 'blue' : TONE[band(score(cur[n]))]);
        m.setLabel(o, `#${n + 1} ${CHARTERS[n].name}`, flat ? '' : scoreLine(n));
      }, at + 0.5);
    });
  }
  function axes() {
    tag(GX + 1.5 * CELL, GY + 3.2 * CELL, 0, 'IMPACT →');
    tag(GX - 2.9 * CELL, GY - 3 * CELL, 0, 'LIKELIHOOD ↑');
  }

  /* ---------- what each chapter starts from ---------- */
  function scene(t: gsap.core.Timeline, w: { grid?: boolean; where: 'grid' | 'queue'; flat?: boolean; card?: boolean }) {
    restore();
    t.add(clearTags, 0);
    t.add(() => toneTiles(!!w.grid), 0);
    show(t, true, plinth);
    if (w.grid) TILES.forEach((o, n) => o.alpha < 0.99 && m.raise(t, 0.2 + n * 0.02, o));
    else show(t, false, ...TILES);
    show(t, false, ...SEGS);
    place(t, 0.2, w.where, w.flat);
    show(t, true, ...TOWERS);
    if (w.card && cd.alpha < 0.99) m.fade(t, 0.6, true, cd);
    if (!w.card && cd.alpha > 0.01) m.fade(t, 0, false, cd);
    if (w.grid) t.add(axes, 1.2);
  }

  /* ---------- your turn ---------- */
  const you = { n: 2, l: CHARTERS[2].l, i: CHARTERS[2].i };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Too much',
      title: 'Five charters, not enough time',
      body: '<p>Sprint 14 adds <b>coupons at checkout</b>. The tester has written five charters: apply, totals, the API, mobile UI and the copy.</p><p>One charter is about one 90-minute session, and a tester runs about <b>three a day</b>. You cannot test everything deeply, so you choose.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        scene(t, { where: 'queue', flat: true });
        t.add(() => {
          setCard([]);
          k.readout('COUPON RELEASE', '5 CHARTERS', '≈ 3 SESSIONS A DAY · WHICH FIRST?', 'blue');
        }, 1.8);
        noteAt(k, m, t, 2.2, [QX(2), QY, 40], [-140, -110], ['all the same height:', 'nothing says which matters'], 'blue');
      },
    },
    {
      mark: 'Score',
      title: 'Score each one: likelihood × impact',
      body: '<p><b>Likelihood</b>: how likely is it to break? New, complex, changed code scores high. <b>Impact</b>: how bad if it does? Money, data and many users score high.</p><p>Multiply, 1–5 each. Applying a coupon: <b>4 × 5 = 20</b>. The copy: <b>2 × 2 = 4</b>. Each tower grows to its score.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, az: -0.65, el: 0.95, zoom: 1.05, fx: -190, fy: -40 });
        scene(t, { grid: true, where: 'grid' });
        t.add(() => k.readout('RISK = L × I', 'APPLY 4 × 5 = 20', 'COPY 2 × 2 = 4 · SCALE 1–25', 'rose'), 2.2);
        noteAt(k, m, t, 2.4, [...cellXY(4, 5), towerH(20)], [60, -80], ['high: 15–25', 'likely to break and costly'], 'rose');
      },
    },
    {
      mark: 'Queue',
      title: 'Risk decides the order and the depth',
      body: '<p>Line the towers up, tallest first. That is the <b>charter backlog</b>.</p><p><b>High</b> (15–25): test first, formal techniques plus exploratory sessions. <b>Medium</b> (8–14): key paths and one session. <b>Low</b> (1–7): a smoke check, and report what you skipped as residual risk.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, { grid: true, where: 'queue' });
        t.add(() => {
          tag(QX(0.5), QY + 60, 0, 'TEST FIRST', 'rose');
          tag(QX(2.5), QY + 60, 0, 'KEY PATHS', 'amber');
          tag(QX(4), QY + 60, 0, 'SMOKE', 'green');
          k.readout('CHARTER BACKLOG', '2 HIGH · 2 MEDIUM · 1 LOW', 'START FROM THE TOP', 'amber');
        }, 1.6);
      },
    },
    {
      mark: 'Charter',
      title: 'A charter for the top risk',
      body: '<p>A charter is a one-line mission: <b>Explore</b> &lt;target&gt; <b>with</b> &lt;resources&gt; <b>to discover</b> &lt;information&gt;.</p><p>Not "explore checkout" (never done), not "enter SAVE10, expect 10% off" (that is a test case). Small enough for one session, wide enough for surprises.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, az: -0.2, zoom: 0.78, fx: 120, fy: -140 });
        scene(t, { grid: true, where: 'queue', card: true });
        t.add(() => {
          setCard([
            ['CHARTER #1 · RISK 20 · HIGH', 'rose'],
            ['EXPLORE coupon application', ''],
            ['WITH expired, future-dated, lowercase, stacked codes', ''],
            ['TO DISCOVER pricing and validation errors', ''],
          ]);
          m.burst(QX(0), QY, towerH(20), 'rose', 16);
          k.readout('HENDRICKSON TEMPLATE', 'EXPLORE · WITH · TO DISCOVER', 'ONE CHARTER ≈ ONE 90-MIN SESSION', 'cyan');
        }, 1.2);
      },
    },
    {
      mark: 'Session',
      title: 'An SBTM session: 90 minutes, one charter',
      body: '<p>Charter #2, order totals, gets a normal <b>90-minute session</b>. The session sheet splits the time: <b>Setup 10%</b>, <b>Test 60%</b>, <b>Bug investigation 30%</b>.</p><p>Remove an item and re-add it: the discount applies twice. <b>BUG-812</b>. 30% on bugs is high, so this area needs more sessions.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, az: -0.15, zoom: 0.78, fx: 160, fy: -60 });
        scene(t, { grid: true, where: 'queue', card: true });
        t.add(() => {
          setCard([
            ['SESSION ET-2025-11-04-AR-02 · 90 MIN', ''],
            ['EXPLORE order total recalculation', ''],
            ['CHARTER 80 / OPPORTUNITY 20', ''],
            ['BUG-812 discount applied twice (High)', 'rose'],
          ]);
        }, 0.4);
        SEGS.forEach((o, n) => m.raise(t, 1 + n * 0.9, o));
        [0, 0.35, 0.7].forEach((d) => t.add(() => m.burst(QX(1), QY, towerH(16) + 10, 'rose', 14), 2.9 + d));
        t.add(() => {
          tag(QX(1), QY + 40, 40, 'BUG-812', 'rose');
          k.readout('SESSION SHEET', 'TEST 60 · BUG 30 · SETUP 10', 'BUG % HIGH → PLAN MORE SESSIONS HERE', 'rose');
        }, 3.8);
        noteAt(k, m, t, 4, [BAR.x0 + BAR.len * 0.85, BAR.y, 14], [40, 60], ['high Bug %: a buggy area', 'high Setup %: environment trouble'], 'rose');
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: re-score a charter',
      body: '<p>Risk is not a one-time spreadsheet. New bugs and changes move charters up or down every sprint.</p><p>Pick a charter, set its <b>likelihood</b> and <b>impact</b>, then <b>re-rank</b>. Its tower moves to its new cell, re-grows, and the queue re-sorts.</p>',
      enter: () => Object.assign(you, { n: 2, l: CHARTERS[2].l, i: CHARTERS[2].i }),
      try: () =>
        seg('ch', 'Charter', CHARTERS.map((c, n): [string, string] => [String(n), c.name]), String(you.n)) +
        slider('l', 'Likelihood', 1, 5, you.l, '') +
        slider('i', 'Impact', 1, 5, you.i, '') +
        button('run', 'Re-rank the backlog', 'primary'),
      onTry() {
        k.ui.seg('ch', (v) => {
          k.finishBuild();
          you.n = +v;
          Object.assign(you, { l: cur[you.n].l, i: cur[you.n].i });
          k.ui.set('l', you.l);
          k.ui.set('i', you.i);
        });
        k.ui.bind('l', '', (v) => (you.l = v));
        k.ui.bind('i', '', (v) => (you.i = v));
        k.ui.click('run', () => {
          k.finishBuild();
          k.readout();
          k.fadeNotes();
          const { n, l, i } = you;
          k.rerun('rank', (t) => {
            t.add(clearTags, 0);
            cur[n].l = l;
            cur[n].i = i;
            const s = score(cur[n]);
            const o = TOWERS[n];
            const [x, y] = cellXY(l, i);
            t.to(o, { x, y, h: 30, duration: 0.8, ease: 'power2.inOut' }, 0);
            t.add(() => m.setLabel(o, `#${n + 1} ${CHARTERS[n].name}`, scoreLine(n)), 0.4);
            t.to(o, { h: towerH(s), duration: 0.7, ease: 'power3.out' }, 0.9);
            t.add(() => m.burst(x, y, towerH(s), TONE[band(s)], 14), 1.5);
            place(t, 1.9, 'queue');
            t.add(() => {
              const r = rank(cur).indexOf(n) + 1;
              k.readout(`#${n + 1} ${CHARTERS[n].name}`, `RISK ${s} · ${PLAN_OF[band(s)]}`, `L${l} × I${i} · QUEUE ${r} OF 5`, TONE[band(s)]);
            }, 3);
          });
        });
      },
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -40 });
        scene(t, { grid: true, where: 'queue' });
        t.add(() => k.readout('YOUR BACKLOG', 'PICK A CHARTER', 'SET L AND I, THEN RE-RANK', 'blue'), 1.4);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      tags.clear();
      restore();
      toneTiles(false);
      setCard([]);
      TOWERS.forEach((o, n) => {
        Object.assign(o, { x: QX(n), y: QY, H: 30 });
        m.tone(o, 'blue');
        m.setLabel(o, `#${n + 1} ${CHARTERS[n].name}`, '');
      });
    },
  };
}

const script: TopicScript = {
  label: 'A 3D likelihood-by-impact risk grid with five coupon-feature charters as towers as tall as their risk scores, lined up tallest-first into a test queue, with a charter card and a 90-minute exploratory session that finds a bug.',
  titleBlock: { title: 'RISKIEST FIRST', drawing: 'QA-PG-16 · RISK & EXPLORATION', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
