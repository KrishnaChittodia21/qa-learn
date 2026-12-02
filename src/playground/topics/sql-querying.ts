// SQL querying playground, "Asking the table" as a model. The lesson's orders table stands on the plinth as a stack of
// row slabs (one per order, id order, back to front), each row's values on a tag. A query runs as stages on the slabs:
// WHERE sinks the rows whose condition is not TRUE (rose), ORDER BY slides the survivors into their new order, LIMIT
// greys out and drops everything past the first N, and an aggregate collapses what is left into one result block in
// front. The SQL floats on a card at the right. Every result is computed from the rows below, not typed in.
import { button, seg, slider } from '../engine/controls';
import type { Pose, Tag } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: -0.18, el: 0.8, zoom: 0.95, fx: 0, fy: 10 };

// the lesson's running dataset: the orders table (money in paise, 50000 = Rs 500.00)
type Ord = { id: number; cid: number | null; status: 'paid' | 'cancelled'; total: number; coupon: string | null; at: string };
const ORD: Ord[] = [
  { id: 101, cid: 1, status: 'paid', total: 50000, coupon: null, at: '2026-03-01 10:15' },
  { id: 102, cid: 1, status: 'cancelled', total: 20000, coupon: 'SAVE10', at: '2026-03-02 18:40' },
  { id: 103, cid: 2, status: 'paid', total: 75000, coupon: 'SAVE10', at: '2026-03-05 09:05' },
  { id: 104, cid: null, status: 'paid', total: 30000, coupon: null, at: '2026-03-06 21:30' },
];

// WHERE keeps a row only when its condition is TRUE; anything compared with NULL is UNKNOWN, so it is dropped too
type Where = 'all' | 'paid' | 'prec' | 'brack' | 'eqnull' | 'isnull' | 'nesave';
const WHERE: Record<Where, { sql: string[]; ok: (r: Ord) => boolean }> = {
  all: { sql: [], ok: () => true },
  paid: { sql: ["WHERE status = 'paid'"], ok: (r) => r.status === 'paid' },
  prec: { sql: ["WHERE status = 'paid' OR status = 'cancelled'", '  AND total_paise > 40000'], ok: (r) => r.status === 'paid' || (r.status === 'cancelled' && r.total > 40000) },
  brack: { sql: ["WHERE (status = 'paid' OR status = 'cancelled')", '  AND total_paise > 40000'], ok: (r) => r.total > 40000 },
  eqnull: { sql: ['WHERE coupon_code = NULL'], ok: () => false },
  isnull: { sql: ['WHERE coupon_code IS NULL'], ok: (r) => r.coupon === null },
  nesave: { sql: ["WHERE coupon_code <> 'SAVE10'"], ok: (r) => r.coupon !== null && r.coupon !== 'SAVE10' },
};
type Order = 'id' | 'total' | 'latest';
const ORDER: Record<Order, { sql: string; cmp: (a: Ord, b: Ord) => number }> = {
  id: { sql: 'ORDER BY id', cmp: (a, b) => a.id - b.id },
  total: { sql: 'ORDER BY total_paise DESC', cmp: (a, b) => b.total - a.total },
  latest: { sql: 'ORDER BY created_at DESC, id DESC', cmp: (a, b) => b.at.localeCompare(a.at) || b.id - a.id },
};
type Agg = 'none' | 'count' | 'countc' | 'sum';
const AGG: Record<Agg, string> = { none: 'id, status, total_paise', count: 'COUNT(*)', countc: 'COUNT(coupon_code)', sum: 'SUM(total_paise)' };
type Q = { where: Where; order: Order; limit: number; agg: Agg };
const Q0: Q = { where: 'all', order: 'id', limit: 4, agg: 'none' };

/** what the query returns: the WHERE survivors, then (no aggregate) sorted and cut, or (aggregate) one value */
function query(q: Q) {
  const kept = ORD.filter(WHERE[q.where].ok);
  const sorted = [...kept].sort(ORDER[q.order].cmp);
  const rows = q.agg === 'none' ? sorted.slice(0, q.limit) : kept;
  // COUNT never returns NULL; SUM over zero rows does
  const value = q.agg === 'count' ? kept.length : q.agg === 'countc' ? kept.filter((r) => r.coupon !== null).length : q.agg === 'sum' && kept.length ? kept.reduce((s, r) => s + r.total, 0) : null;
  return { kept, sorted, rows, value };
}
const ids = (q: Partial<Q>) => query({ ...Q0, ...q }).rows.map((r) => r.id).join();
const val = (q: Partial<Q>) => query({ ...Q0, ...q }).value;
console.assert(ids({ where: 'paid' }) === '101,103,104', 'WHERE paid: 101, 103, 104');
console.assert(ids({ where: 'prec' }) === '101,103,104' && ids({ where: 'brack' }) === '101,103', 'precedence: 3 rows, bracketed 2');
console.assert(ids({ order: 'total', limit: 2 }) === '103,101', 'top two by total: 103, 101');
console.assert(ids({ order: 'latest', limit: 3 }) === '104,103,102', 'latest three: 104, 103, 102');
console.assert(ids({ where: 'eqnull' }) === '' && ids({ where: 'nesave' }) === '' && ids({ where: 'isnull' }) === '101,104', 'NULL: = NULL and <> both 0 rows, IS NULL 101, 104');
console.assert(val({ agg: 'count' }) === 4 && val({ agg: 'countc' }) === 2 && val({ agg: 'sum' }) === 175000, 'COUNT(*) 4, COUNT(coupon_code) 2, SUM 175000');

const sqlOf = (q: Q) => [`SELECT ${AGG[q.agg]}`, 'FROM orders', ...WHERE[q.where].sql, ...(q.agg === 'none' ? [ORDER[q.order].sql, `LIMIT ${q.limit}`] : [])];
const rupees = (p: number) => `Rs ${(p / 100).toFixed(2)}`;
const rowText = (r: Ord) => `${r.id} · ${r.cid ?? 'NULL'} · ${r.status} · ${r.total} · ${r.coupon ?? 'NULL'} · ${r.at.slice(5, 10)}`;

// the bench, in world units: the table stacked back to front, the result block in front, the query card at the right
const RX = -90;
const Y = (i: number) => -150 + i * 62;
const SLAB = { w: 360, d: 36, h: 14 };
const RES_Y = 140;

function setup(k: Kit) {
  const m = k.iso(HOME);

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: 0, y: 0, w: 1000, d: 520, label: 'ASKING THE TABLE · ONE QUERY, STAGE BY STAGE' });
  const ROWS = ORD.map((_, i) =>
    m.box({ x: RX, y: Y(i), w: SLAB.w, d: SLAB.d, h: SLAB.h, ...(i === 0 ? { spec: 'ORDERS: one slab per row. id is the primary key: unique, never NULL, so it names exactly one row.' } : {}) }),
  );
  const RES = m.box({ x: RX, y: RES_Y, w: 220, d: 60, h: 34, tone: 'cyan', spec: 'RESULT: an aggregate collapses every row WHERE kept into one value.' });

  const qCard = card(k, m, { x: 350, y: 70, z: 80, w: 420, h: 170, face: 'full', centred: true, spec: 'THE QUERY: the SQL running on the table.' });
  txt(k, qCard.g, 16, 22, 'THE QUERY', 'tpg-lbl-s');
  const qLines = [46, 68, 90, 112, 134, 156].map((y) => txt(k, qCard.g, 16, y, '', 'tpg-lbl'));
  readable(qCard, 12);
  const setSql = (lines: string[]) => qLines.forEach((e, i) => (e.textContent = lines[i] ?? ''));

  /* ---------- tags: the header, one per row (they follow the slab's place when written) and the result ---------- */
  const rowTag = new Map<number, Tag>();
  const extra: Tag[] = [];
  function labelRow(i: number, on: boolean) {
    const old = rowTag.get(i);
    if (old) m.untag(old);
    rowTag.delete(i);
    if (on) rowTag.set(i, m.tag(RX, ROWS[i].y, SLAB.h + 2, rowText(ORD[i])));
  }
  function clearTags() {
    ORD.forEach((_, i) => labelRow(i, false));
    extra.forEach((tg) => m.untag(tg));
    extra.length = 0;
  }
  const labelAll = () => {
    extra.push(m.tag(RX, Y(0) - 44, 6, 'ORDERS · ID · CUSTOMER · STATUS · TOTAL · COUPON · DATE'));
    ORD.forEach((_, i) => labelRow(i, true));
  };

  /** the table back as stored: every row standing in id order, no tones, the result block down */
  function restore(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      clearTags();
      ROWS.forEach((o) => m.tone(o, ''));
    }, at);
    ROWS.forEach((o, i) => t.to(o, { y: Y(i), duration: 0.4 }, at));
    m.raise(t, at, ...ROWS);
    m.lower(t, at, RES);
    t.add(labelAll, at + 0.9);
  }

  /**
   * One query on timeline `t` from `t0`, on a standing table: WHERE sinks the rows it rejects, then either ORDER BY
   * slides the survivors into place and LIMIT drops the rest, or an aggregate folds them into the result block.
   * Ends on the readout; returns when it is done.
   */
  function play(t: gsap.core.Timeline, t0: number, q: Q, key = 'THE RESULT') {
    const { kept, sorted, rows, value } = query(q);
    const slot = (r: Ord) => ORD.indexOf(r);
    let at = t0;
    t.add(() => setSql(sqlOf(q)), at);
    if (q.where !== 'all') {
      t.add(() => ORD.forEach((r, i) => m.tone(ROWS[i], kept.includes(r) ? 'cyan' : 'rose')), at);
      ORD.forEach((r, i) => {
        if (kept.includes(r)) return;
        t.add(() => {
          labelRow(i, false);
          m.burst(RX, ROWS[i].y, SLAB.h, 'rose', 6);
        }, at + 0.6);
        m.lower(t, at + 0.6, ROWS[i]);
      });
      at += 1.4;
    }
    if (q.agg !== 'none') {
      t.add(() => kept.forEach((r) => labelRow(slot(r), false)), at);
      m.lower(t, at, ...kept.map((r) => ROWS[slot(r)]));
      m.raise(t, at + 0.4, RES);
      const shown = value === null ? 'NULL' : String(value);
      t.add(() => extra.push(m.tag(RX, RES_Y, 36, `${AGG[q.agg]} = ${shown}`, value === null ? 'amber' : 'cyan')), at + 1);
      at += 1.2;
      const sub = q.agg === 'sum' ? (value === null ? 'NO ROWS · WRAP IN COALESCE(…, 0)' : `PAISE · ${rupees(value)}`) : `${kept.length} ROWS PASSED WHERE`;
      t.add(() => k.readout(key, `${AGG[q.agg].replace(/\(.*/, '')} = ${shown}`, sub, value === null ? 'amber' : 'cyan'), at);
      return at + 0.4;
    }
    // ORDER BY: tags off, slabs slide to their new places, tags back on
    t.add(() => kept.forEach((r) => labelRow(slot(r), false)), at);
    sorted.forEach((r, j) => t.to(ROWS[slot(r)], { y: Y(j), duration: 0.6, ease: 'power2.inOut' }, at + 0.1));
    t.add(() => kept.forEach((r) => labelRow(slot(r), true)), at + 0.8);
    at += 1.1;
    // LIMIT: everything past the first N goes grey and sinks
    const cut = sorted.slice(q.limit);
    if (cut.length) {
      t.add(() => cut.forEach((r) => m.tone(ROWS[slot(r)], 'grey')), at);
      t.add(() => cut.forEach((r) => labelRow(slot(r), false)), at + 0.5);
      m.lower(t, at + 0.5, ...cut.map((r) => ROWS[slot(r)]));
      at += 1.1;
    }
    const n = rows.length;
    t.add(() => k.readout(key, `${n} ROW${n === 1 ? '' : 'S'}`, n ? rows.map((r) => r.id).join(' · ') : 'NOTHING WAS TRUE', n ? 'cyan' : 'rose'), at);
    return at + 0.4;
  }

  /* ---------- what each chapter starts from ---------- */
  function scene(t: gsap.core.Timeline, q: Q = Q0) {
    t.add(() => setSql(sqlOf(q)), 0);
    if (qCard.alpha < 0.99) m.fade(t, 0.6, true, qCard);
    if (plinth.alpha < 0.99) m.raise(t, 0, plinth);
    restore(t, 0.2);
  }
  const ro = (key: string, value: string, sub: string, c: Color, when: number, t: gsap.core.Timeline) => t.add(() => k.readout(key, value, sub, c), when);

  /* ---------- your turn ---------- */
  const you: Q = { where: 'paid', order: 'total', limit: 2, agg: 'none' };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Table',
      title: 'A table: rows, columns and the primary key',
      body: '<p>The <b>orders</b> table has one <b>row</b> per order and one <b>column</b> per fact: customer, status, total (in paise), coupon, date.</p><p><code>id</code> is the <b>primary key</b>: unique and never NULL, so it names exactly one row. Order <b>104</b> is a guest checkout, so its <code>customer_id</code> is NULL.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        scene(t);
        ro('THE TABLE', '4 ROWS', '6 COLUMNS · PRIMARY KEY = ID', 'blue', 2, t);
        noteAt(k, m, t, 2.2, [RX - SLAB.w / 2, Y(0), SLAB.h], [-90, -70], ['id: the primary key', 'one value, one row'], 'blue');
        noteAt(k, m, t, 2.8, [RX + SLAB.w / 2, Y(3), SLAB.h], [40, 110], ['104: customer NULL', 'a guest, not a bug'], 'amber');
      },
    },
    {
      mark: 'WHERE',
      title: 'WHERE keeps only the rows that are TRUE',
      body: '<p><code>WHERE status = \'paid\'</code> tests every row; the cancelled order sinks: <b>3 rows</b>.</p><p>Then the trap: <code>AND</code> binds before <code>OR</code>, so <code>paid OR cancelled AND total &gt; 40000</code> still keeps all three paid orders. Brackets give what was meant: <b>101, 103</b>. <code>IN</code>, <code>BETWEEN</code> and <code>LIKE</code> filter the same way.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const e = play(t, 1.6, { ...Q0, where: 'paid' }, 'WHERE');
        restore(t, e + 1.2);
        const e2 = play(t, e + 2.4, { ...Q0, where: 'prec' }, 'NO BRACKETS');
        restore(t, e2 + 1.2);
        play(t, e2 + 2.4, { ...Q0, where: 'brack' }, 'WITH BRACKETS');
        noteAt(k, m, t, e2 + 0.2, [RX + SLAB.w / 2, Y(3), SLAB.h], [40, 100], ['AND ran first:', 'every paid order passed'], 'amber');
      },
    },
    {
      mark: 'Order · Limit',
      title: 'ORDER BY sorts, LIMIT keeps the first N',
      body: '<p><code>ORDER BY total_paise DESC</code> slides the rows into order, biggest first. <code>LIMIT 2</code> keeps the top two: <b>103, 101</b>.</p><p>Without <code>ORDER BY</code>, <code>LIMIT</code> returns whatever order the database likes, which can change between runs. A flaky check. Add a unique tie-breaker such as <code>id</code>.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const e = play(t, 1.6, { ...Q0, order: 'total', limit: 2 }, 'TOP TWO');
        noteAt(k, m, t, e, [RX - SLAB.w / 2, Y(1), SLAB.h], [40, 120], ['no ORDER BY = no promise', 'about which rows LIMIT keeps'], 'amber');
      },
    },
    {
      mark: 'NULL',
      title: 'NULL: = NULL matches nothing, IS NULL finds it',
      body: '<p>NULL means <b>unknown</b>. <code>coupon_code = NULL</code> is UNKNOWN for every row, and WHERE keeps only TRUE: <b>0 rows</b>, with no error. A check that always says 0 looks like a pass.</p><p><code>IS NULL</code> finds the two orders with no coupon: <b>101, 104</b>. Watch <code>&lt;&gt; \'SAVE10\'</code> too: it drops the NULL rows and also returns 0.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const e = play(t, 1.6, { ...Q0, where: 'eqnull' }, '= NULL');
        noteAt(k, m, t, e - 0.2, [RX, Y(3), 0], [150, 60], ['every row sank:', 'NULL = NULL is not TRUE'], 'rose');
        restore(t, e + 1.4);
        play(t, e + 2.6, { ...Q0, where: 'isnull' }, 'IS NULL');
      },
    },
    {
      mark: 'Aggregates',
      title: 'Aggregates fold the rows into one value',
      body: '<p><code>COUNT(*)</code> counts rows: <b>4</b>. <code>COUNT(coupon_code)</code> counts known values only, so the two NULL coupons are skipped: <b>2</b>. The gap between them is exactly the NULLs.</p><p><code>SUM(total_paise)</code> is <b>175000</b> (Rs 1750.00). Over zero rows SUM returns <b>NULL</b>, not 0, so wrap it in <code>COALESCE(…, 0)</code>.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const e = play(t, 1.6, { ...Q0, agg: 'count' }, 'COUNT(*)');
        restore(t, e + 1.2);
        const e2 = play(t, e + 2.4, { ...Q0, agg: 'countc' }, 'COUNT(COUPON_CODE)');
        noteAt(k, m, t, e2, [RX + 110, RES_Y, 34], [80, 30], ['4 rows, 2 coupons:', 'COUNT(col) skips NULL'], 'cyan');
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: write the query',
      body: '<p>Pick a <b>WHERE</b> filter, an <b>ORDER BY</b>, a <b>LIMIT</b> and, if you like, an aggregate, then <b>run the query</b>. The card shows your SQL; the readout shows what comes back.</p><p>Predict the result first. Try <code>&lt;&gt; \'SAVE10\'</code> with SUM: no rows, so SUM is NULL.</p>',
      enter: () => Object.assign(you, { where: 'paid', order: 'total', limit: 2, agg: 'none' }),
      try: () =>
        seg('where', 'WHERE', [['all', 'None'], ['paid', "= 'paid'"], ['isnull', 'IS NULL'], ['nesave', "<> 'SAVE10'"]], you.where) +
        seg('order', 'ORDER BY', [['id', 'id'], ['total', 'total ↓'], ['latest', 'newest']], you.order) +
        slider('limit', 'LIMIT', 1, 4, you.limit, '') +
        seg('agg', 'Aggregate', [['none', 'None'], ['count', 'COUNT(*)'], ['sum', 'SUM']], you.agg) +
        button('run', 'Run the query', 'primary'),
      onTry() {
        const pick = (id: 'where' | 'order' | 'agg') =>
          k.ui.seg(id, (v) => {
            k.finishBuild();
            Object.assign(you, { [id]: v });
            setSql(sqlOf(you));
          });
        pick('where');
        pick('order');
        pick('agg');
        k.ui.bind('limit', '', (v) => {
          k.finishBuild();
          you.limit = v;
          setSql(sqlOf(you));
        });
        k.ui.click('run', () => {
          k.finishBuild();
          k.readout();
          const q: Q = { ...you };
          k.rerun('query', (t) => {
            restore(t, 0);
            play(t, 1.2, q, 'YOUR QUERY');
          });
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, you);
        ro('YOUR QUERY', 'READY', 'PRESS RUN THE QUERY', 'blue', 1.6, t);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      rowTag.clear();
      extra.length = 0;
      ROWS.forEach((o, i) => {
        o.y = Y(i);
        m.tone(o, '');
      });
      setSql(sqlOf(Q0));
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of SQL querying: the orders table as a stack of row slabs, where WHERE sinks rows that are not true, ORDER BY slides the rest into order, LIMIT drops all but the first few, NULL comparisons match nothing and aggregates fold rows into one result block.',
  titleBlock: { title: 'ASKING THE TABLE', drawing: 'QA-PG-15 · SQL QUERIES', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
