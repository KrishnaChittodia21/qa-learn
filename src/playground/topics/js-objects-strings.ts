// Objects & strings playground, "Names point at boxes" as a model. Variables are small name-tags on the left of the
// plinth (NAMES); objects are boxes in the HEAP on the right, with their nested object one step further out. A dashed
// beam runs from each name to the box it points at, and from an object to its nested one. `copy = order` adds a second
// beam to the SAME box; `{ ...order }` builds a new outer box whose nested beam still lands on the shared inner box;
// structuredClone builds both. Strings sit in the heap too, but a method never changes one: it builds a NEW block.
// The code runs on a card top right. Every value shown is computed with real objects and strings below and asserted.
import { button, seg } from '../engine/controls';
import type { Pose, Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, paint, pin, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: -0.1, el: 0.76, zoom: 0.88, fx: -30, fy: -110 };

/* ---------- the lesson's code, run for real ---------- */
type Login = { username: string; expected: { title: string }; address?: { city: string } };
const loginData: Login = { username: 'standard_user', expected: { title: 'Products' } };
const key = 'username';
const missing = (loginData as Record<string, unknown>)['missing'];
let crash = '';
try {
  crash = (loginData.address as { city: string }).city;
} catch (e) {
  crash = (e as Error).name;
}
const safeCity = loginData.address?.city;
console.assert(loginData.expected.title === 'Products' && loginData[key] === 'standard_user', 'dot and bracket read the same keys');
console.assert(missing === undefined && crash === 'TypeError' && safeCity === undefined, 'missing key → undefined; .city on undefined throws; ?. gives undefined');

type How = 'ref' | 'spread' | 'clone';
type What = 'top' | 'nested';
type Order = { id: number; address: { city: string } };
const outerLbl = (o: Order) => `{ id: ${o.id} }`;
const innerLbl = (o: Order) => `{ city: '${o.address.city}' }`;
/** make order, copy it one way, then change the copy: snapshots of both after every change */
function copyCase(how: How, whats: What[]) {
  const order: Order = { id: 1, address: { city: 'Pune' } };
  const copy: Order = how === 'ref' ? order : how === 'spread' ? { ...order } : structuredClone(order);
  const steps = whats.map((w) => {
    if (w === 'top') copy.id = 2;
    else copy.address.city = 'Delhi';
    return { order: [outerLbl(order), innerLbl(order)], copy: [outerLbl(copy), innerLbl(copy)] };
  });
  const safe = order.id === 1 && order.address.city === 'Pune';
  return { order, steps, safe, sameOuter: copy === order, sameInner: copy.address === order.address };
}
const SAFE: Record<`${How}-${What}`, boolean> = { 'ref-top': false, 'ref-nested': false, 'spread-top': true, 'spread-nested': false, 'clone-top': true, 'clone-nested': true };
(['ref', 'spread', 'clone'] as How[]).forEach((h) => (['top', 'nested'] as What[]).forEach((w) => console.assert(copyCase(h, [w]).safe === SAFE[`${h}-${w}`], `${h} + ${w}: original safe must be ${SAFE[`${h}-${w}`]}`)));
console.assert(copyCase('spread', ['top']).sameInner && !copyCase('spread', ['top']).sameOuter && !copyCase('clone', ['top']).sameInner, 'spread shares the nested box, clone does not');
const viaJson = JSON.parse(JSON.stringify({ id: 1, address: { city: 'Pune' }, at: new Date(0) })) as Order & { at: unknown };
console.assert(viaJson.address.city === 'Pune' && typeof viaJson.at === 'string', 'the JSON round trip copies deep but turns Dates into strings');

const heading: string = '  Products ';
const upper = heading.toUpperCase();
const trimmed = heading.trim();
const clean = trimmed.toLowerCase();
console.assert(upper === '  PRODUCTS ' && heading === '  Products ', 'toUpperCase returns a new string; heading is unchanged');
console.assert(heading !== 'Products' && trimmed === 'Products' && clean === 'products' && clean.includes('prod'), 'trim().toLowerCase() normalises before the compare');
console.assert(`Expected: ${clean}` === 'Expected: products', 'template literal fills in the value');

/* ---------- the layout, in world units ---------- */
const NX = -400;
const OX = -60;
const IX = 230;
const ROW = [-95, 95];
/** the display font's space is thin: string values get en spaces so the padding shows */
const shown = (s: string) => `'${s.replace(/ /g, ' ')}'`;
const nb = (s: string) => s.replace(/ /g, ' ');
const CODE_N = 6;
const NOTE = { x: 240, y: 205 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: -70, y: 0, w: 900, d: 440, label: 'NAMES POINT AT BOXES · A VARIABLE HOLDS A REFERENCE' });
  const N = ROW.map((y, i) => m.box({ x: NX, y, w: 86, d: 44, h: 14, look: 'none', spec: i ? 'A NAME: a variable. For an object it holds only an arrow (a reference) to the box.' : 'A NAME: a variable, like order. It points at a box in the heap.' }));
  const O = ROW.map((y, i) => m.box({ x: OX, y, w: 120, d: 70, h: 34, look: 'none', spec: i ? 'A SECOND BOX: a real copy has its own outer box.' : 'AN OBJECT in the heap: key: value pairs. Every name pointing here sees the same box.' }));
  const I = ROW.map((y, i) => m.box({ x: IX, y, w: 110, d: 64, h: 26, look: 'none', spec: i ? 'A SECOND NESTED BOX: only a deep copy (structuredClone) makes one.' : 'A NESTED OBJECT: the outer box holds only an arrow to it, so a shallow copy shares it.' }));
  const [A, B] = O;
  const [NA, NB] = I;
  const top = (o: Prism): [number, number, number] => [o.x, o.y, o.z0 + o.H + 2];
  const to = { n1: A, b: NA };
  const bName = [m.beam(() => top(N[0]), () => top(A), 'cyan'), m.beam(() => top(N[1]), () => top(to.n1), 'cyan')];
  const bNest = [m.beam(() => top(A), () => top(NA), 'mag'), m.beam(() => top(B), () => top(to.b), 'mag')];
  const BEAMS = [...bName, ...bNest];

  // the two zones, written on the floor
  const zone = (x: number, w: number, s: string, sub: string) => {
    const pl = card(k, m, { x, y: -190, w, h: 380, kind: 'floor', edge: false });
    k.mk('rect', { class: 'tpg-ink', x: 0, y: 0, width: w, height: 380, rx: 8 }, pl.g).style.strokeDasharray = '6 5';
    txt(k, pl.g, 12, 346, s, 'tpg-lbl');
    txt(k, pl.g, 12, 364, sub, 'tpg-lbl-s');
    readable(pl, 13);
    return pl;
  };
  const zones = [zone(NX - 70, 140, 'NAMES', 'variables'), zone(OX - 100, 520, 'HEAP', 'objects and strings')];

  /* ---------- the code card ---------- */
  const codeC = card(k, m, { x: 0, y: 0, z: 200, w: 470, h: 46 + CODE_N * 22, face: 'full', centred: true, spec: 'THE CODE: the line running now is marked. log = console.log.' });
  const codeHead = txt(k, codeC.g, 16, 24, '', 'tpg-lbl-s');
  const codeL = [...Array(CODE_N)].map((_, i) => txt(k, codeC.g, 14, 52 + i * 22, '', 'tpg-note'));
  readable(codeC, 12);
  let code: string[] = [];
  function hi(i: number) {
    codeL.forEach((e, j) => {
      e.textContent = code[j] === undefined ? '' : nb(`${j === i ? '▶' : ' '} ${code[j]}`);
      paint(e, j === i ? 'cyan' : '');
    });
  }
  function setCode(head: string, lines: string[]) {
    code = lines;
    codeHead.textContent = head;
    hi(-1);
  }

  /* ---------- helpers ---------- */
  function tag(text: string, at: [number, number, number], c: Color, life = 1.8) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  /** a part appears with its label (and sub-line) and colour */
  function put(t: gsap.core.Timeline, at: number, o: Prism, label: string, sub: string, c: Color | '') {
    t.add(() => {
      m.setLabel(o, label, sub);
      m.tone(o, c);
    }, at);
    m.raise(t, at, o);
  }
  /** a box's text changes (a write), flashing the colour of what it means */
  function write(t: gsap.core.Timeline, at: number, o: Prism, label: string, c: Color) {
    t.add(() => {
      m.setLabel(o, label);
      m.tone(o, c);
      m.burst(...top(o), c, 10);
    }, at);
  }
  const hop = (t: gsap.core.Timeline, at: number, a: Prism, b: Prism, c: Color) => t.add(() => m.send([[...top(a), 0], [...top(b), 1]], c, { speed: 420 }), at);

  /** what each chapter starts from: plinth and zones up, every box and beam down, the code card shown */
  function scene(t: gsap.core.Timeline, head: string, lines: string[]) {
    t.add(() => setCode(head, lines), 0);
    m.raise(t, 0.15, ...[plinth].filter((o) => o.alpha < 0.99));
    m.lower(t, 0, ...[...N, ...O, ...I].filter((o) => o.alpha > 0.01));
    m.beamOn(t, 0, false, ...BEAMS);
    m.fade(t, 0.4, true, ...[codeC, ...zones].filter((p) => p.alpha < 0.99));
  }

  /** order and its nested address, then a copy made one way, then the changes: ends on the readout */
  const EXPR: Record<How, string> = { ref: 'order', spread: '{ ...order }', clone: 'structuredClone(order)' };
  const CHANGE: Record<What, string> = { top: 'copy.id = 2;', nested: "copy.address.city = 'Delhi';" };
  function copyRun(t: gsap.core.Timeline, t0: number, how: How, whats: What[], key2 = how.toUpperCase()) {
    const r = copyCase(how, whats);
    const lines = ["const order = { id: 1, address: { city: 'Pune' } };", `const copy = ${EXPR[how]};`, ...whats.map((w) => CHANGE[w]), 'log(order.id, order.address.city);', `// → ${r.order.id} ${r.order.address.city}`];
    t.add(() => setCode(`CODE · COPY WITH ${how === 'ref' ? '=' : EXPR[how].replace('(order)', '()').toUpperCase()}`, lines), t0);
    m.lower(t, t0, ...[...N, ...O, ...I].filter((o) => o.alpha > 0.01));
    m.beamOn(t, t0, false, ...BEAMS);
    let at = t0 + 0.5;
    t.add(() => hi(0), at);
    put(t, at, N[0], 'order', '', 'cyan');
    put(t, at + 0.2, A, '{ id: 1 }', 'address ↗', 'amber');
    put(t, at + 0.4, NA, "{ city: 'Pune' }", '', 'amber');
    m.beamOn(t, at + 0.9, true, bName[0], bNest[0]);
    at += 1.6;
    t.add(() => {
      hi(1);
      to.n1 = r.sameOuter ? A : B;
      to.b = r.sameInner ? NA : NB;
    }, at);
    put(t, at, N[1], 'copy', '', 'cyan');
    if (!r.sameOuter) {
      hop(t, at + 0.2, A, B, 'cyan');
      put(t, at + 0.5, B, '{ id: 1 }', 'address ↗', 'green');
      if (!r.sameInner) {
        hop(t, at + 0.7, NA, NB, 'cyan');
        put(t, at + 1.0, NB, "{ city: 'Pune' }", '', 'green');
      }
      m.beamOn(t, at + 1.3, true, bNest[1]);
    }
    m.beamOn(t, at + 0.6, true, bName[1]);
    const say = r.sameOuter ? 'SAME BOX · TWO NAMES' : r.sameInner ? 'NEW BOX · NESTED SHARED' : 'NEW BOXES · NOTHING SHARED';
    t.add(() => tag(say, [OX, ROW[r.sameOuter ? 0 : 1] + 40, 90], r.sameInner ? 'amber' : 'green', 2), at + 1.5);
    at += 2.6;
    whats.forEach((w, i) => {
      const s = r.steps[i];
      const outer = r.sameOuter ? A : B;
      const inner = r.sameInner ? NA : NB;
      const hit = w === 'top' ? outer : inner;
      const shared = hit === A || hit === NA;
      t.add(() => hi(2 + i), at);
      hop(t, at, N[1], outer, 'cyan');
      if (w === 'nested') hop(t, at + 0.5, outer, inner, 'mag');
      const wt = at + (w === 'nested' ? 1.1 : 0.6);
      if (w === 'top') write(t, wt, outer, s.copy[0], shared ? 'rose' : 'green');
      else write(t, wt, inner, s.copy[1], shared ? 'rose' : 'green');
      t.add(() => {
        m.setLabel(A, s.order[0]);
        m.setLabel(NA, s.order[1]);
        tag(shared ? 'order SEES IT TOO' : 'only copy changed', [hit.x, hit.y - 50, 80], shared ? 'rose' : 'green');
      }, wt);
      at = wt + 1.6;
    });
    t.add(() => {
      hi(2 + whats.length);
      k.readout(key2, r.safe ? 'ORIGINAL SAFE' : 'ORIGINAL CHANGED', `order.id = ${r.order.id} · order.address.city = '${r.order.address.city}'`, r.safe ? 'green' : 'rose');
    }, at);
    return at + 0.4;
  }

  /* ---------- your turn ---------- */
  const you = { how: 'spread' as How, what: 'nested' as What };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Keys',
      title: 'An object: a name points at a box of keys',
      body: "<p>An object is a box of <b>key: value</b> pairs. The variable <code>loginData</code> only holds an arrow to it.</p><p>Read a key with a dot, or with brackets when the key is in a variable: <code>loginData[key]</code>. A missing key gives <b>undefined</b>, not an error. But <code>.city</code> on undefined throws, so use <code>?.</code>.</p>",
      build(t) {
        m.fold(t, 0, HOME);
        scene(t, 'CODE · TEST DATA AS AN OBJECT', ["const loginData = { username: 'standard_user',", "  expected: { title: 'Products' } };", 'loginData.expected.title;  loginData[key];', 'loginData.missing;', 'loginData.address.city;', 'loginData.address?.city;']);
        t.add(() => hi(0), 1.0);
        put(t, 1.0, N[0], 'loginData', '', 'cyan');
        put(t, 1.2, A, '{ username }', 'expected ↗', 'amber');
        put(t, 1.4, NA, "{ title }", '', 'amber');
        m.beamOn(t, 1.9, true, bName[0], bNest[0]);
        t.add(() => hi(2), 2.6);
        hop(t, 2.6, N[0], A, 'cyan');
        hop(t, 3.1, A, NA, 'mag');
        t.add(() => tag(`.expected.title → '${loginData.expected.title}'`, [IX, ROW[0] - 45, 70], 'green'), 3.7);
        hop(t, 4.4, N[0], A, 'cyan');
        t.add(() => tag(`[key] → '${loginData[key]}'`, [OX, ROW[0] - 45, 80], 'green'), 4.9);
        t.add(() => hi(3), 5.8);
        hop(t, 5.8, N[0], A, 'cyan');
        t.add(() => tag(`.missing → ${String(missing)}`, [OX, ROW[0] - 45, 80], 'amber'), 6.3);
        t.add(() => hi(4), 7.2);
        hop(t, 7.2, N[0], A, 'rose');
        t.add(() => (m.burst(...top(A), 'rose', 14), tag(`.address.city → ${crash}`, [OX, ROW[0] - 45, 80], 'rose', 1.6)), 7.7);
        t.add(() => hi(5), 8.6);
        hop(t, 8.6, N[0], A, 'green');
        t.add(() => (tag(`.address?.city → ${String(safeCity)}`, [OX, ROW[0] - 45, 80], 'green', 2.4), k.readout('MISSING KEY', String(safeCity), '?. STOPS AT UNDEFINED INSTEAD OF THROWING', 'green')), 9.1);
        noteAt(k, m, t, 9.4, [NX, ROW[0], 20], NOTE, ['the name holds an', 'arrow, not the box'], 'cyan');
      },
    },
    {
      mark: 'Reference',
      title: 'copy = order copies the arrow, not the box',
      body: '<p><code>const copy = order</code> makes a second name pointing at the <b>same box</b>. Change it through <code>copy</code> and <code>order</code> changes too.</p><p>This is the classic flaky-test bug: one test edits shared test data and the next test gets the edited object.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, '', []);
        copyRun(t, 0.6, 'ref', ['top'], 'COPY = ORDER');
        noteAt(k, m, t, 6.4, [NX, ROW[1], 20], NOTE, ['two arrows,', 'one box'], 'rose');
      },
    },
    {
      mark: 'Spread',
      title: '{ ...order } is a shallow copy',
      body: "<p>Spread builds a <b>new outer box</b>, so <code>copy.id = 2</code> leaves <code>order</code> alone.</p><p>But <code>address</code> held an arrow, and spread copied the arrow. Both boxes point at the <b>same nested box</b>, so <code>copy.address.city = 'Delhi'</code> changes <code>order</code> too.</p>",
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, '', []);
        const e = copyRun(t, 0.6, 'spread', ['top', 'nested'], 'SPREAD COPY');
        noteAt(k, m, t, e - 0.2, [IX, ROW[0], 20], NOTE, ['one nested box,', 'two arrows in'], 'rose');
      },
    },
    {
      mark: 'Deep copy',
      title: 'structuredClone copies every level',
      body: '<p><code>structuredClone(order)</code> is a <b>deep copy</b>: a new outer box and a new nested box. Nothing is shared, so the copy can change freely.</p><p><code>JSON.parse(JSON.stringify(order))</code> also copies deep, but turns Dates into strings and drops functions.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, '', []);
        const e = copyRun(t, 0.6, 'clone', ['nested'], 'STRUCTUREDCLONE');
        t.add(() => tag(`JSON round trip · Dates become ${typeof viaJson.at}s`, [IX + 10, ROW[1] + 110, 6], 'amber', 3), e + 0.4);
      },
    },
    {
      mark: 'Strings',
      title: 'Strings never change: methods return new ones',
      body: "<p><code>heading.toUpperCase()</code> builds a <b>new string</b>. <code>heading</code> itself stays as it was, so keep the result in a variable.</p><p>Clean UI text before an exact compare: <code>heading.trim().toLowerCase()</code>. Then <code>includes</code>, <code>split</code>, <code>replace</code> and <code>slice</code> work on clean text, and a template literal <code>`Expected: ${clean}`</code> builds the message.</p>",
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 'CODE · STRINGS', ["const heading = '  Products ';", 'heading.toUpperCase();', 'log(heading);', 'const clean = heading.trim().toLowerCase();', "clean === 'products';", "clean.includes('prod');"]);
        t.add(() => (hi(0), (to.n1 = NB)), 1.0);
        put(t, 1.0, N[0], 'heading', '', 'cyan');
        put(t, 1.2, A, shown(heading), 'string', 'amber');
        m.beamOn(t, 1.7, true, bName[0]);
        t.add(() => hi(1), 2.4);
        hop(t, 2.4, A, B, 'cyan');
        put(t, 2.9, B, shown(upper), 'NEW string', 'green');
        t.add(() => hi(2), 4.0);
        hop(t, 4.0, N[0], A, 'cyan');
        t.add(() => tag(`heading → ${shown(heading)} unchanged`, [OX, ROW[0] - 50, 80], 'amber', 2), 4.5);
        t.add(() => hi(3), 5.6);
        hop(t, 5.6, A, NA, 'cyan');
        put(t, 6.0, NA, shown(trimmed), '.trim()', 'green');
        hop(t, 6.6, NA, NB, 'cyan');
        put(t, 7.0, NB, shown(clean), '.toLowerCase()', 'green');
        put(t, 7.3, N[1], 'clean', '', 'cyan');
        m.beamOn(t, 7.7, true, bName[1]);
        t.add(() => (hi(4), tag(`→ ${String(clean === 'products')}`, [IX, ROW[1] - 50, 70], 'green')), 8.4);
        t.add(() => (hi(5), k.readout('NORMALISED', shown(clean), `RAW ${shown(heading)} === 'Products' → ${String(heading === 'Products')}`, 'green')), 9.2);
        noteAt(k, m, t, 9.4, [OX, ROW[0], 20], NOTE, ['the original string', 'is never changed'], 'amber');
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: does the original survive?',
      body: '<p>Pick how <code>copy</code> is made and what you change on it. Predict: does <code>order</code> change? Then press <b>Run it</b>.</p><p>Only <code>structuredClone</code> keeps <code>order</code> safe for both changes.</p>',
      enter: () => Object.assign(you, { how: 'spread', what: 'nested' }),
      try: () => seg('how', 'How copy is made', [['ref', 'copy = order'], ['spread', '{ ...order }'], ['clone', 'structuredClone']], you.how) + seg('what', 'What you change', [['top', 'copy.id'], ['nested', 'copy.address.city']], you.what) + button('run', 'Run it', 'primary'),
      onTry() {
        k.ui.seg('how', (v) => {
          k.finishBuild();
          you.how = v as How;
        });
        k.ui.seg('what', (v) => {
          k.finishBuild();
          you.what = v as What;
        });
        k.ui.click('run', () => {
          k.finishBuild();
          k.readout();
          k.fadeNotes();
          k.rerun('run', (t) => copyRun(t, 0.1, you.how, [you.what]));
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 'CODE · YOUR TURN', ['pick how copy is made', 'and what you change, then run it']);
        t.add(() => k.readout('YOUR TURN', 'PREDICT IT', 'DOES ORDER CHANGE?', 'blue'), 1.2);
      },
    },
  ];

  return {
    chapters,
    // the code card stays put on the sheet, top right
    tick: () => pin(m, codeC, 950, 140),
    reset: () => {
      m.reset();
      setCode('', []);
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of JavaScript objects and strings: variables as name-tags with beams to object boxes in the heap, a reference copy sharing one box, a spread copy sharing its nested box, structuredClone copying every level, and string methods that return new strings.',
  titleBlock: { title: 'NAMES POINT AT BOXES', drawing: 'QA-PG-23 · OBJECTS & STRINGS', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
