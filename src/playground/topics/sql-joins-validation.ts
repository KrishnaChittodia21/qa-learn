// SQL joins playground, "Matching rows" as a model. The lesson's two tables stand as racks of row slabs on the plinth
// (customers back left, orders back right), each row's values on a tag. A join lights each pair it matches, leaves a
// beam between them and drops a row onto the result rack in front; rows an outer join keeps without a partner land
// hollow and grey, with NULL on the empty side. The query floats on a card between the racks. Later chapters use joins
// to validate data: an orphan order found with LEFT JOIN … IS NULL, and a duplicate customer key that doubles rows.
import { button, seg, toggle } from '../engine/controls';
import type { Pose, Prism, Tag, Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: -0.18, el: 0.8, zoom: 0.95, fx: 0, fy: 20 };

// the lesson's running dataset, plus two rows the validation chapters add on purpose
type Cust = { id: number; name: string };
type Ord = { id: number; cid: number | null };
const CUST: Cust[] = [
  { id: 1, name: 'ASHA' },
  { id: 2, name: 'RAVI' },
  { id: 3, name: 'MEERA' },
  { id: 1, name: 'ASHA' }, // [3] a duplicate key
];
const ORD: Ord[] = [
  { id: 101, cid: 1 },
  { id: 102, cid: 1 },
  { id: 103, cid: 2 },
  { id: 104, cid: null }, // [3] a guest checkout: valid, matches nobody
  { id: 105, cid: 9 }, // [4] an orphan: customer 9 does not exist
];
type Join = 'inner' | 'left' | 'right' | 'full';
type Data = { dup: boolean; orphan: boolean };
type Row = { ci: number; oi: number }; // -1: that side is NULL
const BASE: Data = { dup: false, orphan: false };
const JOIN_SQL: Record<Join, string> = { inner: 'INNER JOIN', left: 'LEFT JOIN', right: 'RIGHT JOIN', full: 'FULL OUTER JOIN' };

const shown = (d: Data) => ({ cs: d.dup ? [0, 1, 2, 3] : [0, 1, 2], os: d.orphan ? [0, 1, 2, 3, 4] : [0, 1, 2, 3] });
// NULL never equals anything, so 104 (customer_id NULL) and 105 (no customer 9) never match
const hits = (ci: number, oi: number) => ORD[oi].cid !== null && ORD[oi].cid === CUST[ci].id;
function joinRows(type: Join, d: Data): Row[] {
  const { cs, os } = shown(d);
  const rows: Row[] = [];
  const hit = new Set<number>();
  for (const ci of cs) {
    const ms = os.filter((oi) => hits(ci, oi));
    ms.forEach((oi) => (rows.push({ ci, oi }), hit.add(oi)));
    if (!ms.length && (type === 'left' || type === 'full')) rows.push({ ci, oi: -1 });
  }
  if (type === 'right' || type === 'full') os.forEach((oi) => !hit.has(oi) && rows.push({ ci: -1, oi }));
  return rows;
}
console.assert((['inner', 'left', 'right', 'full'] as Join[]).map((j) => joinRows(j, BASE).length).join() === '3,4,4,5', 'join counts must match the lesson');
const joinSql = (type: Join) => ['SELECT c.name, o.id', 'FROM customers c', `${JOIN_SQL[type]} orders o`, '\u00a0\u00a0ON o.customer_id = c.id'];
const ORPHAN_SQL = ['SELECT o.id FROM orders o', 'LEFT JOIN customers c', '\u00a0\u00a0ON c.id = o.customer_id', 'WHERE o.customer_id IS NOT NULL', '\u00a0\u00a0AND c.id IS NULL'];

// the bench, in world units: the two input racks at the back, the result rack in front
const CX = -320;
const OX = 320;
const IN_Y = (i: number) => -235 + i * 44;
const RES_Y = (i: number) => 0 + i * 36;
const SLAB = { w: 170, d: 30, h: 12 };
const RW = 220;

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: 0, y: 10, w: 1040, d: 600, label: 'MATCHING ROWS · TWO TABLES, ONE RESULT' });
  const slab = (x: number, y: number, w: number, spec?: string) => m.box({ x, y, w, d: SLAB.d, h: SLAB.h, ...(spec ? { spec } : {}) });
  const CS = CUST.map((_, i) => slab(CX, IN_Y(i), SLAB.w, i === 0 ? 'CUSTOMERS: one row per customer. id is the primary key, so each id should appear once.' : undefined));
  const OS = ORD.map((_, i) => slab(OX, IN_Y(i), SLAB.w, i === 0 ? 'ORDERS: one row per order. customer_id points at customers.id; that is the key the join matches on.' : undefined));
  const RS = [...Array(8)].map((_, i) => slab(0, RES_Y(i), RW, i === 0 ? 'RESULT: one row per matching pair, plus the unmatched rows an outer join keeps, padded with NULL.' : undefined));
  const ALL_IN = [...CS, ...OS];

  // a beam for every pair that can match (the duplicate ASHA matches 101 and 102 too)
  const end = (o: Prism, side: 1 | -1): [number, number, number] => [o.x + (side * SLAB.w) / 2, o.y, SLAB.h + 1];
  const PAIRS = CUST.flatMap((_, ci) => ORD.map((_, oi) => ({ ci, oi })).filter((p) => hits(p.ci, p.oi)));
  const BEAM = new Map(PAIRS.map(({ ci, oi }) => [`${ci}-${oi}`, m.beam(() => end(CS[ci], 1), () => end(OS[oi], -1), 'cyan')]));
  const ALL_BEAMS = [...BEAM.values()];

  // the query, on a card floating at the front right
  const qCard = card(k, m, { x: 360, y: 200, z: 70, w: 330, h: 146, face: 'full', centred: true, spec: 'THE QUERY: the SQL that builds the result rack in front.' });
  txt(k, qCard.g, 16, 22, 'THE QUERY', 'tpg-lbl-s');
  const qLines = [46, 68, 90, 112, 134].map((y) => txt(k, qCard.g, 16, y, '', 'tpg-lbl'));
  readable(qCard, 13);
  const setSql = (lines: string[]) => qLines.forEach((e, i) => (e.textContent = lines[i] ?? ''));

  /* ---------- helpers ---------- */
  function tag(text: string, at: [number, number, number], c: Color, life = 1.4) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  const show = (t: gsap.core.Timeline, on: boolean, ...ps: Prism[]) => (on ? m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, 0, ...ps.filter((o) => o.alpha > 0.01)));
  const baseTone = (o: Prism) => m.tone(o, o === CS[3] ? 'amber' : o === OS[4] ? 'rose' : '');

  // the values on each input row, as tags (tags go at every chapter change, so each build writes them again)
  const rowTag = new Map<Prism, Tag>();
  const custText = (i: number) => `${CUST[i].id}  ${CUST[i].name}`;
  const ordText = (i: number) => `${ORD[i].id} → ${ORD[i].cid ?? 'NULL'}`;
  function labelRow(o: Prism, on: boolean) {
    const old = rowTag.get(o);
    if (old) m.untag(old);
    rowTag.delete(o);
    if (!on) return;
    const ci = CS.indexOf(o);
    const oi = OS.indexOf(o);
    const text = ci >= 0 ? custText(ci) : ordText(oi);
    const c: Color | undefined = o === CS[3] ? 'amber' : o === OS[4] ? 'rose' : undefined;
    rowTag.set(o, m.tag(o.x, o.y, SLAB.h + 2, text, c));
  }
  function labelRacks(d: Data) {
    const { cs, os } = shown(d);
    m.tag(CX, IN_Y(0) - 42, 6, 'CUSTOMERS · ID NAME');
    m.tag(OX, IN_Y(0) - 42, 6, 'ORDERS · ID → CUSTOMER_ID');
    cs.forEach((i) => labelRow(CS[i], true));
    os.forEach((i) => labelRow(OS[i], true));
  }

  // the result rack: its tags, and how many rows are up
  const res: { tags: Tag[]; n: number } = { tags: [], n: 0 };
  const clearTags = () => {
    res.tags.forEach((tg) => m.untag(tg));
    res.tags = [];
  };
  /** empty the result rack (the rows the last play raised) and switch off the beams */
  function clearRes(t: gsap.core.Timeline, at: number, n = res.n) {
    t.add(() => {
      clearTags();
      ALL_IN.forEach(baseTone);
    }, at);
    m.beamOn(t, at, false, ...ALL_BEAMS);
    m.lower(t, at, ...RS.slice(0, n));
  }

  /**
   * One query on timeline `t` from `t0`: every row the join makes lights its pair (a packet and a beam for a match, a
   * stub that stops halfway for no match) and drops onto the result rack, hollow and grey when one side is NULL. With
   * `keep`, a WHERE then removes the rows it rejects and the kept ones close up. Ends on the readout.
   */
  function play(t: gsap.core.Timeline, t0: number, type: Join, d: Data, ro: (rows: Row[], nulls: number) => [string, string, string, Color], keep?: (r: Row) => boolean) {
    const all = joinRows(type, d);
    const step = 0.45;
    let at = t0;
    t.add(() => res.tags.push(m.tag(0, RES_Y(0) - 34, 6, 'RESULT · C.NAME  O.ID')), at);
    all.forEach((r, i) => {
      const nul = r.ci < 0 || r.oi < 0;
      const c = r.ci >= 0 ? CS[r.ci] : null;
      const o = r.oi >= 0 ? OS[r.oi] : null;
      t.add(() => {
        if (c) m.tone(c, 'blue');
        if (o) m.tone(o, 'cyan');
        if (c && o) m.send([[...end(c, 1), 0], [...end(o, -1), 1]] as Way[], 'cyan', { speed: 1100 });
        else {
          const from = c ? end(c, 1) : end(o!, -1);
          const to: [number, number, number] = [from[0] + (c ? 110 : -110), from[1], 4];
          m.send([[...from, 0], [...to, 1]] as Way[], 'amber', { speed: 500, onDone: () => m.burst(...to, 'amber', 6) });
          tag('NO MATCH', [to[0], to[1], 30], 'amber', 1.2);
        }
      }, at);
      if (c && o) m.beamOn(t, at + 0.25, true, BEAM.get(`${r.ci}-${r.oi}`)!);
      RS[i].glass = nul ? 0.25 : 1; // read by raise below, at build time
      t.add(() => m.tone(RS[i], nul ? 'grey' : 'cyan'), at + 0.25);
      m.raise(t, at + 0.25, RS[i]);
      const text = `${c ? CUST[r.ci].name : 'NULL'} · ${o ? ORD[r.oi].id : 'NULL'}`;
      t.add(() => res.tags.push(m.tag(0, RES_Y(i), SLAB.h + 2, text, nul ? 'amber' : undefined)), at + 0.5);
      t.add(() => [c, o].forEach((p) => p && baseTone(p)), at + step);
      at += step;
    });
    let rows = all;
    if (keep) {
      // WHERE runs after the join: the rows it rejects burst and the rack empties, then the kept rows land again
      at += 0.6;
      rows = all.filter(keep);
      t.add(() => all.forEach((r, i) => !keep(r) && m.burst(0, RES_Y(i), SLAB.h, 'rose', 6)), at);
      t.add(clearTags, at);
      m.lower(t, at, ...RS.slice(0, all.length));
      at += 0.8;
      t.add(() => res.tags.push(m.tag(0, RES_Y(0) - 34, 6, 'RESULT · O.ID')), at);
      rows.forEach((r, j) => {
        RS[j].glass = 0.25;
        t.add(() => m.tone(RS[j], 'rose'), at);
        m.raise(t, at, RS[j]);
        t.add(() => res.tags.push(m.tag(0, RES_Y(j), SLAB.h + 2, `${ORD[r.oi].id} · CUSTOMER ${ORD[r.oi].cid} MISSING`, 'rose')), at + 0.3);
      });
      at += 0.5;
    }
    const nulls = rows.filter((r) => r.ci < 0 || r.oi < 0).length;
    t.add(() => {
      res.n = keep ? rows.length : all.length;
      k.readout(...ro(rows, nulls));
    }, at + 0.2);
    return at + 0.4;
  }
  const plain = (type: Join, sub = '') => (rows: Row[], nulls: number): [string, string, string, Color] => [
    JOIN_SQL[type],
    `${rows.length} ROWS`,
    `${nulls} WITH NULLS${sub ? ` · ${sub}` : ''}`,
    nulls ? 'amber' : 'cyan',
  ];

  /* ---------- what each chapter starts from ---------- */
  function scene(t: gsap.core.Timeline, d: Data, sql: string[]) {
    const { cs, os } = shown(d);
    const want = [...cs.map((i) => CS[i]), ...os.map((i) => OS[i])];
    t.add(() => {
      [...ALL_IN, ...RS].forEach(baseTone);
      clearTags();
      res.n = 0;
      setSql(sql);
    }, 0);
    m.beamOn(t, 0, false, ...ALL_BEAMS.filter((b) => b.on > 0.01));
    show(t, false, ...RS, ...ALL_IN.filter((o) => !want.includes(o)));
    show(t, true, plinth, ...want);
    if (qCard.alpha < 0.99) m.fade(t, 0.6, true, qCard);
    t.add(() => labelRacks(d), 1.2);
  }

  /* ---------- your turn ---------- */
  const you: Data & { type: Join } = { type: 'left', ...BASE };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Two tables',
      title: 'Two tables and the key that links them',
      body: '<p><b>customers</b> has Asha, Ravi and Meera. Each <b>order</b> stores a <code>customer_id</code> that points at a customer’s <code>id</code>. That pair is the join key.</p><p>Asha has two orders, Ravi one, Meera none. Order <b>104</b> is a guest checkout: its <code>customer_id</code> is <b>NULL</b>, and NULL never equals anything.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        scene(t, BASE, joinSql('inner'));
        PAIRS.filter((p) => p.ci < 3 && p.oi < 4).forEach((p, i) => m.beamOn(t, 2.4 + i * 0.3, true, BEAM.get(`${p.ci}-${p.oi}`)!));
        t.add(() => k.readout('THE TABLES', '3 CUSTOMERS · 4 ORDERS', 'MATCHED ON O.CUSTOMER_ID = C.ID', 'blue'), 3.4);
        noteAt(k, m, t, 3.6, [CX, IN_Y(2), SLAB.h], [-40, 120], ['Meera has no orders:', 'no beam leaves her row'], 'amber');
        noteAt(k, m, t, 4.2, [OX, IN_Y(3), SLAB.h], [-90, 130], ['104 → NULL: a guest order', 'NULL matches nobody'], 'amber');
      },
      ambient: () =>
        clock.loop(() => {
          const p = PAIRS[Math.floor(Math.random() * 3)];
          m.send([[...end(CS[p.ci], 1), 0], [...end(OS[p.oi], -1), 1]] as Way[], 'cyan', { speed: 700 });
        }, 0.9),
    },
    {
      mark: 'Inner',
      title: 'INNER JOIN keeps only the matches',
      body: '<p><code>INNER JOIN</code> (or just <code>JOIN</code>) keeps a row for every pair whose keys match. Rows with no partner are dropped.</p><p>Asha matches two orders, so she appears <b>twice</b>. A join is not a set: one-to-many relationships repeat the “one” side. <b>3 rows</b>.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, BASE, joinSql('inner'));
        play(t, 1.8, 'inner', BASE, plain('inner', 'MEERA AND 104 DROPPED'));
        noteAt(k, m, t, 3.6, [-RW / 2, RES_Y(1), SLAB.h], [-150, 40], ['Asha twice: two orders', 'SUM over her columns double-counts'], 'cyan');
      },
    },
    {
      mark: 'Left',
      title: 'LEFT JOIN keeps every left row',
      body: '<p><code>LEFT JOIN</code> keeps every row of the <b>left</b> table, the one written first. Where nothing matches, the order columns are <b>NULL</b>.</p><p>Meera comes back as <code>MEERA · NULL</code>: <b>4 rows</b>. Count with <code>COUNT(o.id)</code>, not <code>COUNT(*)</code>, or her NULL row counts as an order.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, BASE, joinSql('left'));
        play(t, 1.8, 'left', BASE, plain('left', 'MEERA KEPT'));
        noteAt(k, m, t, 3.9, [-RW / 2, RES_Y(3), SLAB.h], [-150, 50], ['no match: kept,', 'order side filled with NULL'], 'amber');
      },
    },
    {
      mark: 'Right · Full',
      title: 'RIGHT and FULL OUTER JOIN',
      body: '<p><code>RIGHT JOIN</code> keeps every <b>order</b>: the guest order comes back as <code>NULL · 104</code>, 4 rows. It is a LEFT JOIN with the tables swapped, so most teams write LEFT.</p><p><code>FULL OUTER JOIN</code> keeps unmatched rows from <b>both</b> sides: <b>5 rows</b>. MySQL has none; it needs LEFT <code>UNION</code> RIGHT.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, BASE, joinSql('right'));
        const e = play(t, 1.8, 'right', BASE, plain('right', 'GUEST ORDER 104 KEPT'));
        clearRes(t, e + 1.4, 4);
        t.add(() => setSql(joinSql('full')), e + 1.6);
        play(t, e + 2.2, 'full', BASE, plain('full', 'BOTH SIDES KEPT'));
        noteAt(k, m, t, e + 5, [-RW / 2, RES_Y(4), SLAB.h], [-150, 40], ['FULL = matches', '+ Meera + guest order 104'], 'amber');
      },
    },
    {
      mark: 'Validate',
      title: 'Joins as checks: orphans and duplicates',
      body: '<p>An <b>orphan</b> is a child whose parent is gone: order 105 points at customer 9, who doesn’t exist. <code>LEFT JOIN</code> the parent and keep rows where its <code>id IS NULL</code>. Guest orders are legal, so skip NULL keys.</p><p>A <b>duplicate key</b> on the “one” side doubles every match: the same INNER JOIN goes from 3 rows to <b>5</b>. Count before and after the join.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, BASE, ORPHAN_SQL);
        const O: Data = { dup: false, orphan: true };
        m.raise(t, 1.6, OS[4]);
        t.add(() => labelRow(OS[4], true), 2);
        const e = play(t, 2.4, 'right', O, () => ['ORPHAN CHECK', '1 ROW', 'ORDER 105 → CUSTOMER 9, WHO DOESN’T EXIST', 'rose'], (r) => r.ci < 0 && ORD[r.oi].cid !== null);
        // part two: a duplicate customer row, and the same inner join again
        const D: Data = { dup: true, orphan: true };
        clearRes(t, e + 1.6, 1);
        t.add(() => (setSql(joinSql('inner')), k.readout('COUNT BEFORE', '3 ROWS', 'INNER JOIN, EACH CUSTOMER ID ONCE', 'cyan')), e + 1.8);
        m.raise(t, e + 2, CS[3]);
        t.add(() => labelRow(CS[3], true), e + 2.3);
        const e2 = play(t, e + 2.8, 'inner', D, (rows) => ['INNER JOIN', `${rows.length} ROWS`, 'WAS 3 · DUPLICATE ID 1 DOUBLED ASHA’S ORDERS', 'amber']);
        noteAt(k, m, t, e2 + 0.2, [CX, IN_Y(3), SLAB.h], [60, 170], ['find it first:', 'GROUP BY id HAVING COUNT(*) > 1'], 'amber');
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: run the join',
      body: '<p>Pick a join type, add an orphan order or a duplicate customer if you like, then <b>run the query</b>. The readout shows the row count and how many rows have NULLs.</p><p>Predict the count first. If the join returns more rows than you expected, look for a duplicate key.</p>',
      enter: () => Object.assign(you, { type: 'left', ...BASE }),
      try: () =>
        seg('type', 'Join type', [['inner', 'Inner'], ['left', 'Left'], ['right', 'Right'], ['full', 'Full']], you.type) +
        toggle('orphan', 'Add orphan order 105 → 9', you.orphan) +
        toggle('dup', 'Add duplicate customer 1 ASHA', you.dup) +
        button('run', 'Run the query', 'primary'),
      onTry() {
        k.ui.seg('type', (v) => {
          k.finishBuild();
          you.type = v as Join;
          setSql(joinSql(you.type));
        });
        const extra = (id: string, key: keyof Data, o: Prism) =>
          k.ui.toggle(id, (on) => {
            k.finishBuild();
            you[key] = on;
            m.toggle(on, o);
            labelRow(o, on);
          });
        extra('orphan', 'orphan', OS[4]);
        extra('dup', 'dup', CS[3]);
        k.ui.click('run', () => {
          k.finishBuild();
          k.readout();
          const d: Data = { dup: you.dup, orphan: you.orphan };
          k.rerun('join', (t) => {
            clearRes(t, 0, RS.length);
            play(t, 0.7, you.type, d, plain(you.type));
          });
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, you, joinSql(you.type));
        t.add(() => k.readout('YOUR QUERY', JOIN_SQL[you.type], 'PRESS RUN THE QUERY', 'blue'), 1.6);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      rowTag.clear();
      res.tags = [];
      res.n = 0;
      RS.forEach((o) => (o.glass = 1));
      [...ALL_IN, ...RS].forEach(baseTone);
      setSql(joinSql('inner'));
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of a SQL join: customers and orders as racks of row slabs, beams between matching keys and a result rack that fills row by row, with NULL rows hollow, then joins used to find an orphan order and a duplicate key.',
  titleBlock: { title: 'MATCHING ROWS', drawing: 'QA-PG-06 · SQL JOINS', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
