// JavaScript values & types playground, "What a value is" as a model. Values are typed blocks: a number is a blue
// block, a string an amber cylinder, a boolean a green hexagon, null a flat grey slab, undefined an empty glass block
// and an object a magenta crate. typeof reads a block's type off its tag (null's says "object"). A comparison is a
// bench: the left and right values stand either side of a gate. === checks the types first and stops at "false" when
// they differ; == first converts one side (the converted block rises in front, a packet carries it there), then
// compares. A truthiness grate lets the falsy values drop through. Every result shown is computed with real JS and
// asserted.
import { button, seg } from '../engine/controls';
import { cyl, hex, rect } from '../engine/iso';
import type { Pose, Prism, Tone } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { noteAt } from '../kit/iso-found';

const HOME: Pose = { az: -0.18, el: 0.8, zoom: 0.92, fx: 0, fy: 10 };

/* ---------- the lesson's values, compared for real ---------- */
type V = string | number | boolean | null | undefined;
type Kind = 'number' | 'string' | 'boolean' | 'null' | 'undefined' | 'object';
const kind = (v: unknown): Kind => (v === null ? 'null' : typeof v === 'object' ? 'object' : (typeof v as Kind));
const show = (v: unknown) => (typeof v === 'string' ? `'${v}'` : Array.isArray(v) ? '[]' : typeof v === 'object' && v ? '{}' : String(v));
const nil = (v: V) => v === null || v === undefined;
type Key = 's5' | 'n5' | 'n0' | 'sE' | 's0' | 'n2' | 'nul' | 'und' | 'nan' | 'f';
const VAL: Record<Key, V> = { s5: '5', n5: 5, n0: 0, sE: '', s0: '0', n2: 2, nul: null, und: undefined, nan: NaN, f: false };
type Cmp = { eq: boolean; step: string; l: V; r: V };
function strict(a: V, b: V): Cmp {
  const step = kind(a) !== kind(b) ? `${kind(a).toUpperCase()} ≠ ${kind(b).toUpperCase()} · FALSE AT ONCE, NOTHING CONVERTED` : Number.isNaN(a) ? 'NaN EQUALS NOTHING, NOT EVEN ITSELF' : 'SAME TYPE · VALUES COMPARED';
  return { eq: a === b, step, l: a, r: b };
}
/** what == does: same type → ===; null and undefined only equal each other; otherwise strings and booleans become numbers */
function loose(a: V, b: V): Cmp {
  if (kind(a) === kind(b)) return strict(a, b);
  if (nil(a) && nil(b)) return { eq: true, step: 'SPECIAL RULE · NULL == UNDEFINED', l: a, r: b };
  if (nil(a) || nil(b)) return { eq: false, step: 'NULL AND UNDEFINED ONLY EQUAL EACH OTHER', l: a, r: b };
  const l = typeof a === 'number' ? a : Number(a);
  const r = typeof b === 'number' ? b : Number(b);
  const conv = [a, b].filter((v) => typeof v !== 'number').map((v) => `${show(v)} → ${show(Number(v))}`).join(' · ');
  return { eq: l === r, step: `${conv} · THEN ${show(l)} === ${show(r)}`, l, r };
}
// the model of == and === agrees with the real operators for every pair the panel can pick
const KEYS = Object.keys(VAL) as Key[];
KEYS.forEach((x) => KEYS.forEach((y) => {
  const [a, b] = [VAL[x], VAL[y]];
  console.assert(loose(a, b).eq === (a == b) && strict(a, b).eq === (a === b), `== / === model wrong for ${x}, ${y}`);
}));
console.assert(loose('5', 5).eq && !strict('5', 5).eq && loose(0, '').eq && loose(null, undefined).eq && !loose(NaN, NaN).eq, 'the lesson’s table');
// typeof on the shelf, and the truthiness row
const SHELF: unknown[] = [29.99, 'Swag Labs', true, null, undefined, {}];
const TYPEOF = SHELF.map((v) => typeof v);
console.assert(TYPEOF.join() === 'number,string,boolean,object,undefined,object', 'typeof null is "object"');
const ROW: unknown[] = [0, '', null, undefined, NaN, '0', 'false', []];
const TRUTHY = ROW.map((v) => Boolean(v));
console.assert(TRUTHY.filter((b) => !b).length === 5 && TRUTHY.slice(5).every(Boolean), "5 falsy; '0', 'false' and [] are truthy");
// + joins text when either side is a string; - always does numbers
const PLUS = '5' + 2;
const MINUS = +'5' - 2;
console.assert(PLUS === '52' && MINUS === 3, "'5' + 2 is '52', '5' - 2 is 3");
let attempts = 0;
attempts = attempts + 1;
console.assert(attempts === 1, 'let can take a new value');

/* ---------- the bench, in world units ---------- */
const SHELF_Y = -150;
const BY = -10;
const CY = 165;
/** notes go on empty plinth, clear of its front edge: behind the gate on the bench, mid-plinth elsewhere */
const NOTE_B = { x: 470, y: 225 };
const POS = { L: [-230, BY], R: [230, BY], CL: [-230, CY], CR: [230, CY] } as const;
type Pos = keyof typeof POS;
const GATE_H = 26;
const SHAPE: Record<Kind, { base: ReturnType<typeof rect>; h: number; tone: Tone; glass?: number }> = {
  number: { base: rect(56, 48), h: 44, tone: 'blue' },
  string: { base: cyl(28), h: 44, tone: 'amber' },
  boolean: { base: hex(30), h: 36, tone: 'green' },
  null: { base: rect(56, 48), h: 10, tone: 'grey' },
  undefined: { base: rect(56, 48), h: 44, tone: 'grey', glass: 0.2 },
  object: { base: rect(66, 54), h: 48, tone: 'mag' },
};
const SPEC: Record<Kind, string> = {
  number: 'NUMBER: whole numbers and decimals share one type (NaN too).',
  string: 'STRING: text in quotes. Page text is always a string.',
  boolean: 'BOOLEAN: true or false.',
  null: 'NULL: "empty on purpose". typeof null says "object", an old bug.',
  undefined: 'UNDEFINED: "never set". A variable with no value, a missing property.',
  object: 'OBJECT: {} and [] (and null, says typeof).',
};
const BENCH: Kind[] = ['number', 'string', 'boolean', 'null', 'undefined'];

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: 0, y: 0, w: 1000, d: 470, label: 'WHAT A VALUE IS · TYPES, EQUALITY, TRUTHINESS' });
  const blk = (kd: Kind, x: number, y: number, labelAt: Prism['labelAt'] = 'top') => {
    const s = SHAPE[kd];
    return m.prism({ x, y, base: s.base, h: s.h, tone: s.tone, glass: s.glass, look: 'none', labelAt, spec: SPEC[kd] });
  };
  const shelf = SHELF.map((v, i) => blk(kind(v), -325 + i * 130, SHELF_Y, 'front'));
  const row = ROW.map((v, i) => blk(kind(v), -385 + i * 110, SHELF_Y, 'front'));
  const grate = m.box({ x: 0, y: SHELF_Y, w: 920, d: 90, h: 6, ground: true, glass: 0.3, look: 'none', spec: 'THE IF GATE: if (value) turns any value into true or false. Falsy values drop through.' });
  const gate = m.box({ x: 0, y: BY, w: 110, d: 70, h: GATE_H, look: 'none', labelAt: 'front', spec: 'THE COMPARISON: === checks the type first; == converts, then compares.' });
  const slots = Object.fromEntries((Object.keys(POS) as Pos[]).map((p) => [p, Object.fromEntries(BENCH.map((kd) => [kd, blk(kd, POS[p][0], POS[p][1])]))])) as Record<Pos, Record<Kind, Prism>>;
  const inSlot = (p: Pos) => BENCH.map((kd) => slots[p][kd]);
  const benchAll = (['L', 'R', 'CL', 'CR'] as Pos[]).flatMap(inSlot);
  const ALL = [...shelf, ...row, grate, gate, ...benchAll];

  /* ---------- helpers ---------- */
  function tag(text: string, at: [number, number, number], c: Color, life = 2) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  const top = (o: Prism, dz = 30): [number, number, number] => [o.x, o.y, o.z0 + o.H + dz];
  /** a value stands in a bench slot: the block of its type rises, the others sink */
  function put(t: gsap.core.Timeline, at: number, p: Pos, v: V, sub: string = kind(v)) {
    const o = slots[p][kind(v)];
    t.add(() => {
      m.setLabel(o, show(v), sub);
      m.tone(o, SHAPE[kind(v)].tone);
    }, at);
    m.lower(t, at, ...inSlot(p).filter((x) => x !== o));
    m.raise(t, at, o);
    return o;
  }
  const gateSay = (t: gsap.core.Timeline, at: number, op: string, sub: string, c: Tone = '') => t.add(() => {
    m.setLabel(gate, op, sub);
    m.tone(gate, c);
  }, at);
  const hop = (t: gsap.core.Timeline, at: number, a: Prism, b: [number, number], c: Color) => t.add(() => m.send([m.roof(a), [b[0], b[1], 50, 1]], c, { speed: 300 }), at);

  /* ---------- what each chapter starts from ---------- */
  function scene(t: gsap.core.Timeline, ...on: Prism[]) {
    if (plinth.alpha < 0.99) m.raise(t, 0, plinth);
    m.lower(t, 0, ...ALL.filter((o) => !on.includes(o) && o.alpha > 0.01));
    m.raise(t, 0.2, ...on.filter((o) => o.alpha < 0.99));
  }
  const bench = (t: gsap.core.Timeline) => {
    scene(t, gate);
    gateSay(t, 0, '', '');
  };

  /** one comparison from t0 on a standing bench; ends on the readout and returns when it is done */
  function compare(t: gsap.core.Timeline, t0: number, a: V, b: V, op: '==' | '===', key: string) {
    const r = op === '==' ? loose(a, b) : strict(a, b);
    let at = t0;
    m.lower(t, at, ...inSlot('CL'), ...inSlot('CR'));
    const L = put(t, at, 'L', a);
    const R = put(t, at + 0.1, 'R', b);
    gateSay(t, at, op, '?');
    at += 1.3;
    if (op === '===') {
      const same = kind(a) === kind(b);
      t.add(() => tag(same ? `both ${kind(a)}` : `${kind(a)} ≠ ${kind(b)}`, top(gate, 70), same ? 'blue' : 'rose'), at);
      at += 1.2;
    } else {
      const cl = kind(r.l) !== kind(a);
      const cr = kind(r.r) !== kind(b);
      if (cl) hop(t, at, L, [...POS.CL], 'amber');
      if (cr) hop(t, at, R, [...POS.CR], 'amber');
      if (cl) put(t, at + 0.5, 'CL', r.l, `now ${kind(r.l)}`);
      if (cr) put(t, at + 0.5, 'CR', r.r, `now ${kind(r.r)}`);
      if (!cl && !cr) t.add(() => tag(nil(a) || nil(b) ? 'special rule' : 'same type', top(gate, 70), 'amber'), at);
      at += cl || cr ? 1.8 : 1.2;
    }
    const c: Color = r.eq ? 'green' : 'rose';
    gateSay(t, at, op, String(r.eq), c);
    t.add(() => {
      m.burst(0, BY, GATE_H + 10, c, 12);
      k.readout(key, String(r.eq), r.step, c);
    }, at);
    return at + 0.4;
  }
  const say = (a: V, op: string, b: V) => `${show(a)} ${op} ${show(b)}`;

  /** '5' + 2 and '5' - 2: + turns the number into text, - turns the text into a number */
  function arith(t: gsap.core.Timeline, t0: number, op: '+' | '-') {
    const res = op === '+' ? PLUS : MINUS;
    let at = t0;
    m.lower(t, at, ...inSlot('CL'), ...inSlot('CR'));
    const L = put(t, at, 'L', '5');
    const R = put(t, at + 0.1, 'R', 2);
    gateSay(t, at, op, '?');
    at += 1.3;
    if (op === '+') hop(t, at, R, [...POS.CR], 'amber');
    else hop(t, at, L, [...POS.CL], 'amber');
    put(t, at + 0.5, op === '+' ? 'CR' : 'CL', op === '+' ? '2' : 5, op === '+' ? 'now string' : 'now number');
    at += 1.8;
    const c: Color = op === '+' ? 'amber' : 'blue';
    gateSay(t, at, op, show(res), c);
    t.add(() => k.readout(say('5', op, 2), show(res), op === '+' ? "2 → '2' · A STRING ON EITHER SIDE JOINS TEXT" : "'5' → 5 · MINUS ONLY DOES NUMBERS", c), at);
    return at + 0.4;
  }

  /* ---------- your turn ---------- */
  const you: { a: Key; b: Key; op: '==' | '===' } = { a: 's5', b: 'n5', op: '==' };
  const L_OPTS: Key[] = ['s5', 'n5', 'n0', 'nul', 'nan'];
  const R_OPTS: Key[] = ['n5', 's5', 'sE', 'und', 'nan'];
  const opts = (ks: Key[]): [string, string][] => ks.map((x) => [x, show(VAL[x])]);

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Types',
      title: 'Every value has a type, and typeof reads it',
      body: '<p>Each block is one value, shaped by its <b>type</b>: number, string, boolean, null, undefined, object. <code>typeof</code> reads the type and gives it back as a string.</p><p>One famous surprise: <code>typeof null</code> is <b>"object"</b>, an old bug. Check null with <code>x === null</code>, arrays with <code>Array.isArray(x)</code>.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        t.add(() => shelf.forEach((o, i) => {
          m.setLabel(o, show(SHELF[i]));
          m.tone(o, SHAPE[kind(SHELF[i])].tone);
        }), 0);
        scene(t, ...shelf);
        shelf.forEach((o, i) => t.add(() => tag(`"${TYPEOF[i]}"`, top(o, 24), kind(SHELF[i]) === 'null' ? 'rose' : 'blue', 30), 2.4 + i * 0.35));
        t.add(() => k.readout('typeof null', `"${typeof null}"`, 'AN OLD BUG · CHECK NULL WITH x === null', 'rose'), 4.8);
        noteAt(k, m, t, 5.2, top(shelf[3], 30), { x: 560, y: 400 }, ['null is its own type,', 'typeof still says "object"'], 'rose');
      },
    },
    {
      mark: 'const · let',
      title: 'const keeps its value, let can change',
      body: '<p><code>let attempts = 0</code> can take a new value: <code>attempts = attempts + 1</code> works.</p><p><code>const baseUrl</code> cannot: giving it a new value throws a <b>TypeError</b>. Use <code>const</code> by default, <code>let</code> only when the value must change. Skip <code>var</code>: it leaks out of <code>{ }</code> blocks.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const U = put(t, 0.4, 'L', 'https://…', 'const baseUrl');
        const A = put(t, 0.5, 'R', 0, 'let attempts');
        t.add(() => tag('attempts = attempts + 1', top(A, 70), 'green'), 2.2);
        t.add(() => m.setLabel(A, String(attempts)), 2.8);
        t.add(() => m.burst(POS.R[0], BY, 50, 'green', 10), 2.8);
        t.add(() => tag("baseUrl = 'http://…'", top(U, 70), 'rose', 3), 4);
        t.add(() => {
          m.burst(POS.L[0], BY, 50, 'rose', 16);
          m.tone(U, 'rose');
        }, 4.6);
        t.add(() => k.readout('CONST', 'TypeError', 'ASSIGNMENT TO CONSTANT VARIABLE · LET ALLOWED IT', 'rose'), 4.8);
        noteAt(k, m, t, 5.4, top(U, 0), { x: 330, y: 420 }, ['const: one value for good', '(an object inside can still change)'], 'rose');
      },
    },
    {
      mark: '== vs ===',
      title: '=== checks the type first, == converts',
      body: "<p><code>'5' === 5</code>: a string and a number. <code>===</code> sees two types and says <b>false</b> at once. Nothing is converted.</p><p><code>'5' == 5</code>: <code>==</code> first turns the string into a number, then compares 5 with 5: <b>true</b>. Page text is a string, so in tests use <code>===</code> and convert yourself: <code>Number(text) === 5</code>.</p>",
      build(t) {
        m.pose(t, 0, HOME);
        bench(t);
        const e = compare(t, 0.8, '5', 5, '===', say('5', '===', 5));
        noteAt(k, m, t, e, [0, BY, GATE_H], NOTE_B, ['different types:', 'false, no conversion'], 'rose');
        t.add(() => k.fadeNotes(), e + 2.2);
        const e2 = compare(t, e + 2.4, '5', 5, '==', say('5', '==', 5));
        noteAt(k, m, t, e2, [...POS.CL, 50], NOTE_B, ["== made '5' a number first"], 'amber');
      },
    },
    {
      mark: 'Rules',
      title: 'Three == results to know by heart',
      body: "<p><code>0 == ''</code> is <b>true</b>: the empty string becomes 0.</p><p><code>null == undefined</code> is <b>true</b> by a special rule, and they equal nothing else. <code>NaN == NaN</code> is <b>false</b>: NaN equals nothing, not even itself. Use <code>Number.isNaN(x)</code>.</p>",
      build(t) {
        m.pose(t, 0, HOME);
        bench(t);
        const e1 = compare(t, 0.8, 0, '', '==', say(0, '==', ''));
        const e2 = compare(t, e1 + 2, null, undefined, '==', say(null, '==', undefined));
        compare(t, e2 + 2, NaN, NaN, '==', say(NaN, '==', NaN));
      },
    },
    {
      mark: 'Truthy',
      title: 'Falsy values drop through an if',
      body: "<p><code>if (value)</code> turns any value into true or false. The <b>falsy</b> ones drop through: <code>false</code>, <code>0</code>, <code>''</code>, <code>null</code>, <code>undefined</code>, <code>NaN</code> (and -0, 0n).</p><p>Everything else is truthy, even <code>'0'</code>, <code>'false'</code> and <code>[]</code>. So <code>if (count)</code> fails a valid count of 0: write <code>count === 0</code>.</p>",
      build(t) {
        m.pose(t, 0, HOME);
        t.add(() => row.forEach((o, i) => {
          m.setLabel(o, show(ROW[i]));
          m.tone(o, SHAPE[kind(ROW[i])].tone);
        }), 0);
        scene(t, grate, ...row);
        row.forEach((o, i) => {
          const at = 2.2 + i * 0.45;
          if (TRUTHY[i]) {
            t.add(() => {
              m.tone(o, 'green');
              tag('truthy', top(o, 20), 'green', 30);
            }, at);
          } else {
            t.add(() => {
              m.tone(o, 'rose');
              tag(`${show(ROW[i])} ↓`, [o.x, o.y, i % 2 ? 40 : 14], 'rose', 30);
            }, at);
            m.lower(t, at + 0.2, o);
          }
        });
        const nF = TRUTHY.filter((b) => !b).length;
        t.add(() => k.readout('FALSY', `${nF} OF ${ROW.length}`, "'0', 'false' AND [] ARE TRUTHY", 'rose'), 6.2);
        noteAt(k, m, t, 6.6, [row[0].x, SHELF_Y, 0], { x: 420, y: 390 }, ['if (count) skips count = 0:', 'check count === 0'], 'rose');
      },
    },
    {
      mark: '+ joins',
      title: "'5' + 2 is '52', but '5' - 2 is 3",
      body: "<p>If either side of <code>+</code> is a string, <code>+</code> <b>joins text</b>: the 2 becomes '2' and you get <b>'52'</b>. Prices read from a page are strings, so <code>'29.99' + '29.99'</code> is '29.9929.99'.</p><p><code>-</code>, <code>*</code> and <code>/</code> only do numbers, so the '5' becomes 5. Convert first with <code>Number()</code>; build text with a template literal: <code>`${n} items`</code>.</p>",
      build(t) {
        m.pose(t, 0, HOME);
        bench(t);
        const e = arith(t, 0.8, '+');
        t.add(() => k.fadeNotes(), e + 2);
        arith(t, e + 2.2, '-');
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: predict, then compare',
      body: '<p>Pick a <b>left</b> value, a <b>right</b> value and the operator, then press <b>Compare</b>. Say true or false first.</p><p>The readout\'s small line shows what <code>==</code> converted, or why <code>===</code> stopped.</p>',
      enter: () => Object.assign(you, { a: 's5', b: 'n5', op: '==' }),
      try: () =>
        seg('a', 'Left value', opts(L_OPTS), you.a) +
        seg('op', 'Operator', [['==', '=='], ['===', '===']], you.op) +
        seg('b', 'Right value', opts(R_OPTS), you.b) +
        button('run', 'Compare', 'primary'),
      onTry() {
        k.ui.seg('a', (v) => {
          k.finishBuild();
          you.a = v as Key;
        });
        k.ui.seg('b', (v) => {
          k.finishBuild();
          you.b = v as Key;
        });
        k.ui.seg('op', (v) => {
          k.finishBuild();
          you.op = v === '===' ? '===' : '==';
        });
        k.ui.click('run', () => {
          k.finishBuild();
          k.readout();
          k.fadeNotes();
          const { a, b, op } = you;
          k.rerun('cmp', (t) => compare(t, 0.2, VAL[a], VAL[b], op, say(VAL[a], op, VAL[b])));
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        bench(t);
        gateSay(t, 0.4, '?', 'pick, then compare');
        t.add(() => k.readout('YOUR TURN', 'PREDICT IT', 'THEN PRESS COMPARE', 'blue'), 1.2);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      m.setLabel(gate, '', '');
      m.tone(gate, '');
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of JavaScript values and types: typed value blocks whose typeof is read off a tag, const refusing a new value where let accepts one, a comparison bench where === stops at a type mismatch and == converts one side first, a truthiness grate the falsy values drop through, and + joining text where - does numbers.',
  titleBlock: { title: 'WHAT A VALUE IS', drawing: 'QA-PG-22 · VALUES & TYPES', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
