// Functions & scope playground, "Where a name lives" as a model. Scopes are stepped glass terraces on the floor: the
// GLOBAL slab, a FUNCTION terrace on it, a BLOCK terrace on that. Variables are small blocks standing on the terrace
// where they were declared. A lookup starts on the inner terrace and travels outward until it finds the name, or
// throws a ReferenceError at the edge. A call pushes a frame onto the CALL STACK tower on the right; when it returns,
// its frame and its terrace go, unless a closure still holds them (the terrace stays, glowing). The code runs on a
// card top right. Every output shown is computed by the real functions below and asserted.
import { button, seg, slider } from '../engine/controls';
import type { Pose, Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, paint, pin, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: -0.3, el: 0.72, zoom: 0.86, fx: -30, fy: 10 };

/* ---------- the lesson's code, run for real ---------- */
const greet = (name: string) => 'Hello, ' + name;
console.assert(greet('tester') === 'Hello, tester', 'greet must return Hello, tester');
const env = 'qa';
function buildUrl(path: string) {
  const host = `https://${env}.example.com`;
  if (path.startsWith('/')) {
    const full = host + path;
    return full;
  }
  return host + '/' + path;
}
console.assert(buildUrl('/login') === 'https://qa.example.com/login', 'buildUrl must see the global env');
/** the names declared on each terrace of buildUrl; a lookup walks inside → outside */
type Tier = 'B' | 'F' | 'G';
const DECL: Record<Tier, string[]> = { B: ['full'], F: ['path', 'host'], G: ['env', 'buildUrl'] };
const CHAIN: Tier[] = ['B', 'F', 'G'];
const lookup = (name: string, from: Tier) => CHAIN.slice(CHAIN.indexOf(from)).find((s) => DECL[s].includes(name)) ?? null;
console.assert(lookup('env', 'B') === 'G' && lookup('host', 'B') === 'F' && lookup('full', 'G') === null, 'lookup goes inside → outside only');
function makeCounter() {
  let count = 0;
  return () => ++count;
}
const counted = (n: number) => {
  const next = makeCounter();
  return [...Array(n)].map(() => next());
};
console.assert(counted(3).join(' ') === '1 2 3', 'the counter keeps its count between calls');
type Kw = 'var' | 'let';
function loopOut(kw: Kw, n: number) {
  const fs: (() => number)[] = [];
  if (kw === 'var') {
    for (var i = 0; i < n; i++) fs.push(() => i);
  } else {
    for (let j = 0; j < n; j++) fs.push(() => j);
  }
  return fs.map((f) => f());
}
console.assert(loopOut('var', 3).join(' ') === '3 3 3' && loopOut('let', 3).join(' ') === '0 1 2', 'var shares one i, let gets one per round');
function retry(fn: (n: number) => string, attempts: number, log: string[]) {
  for (let n = 1; n <= attempts; n++) {
    try {
      return fn(n);
    } catch (e) {
      log.push(`attempt ${n} failed: ${(e as Error).message}`);
    }
  }
  throw new Error(`gave up after ${attempts} attempts`);
}
const RETRY_LOG: string[] = [];
const RETRY_VAL = retry((n) => {
  if (n < 3) throw new Error('not ready');
  return 'ready';
}, 5, RETRY_LOG);
console.assert(RETRY_VAL === 'ready' && RETRY_LOG.length === 2, 'retry must fail twice, then return ready');

/* ---------- the terraces, in world units ---------- */
const G = { x: -150, y: 0, w: 600, d: 380 };
const F = { x: -110, y: 10, w: 400, d: 260 };
const B = { x: -60, y: 20, w: 240, d: 140 };
const TOP: Record<Tier, number> = { G: 10, F: 20, B: 30 };
const STK = { x: 330, y: 90, h: 12 };
const lvl = (n: number) => STK.h + n * 24;
const col = (r: number) => B.x - 92 + r * 46;
const CODE_N = 7;
/** notes sit left of the plinth's front corner, clear of its caption */
const NOTE = { x: 230, y: 560 };
const nb = (s: string) => s.replace(/ /g, '\u00a0');
/** the display font's space is thin: outputs in the readout get en spaces */
const spaced = (a: number[]) => a.join('\u2002');
type V = { n: string; v: string; at: Tier; x: number; y: number; c?: Color };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: -40, y: 0, w: 920, d: 470, label: 'SCOPES · WHERE A NAME LIVES' });
  const gT = m.box({ x: G.x, y: G.y, w: G.w, d: G.d, h: 10, ground: true, depthBias: -3000, glass: 0.3, label: 'GLOBAL SCOPE', labelAt: 'front', labelDx: -150, spec: 'GLOBAL SCOPE: names declared at the top of the file. Every function can see them.' });
  const fT = m.box({ x: F.x, y: F.y, z0: 10, w: F.w, d: F.d, h: 10, ground: true, depthBias: -2000, glass: 0.35, tone: 'blue', label: 'FUNCTION', labelAt: 'front', labelDx: -60, spec: 'FUNCTION SCOPE: parameters and variables made inside a function (var too). Made fresh by every call.' });
  const bT = m.box({ x: B.x, y: B.y, z0: 20, w: B.w, d: B.d, h: 10, ground: true, depthBias: -1000, glass: 0.4, tone: 'cyan', label: 'BLOCK { }', labelAt: 'front', spec: 'BLOCK SCOPE: let and const inside the { } of an if or a for live only there.' });
  const stack = m.box({ x: STK.x, y: STK.y, w: 110, d: 84, h: STK.h, look: 'none', label: 'CALL STACK', sub: 'ONE FRAME PER CALL', labelAt: 'front', spec: 'CALL STACK: each call puts a frame on top. return takes it off again.' });
  // variables and frames: a pool reused by every chapter
  const VB = [...Array(12)].map(() => m.box({ x: 0, y: 0, w: 34, d: 28, h: 20, look: 'none', shadow: false }));
  const FR = [...Array(2)].map(() => m.box({ x: STK.x, y: STK.y, w: 84, d: 62, h: 22, look: 'none', labelAt: 'side' }));
  const ref = m.beam(() => [VB[1].x, VB[1].y, VB[1].z0 + 22], () => [VB[2].x, VB[2].y, VB[2].z0 + 22], 'mag');

  /* ---------- the code card ---------- */
  const codeC = card(k, m, { x: 0, y: 0, z: 200, w: 440, h: 46 + CODE_N * 22, face: 'full', centred: true, spec: 'THE CODE: the line running now is marked. log = console.log.' });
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
  function tag(text: string, at: [number, number, number], c: Color, life = 1.6) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  const top = (o: Prism): [number, number, number] => [o.x, o.y, o.z0 + o.H + 8];
  /** a variable block appears on its terrace, its name on top and its value under it */
  function put(t: gsap.core.Timeline, at: number, o: Prism, s: V) {
    t.set(o, { x: s.x, y: s.y, z0: TOP[s.at] }, at);
    t.add(() => {
      m.setLabel(o, s.n, s.v);
      m.tone(o, s.c ?? 'amber');
    }, at);
    m.raise(t, at, o);
  }
  /** a variable gets a new value (and colour) */
  function val(t: gsap.core.Timeline, at: number, o: Prism, v: string, c?: Color) {
    t.add(() => {
      m.setLabel(o, o.lt?.textContent ?? '', v);
      if (c) m.tone(o, c);
    }, at);
  }
  /** a call: a frame on the stack at level n */
  function push(t: gsap.core.Timeline, at: number, n: number, label: string, sub: string, c: Color = 'blue') {
    const f = FR[n];
    t.set(f, { z0: lvl(n) }, at);
    t.add(() => (m.setLabel(f, label, sub), m.tone(f, c)), at);
    m.raise(t, at, f);
  }
  const pop = (t: gsap.core.Timeline, at: number, n: number) => m.lower(t, at, FR[n]);
  /** a terrace for this call or block, with its name */
  function tier(t: gsap.core.Timeline, at: number, o: Prism, label: string, c: Color, on = true) {
    t.add(() => (m.setLabel(o, label), m.tone(o, c)), at);
    if (on) m.raise(t, at, o);
    else m.lower(t, at, o);
  }
  /** a lookup: a packet hops from where the name is used to where it was found */
  const hop = (t: gsap.core.Timeline, at: number, a: [number, number, number], b: [number, number, number], c: Color) => t.add(() => m.send([[...a, 0], [...b, 1]], c, { speed: 380 }), at);

  /* ---------- what each chapter starts from ---------- */
  function scene(t: gsap.core.Timeline, head: string, lines: string[], vars: V[]) {
    t.add(() => setCode(head, lines), 0);
    m.raise(t, 0.15, ...[plinth, gT, stack].filter((o) => o.alpha < 0.99));
    m.lower(t, 0, ...[fT, bT, ...VB, ...FR].filter((o) => o.alpha > 0.01));
    m.beamOn(t, 0, false, ref);
    m.fade(t, 0.5, true, ...[codeC].filter((p) => p.alpha < 0.99));
    vars.forEach((s, i) => put(t, 0.7 + i * 0.1, VB[i], s));
  }
  const ON_G = (n: string, v: string, i: number, c?: Color): V => ({ n, v, at: 'G', x: -400, y: -130 + i * 70, c });

  /** the counter: makeCounter() runs once, its terrace stays alive, then next() is called n times */
  function counter(t: gsap.core.Timeline, t0: number, n: number) {
    const [, nextV, countV] = VB;
    const out = counted(n);
    t.add(() => setCode('CODE · A COUNTER FACTORY', ['function makeCounter() {', '  let count = 0;', '  return () => ++count;', '}', 'const next = makeCounter();', `next(); // × ${n}`]), t0);
    let at = t0 + 0.4;
    t.add(() => hi(4), at);
    push(t, at, 0, 'makeCounter', 'CALL');
    tier(t, at + 0.3, fT, 'makeCounter()', 'blue');
    put(t, at + 0.8, countV, { n: 'count', v: '0', at: 'F', x: -240, y: 40 });
    t.add(() => hi(2), at + 1.4);
    pop(t, at + 2.2, 0);
    put(t, at + 2.2, nextV, ON_G('next', 'ƒ', 2, 'mag'));
    t.add(() => (m.tone(fT, 'mag'), tag('CALL OVER · SCOPE KEPT ALIVE', [F.x, F.y - 60, 60], 'mag', 2.2)), at + 2.6);
    m.beamOn(t, at + 2.8, true, ref);
    at += 3.6;
    out.forEach((c, i) => {
      t.add(() => hi(5), at);
      push(t, at, 0, 'next', `CALL ${i + 1}`, 'mag');
      hop(t, at + 0.3, top(FR[0]), top(countV), 'mag');
      val(t, at + 1.1, countV, String(c), 'green');
      t.add(() => tag(`→ ${c}`, top(FR[0]), 'green', 0.9), at + 1.2);
      pop(t, at + 1.5, 0);
      at += 1.6;
    });
    t.add(() => (hi(-1), k.readout('COUNT', `count = ${n}`, `PRINTED ${spaced(out)} · THE SCOPE OUTLIVED THE CALL`, 'mag')), at);
    return at + 0.4;
  }

  /** a loop that queues one callback per round; later each callback looks up i */
  function loop(t: gsap.core.Timeline, t0: number, kw: Kw, n: number) {
    const out = loopOut(kw, n);
    const iV = VB.slice(1, 1 + (kw === 'var' ? 1 : n));
    const cb = VB.slice(6, 6 + n);
    t.add(() => setCode(`CODE · FOR (${kw.toUpperCase()} …)`, ['function run() {', `  for (${kw} i = 0; i < ${n}; i++) {`, '    setTimeout(() => log(i), 0);', '  }', '}', `// later: ${out.join(' ')}`]), t0);
    m.lower(t, t0, ...[...VB.slice(1), ...FR].filter((o) => o.alpha > 0.01));
    let at = t0 + 0.5;
    push(t, at, 0, 'run', 'CALL');
    tier(t, at + 0.2, fT, 'run()', 'blue');
    tier(t, at + 0.4, bT, 'for { }', 'cyan');
    if (kw === 'var') put(t, at + 0.8, iV[0], { n: 'i', v: '0', at: 'F', x: -250, y: 20 });
    at += 1.4;
    for (let r = 0; r < n; r++) {
      t.add(() => hi(1), at);
      if (kw === 'var') val(t, at, iV[0], String(r));
      else put(t, at, iV[r], { n: 'i', v: String(r), at: 'B', x: col(r), y: B.y - 34 });
      t.add(() => hi(2), at + 0.4);
      put(t, at + 0.4, cb[r], { n: `cb${r + 1}`, v: '', at: 'B', x: col(r), y: B.y + 36, c: 'mag' });
      at += 0.9;
    }
    if (kw === 'var') val(t, at, iV[0], String(n), 'rose');
    t.add(() => (hi(4), tag('LOOP DONE · NOW THE TIMERS', [STK.x, STK.y, 90], 'amber', 1.4)), at);
    pop(t, at + 0.3, 0);
    at += 1.2;
    out.forEach((v, r) => {
      const home = kw === 'var' ? iV[0] : iV[r];
      t.add(() => hi(2), at);
      hop(t, at, top(cb[r]), top(home), kw === 'var' ? 'rose' : 'green');
      t.add(() => tag(`log → ${v}`, top(cb[r]), kw === 'var' ? 'rose' : 'green', 1.2), at + 0.7);
      at += 0.9;
    });
    const sub = kw === 'var' ? 'ONE SHARED i · EVERY CALLBACK SEES THE LAST VALUE' : 'EACH ROUND GETS ITS OWN i';
    t.add(() => (hi(-1), k.readout(`FOR (${kw.toUpperCase()} …)`, spaced(out), sub, kw === 'var' ? 'rose' : 'green')), at);
    return at + 0.4;
  }

  /* ---------- your turn ---------- */
  type What = Kw | 'counter';
  const you = { what: 'let' as What, n: 3 };
  const go = (t: gsap.core.Timeline) => (you.what === 'counter' ? counter(t, 0.2, you.n) : loop(t, 0.2, you.what, you.n));

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'A call',
      title: 'A call: arguments in, a frame, an answer out',
      body: "<p>Writing a function does not run it. <b>Calling</b> it does: <code>greet('tester')</code> puts a <b>frame</b> on the call stack and makes a fresh <b>function scope</b> holding <code>name</code>.</p><p><code>return</code> hands the answer back. Then the frame goes, and <code>name</code> with it.</p>",
      build(t) {
        m.fold(t, 0, HOME);
        scene(t, 'CODE · A CALL', ['function greet(name) {', "  return 'Hello, ' + name;", '}', "greet('tester');"], [ON_G('greet', 'ƒ', 0, 'mag')]);
        const nameV = VB[1];
        t.add(() => hi(3), 2.4);
        push(t, 2.4, 0, 'greet', "'tester'");
        tier(t, 2.7, fT, 'greet(name)', 'blue');
        put(t, 3.1, nameV, { n: 'name', v: "'tester'", at: 'F', x: -240, y: 20 });
        t.add(() => hi(1), 3.9);
        hop(t, 4.1, top(nameV), top(FR[0]), 'green');
        t.add(() => k.readout('RETURNED', `'${greet('tester')}'`, 'RETURN HANDS THE ANSWER BACK', 'green'), 5);
        pop(t, 5.6, 0);
        m.lower(t, 5.8, nameV, fT);
        noteAt(k, m, t, 6.6, [F.x - 120, F.y + 60, 20], NOTE, ['call over: the frame', 'and name are gone'], 'blue');
      },
    },
    {
      mark: 'Lookup',
      title: 'A lookup goes inside → outside',
      body: '<p>To find <code>env</code>, JavaScript looks in the <b>block</b> first, then the <b>function</b>, then <b>global</b>. The first match wins.</p><p>It never looks inward: outside the function, <code>full</code> does not exist. That is a <b>ReferenceError</b>.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        const lines = ["const env = 'qa';", 'function buildUrl(path) {', '  const host = `https://${env}…`;', "  if (path.startsWith('/')) {", '    const full = host + path;', '    return full; } }', "log(full); // outside"];
        scene(t, 'CODE · BUILDURL', lines, [ON_G('env', "'qa'", 0), ON_G('buildUrl', 'ƒ', 2, 'mag')]);
        const [envV, , pathV, hostV, fullV] = VB;
        push(t, 1.4, 0, 'buildUrl', "'/login'");
        tier(t, 1.6, fT, 'buildUrl(path)', 'blue');
        put(t, 1.9, pathV, { n: 'path', v: "'/login'", at: 'F', x: -250, y: -40 });
        tier(t, 2.4, bT, 'if { }', 'cyan');
        put(t, 2.7, fullV, { n: 'full', v: '?', at: 'B', x: -60, y: 20 });
        const where = (n: string, from: Tier) => ({ G: 'GLOBAL', F: 'buildUrl', B: 'the block' })[lookup(n, from) ?? 'G'];
        t.add(() => hi(2), 3.0);
        put(t, 3.0, hostV, { n: 'host', v: '?', at: 'F', x: -250, y: 70 });
        t.add(() => tag('env? not in buildUrl', [F.x + 60, F.y - 110, 40], 'rose', 1.2), 3.4);
        hop(t, 3.8, top(hostV), top(envV), 'green');
        t.add(() => tag(`env: found in ${where('env', 'F')}`, top(envV), 'green', 1.6), 4.5);
        val(t, 4.5, hostV, 'https://qa…', 'green');
        t.add(() => hi(4), 5.2);
        t.add(() => tag('host? not in the block', [B.x + 40, B.y - 60, 50], 'rose', 1.2), 5.4);
        hop(t, 5.8, top(fullV), top(hostV), 'green');
        t.add(() => tag(`host: found in ${where('host', 'B')}`, top(hostV), 'green', 1.6), 6.4);
        val(t, 6.4, fullV, '…/login', 'green');
        t.add(() => k.readout('LOOKUP', 'INSIDE → OUTSIDE', 'THE FIRST SCOPE THAT HAS THE NAME WINS', 'green'), 6.6);
        pop(t, 7.6, 0);
        m.lower(t, 7.6, fullV, pathV, hostV, fT, bT);
        t.add(() => hi(6), 8.2);
        t.add(() => m.send([[...top(envV), 0], [G.x - 320, -215, 6, 1]], 'rose', { speed: 380 }), 8.4);
        t.add(() => (m.burst(G.x - 320, -215, 6, 'rose', 16), tag('ReferenceError: full is not defined', [G.x - 320, -215, 50], 'rose', 3)), 9.0);
        t.add(() => k.readout('FULL', `${lookup('full', 'G') ?? 'ReferenceError'}`, 'OUTER CODE CANNOT SEE INNER NAMES', 'rose'), 9.2);
      },
    },
    {
      mark: 'Closure',
      title: 'A closure keeps its scope alive',
      body: '<p><code>makeCounter()</code> returns an arrow that uses <code>count</code>. The call ends, its frame goes, but its scope <b>stays</b>: the arrow still holds it.</p><p>So <code>next()</code> remembers: 1, 2, 3. Each <code>makeCounter()</code> call makes a separate, private <code>count</code>.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, '', [], [ON_G('makeCounter', 'ƒ', 0, 'mag')]);
        const end = counter(t, 1.2, 3);
        noteAt(k, m, t, Math.min(end, 7), [-240, 40, 30], NOTE, ['frame gone,', 'count still here'], 'mag');
      },
    },
    {
      mark: 'var vs let',
      title: 'The loop puzzle: var shares one i',
      body: '<p><code>var</code> lives in the whole <b>function</b>: the loop has <b>one</b> <code>i</code>. The callbacks run later and all read its last value: <b>3 3 3</b>.</p><p><code>let</code> lives in the <b>block</b>, and each round gets its own <code>i</code>: <b>0 1 2</b>. (Read before its line, <code>var</code> is <code>undefined</code>; <code>let</code> throws: the TDZ.)</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, '', [], []);
        const e = loop(t, 1.2, 'var', 3);
        noteAt(k, m, t, e - 1.6, [-250, 20, 30], NOTE, ['one i for all three'], 'rose');
        t.add(() => k.fadeNotes(), e + 1.4);
        loop(t, e + 1.6, 'let', 3);
      },
    },
    {
      mark: 'Callbacks',
      title: 'Pass the function, not its result',
      body: '<p><code>retry(fn, 5)</code> is a <b>higher-order function</b>: it takes a function and calls it until it stops throwing. Each try puts a new <code>fn</code> frame on the stack.</p><p>Pass <code>fn</code> or <code>() =&gt; login()</code>. <code>retry(login(), 5)</code> runs <code>login</code> once, right away.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 'CODE · RETRY', ['function retry(fn, attempts) {', '  for (let n = 1; n <= attempts; n++)', '    try { return fn(n); } catch {}', '}', 'retry((n) => {', "  if (n < 3) throw Error('not ready');", "  return 'ready'; }, 5);"], [ON_G('retry', 'ƒ', 0, 'mag')]);
        const [, fnV, atV, nV] = VB;
        t.add(() => hi(4), 1.4);
        push(t, 1.4, 0, 'retry', 'fn, 5');
        tier(t, 1.6, fT, 'retry(fn, attempts)', 'blue');
        put(t, 1.9, fnV, { n: 'fn', v: '(n) => …', at: 'F', x: -250, y: -70, c: 'mag' });
        put(t, 2.0, atV, { n: 'attempts', v: '5', at: 'F', x: -250, y: 60 });
        tier(t, 2.3, bT, 'for { }', 'cyan');
        put(t, 2.6, nV, { n: 'n', v: '1', at: 'B', x: -60, y: 20 });
        let at = 3.2;
        [...RETRY_LOG, RETRY_VAL].forEach((s, i) => {
          const ok = i === RETRY_LOG.length;
          val(t, at, nV, String(i + 1));
          t.add(() => hi(2), at);
          push(t, at + 0.2, 1, 'fn', `n = ${i + 1}`, 'mag');
          t.add(() => (m.tone(FR[1], ok ? 'green' : 'rose'), tag(ok ? `returns '${s}'` : s, top(FR[1]), ok ? 'green' : 'rose', 1.3)), at + 0.9);
          pop(t, at + 1.4, 1);
          at += 1.7;
        });
        t.add(() => k.readout('RETRY', `'${RETRY_VAL}'`, `AFTER ${RETRY_LOG.length + 1} ATTEMPTS · FN WAS CALLED BY RETRY`, 'green'), at);
        pop(t, at + 0.4, 0);
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: predict, then run',
      body: '<p>Pick a loop or the counter, and how many rounds or calls. Say what it prints, then press <b>Run it</b>.</p><p>Try <code>var</code> and <code>let</code> with the same number. Only the scope of <code>i</code> changes.</p>',
      enter: () => Object.assign(you, { what: 'let', n: 3 }),
      try: () => seg('what', 'What to run', [['var', 'for (var i…)'], ['let', 'for (let i…)'], ['counter', 'counter']], you.what) + slider('n', 'Rounds / calls', 1, 5, you.n, '') + button('run', 'Run it', 'primary'),
      onTry() {
        k.ui.seg('what', (v) => {
          k.finishBuild();
          you.what = v as What;
        });
        k.ui.bind('n', '', (v) => {
          k.finishBuild();
          you.n = v;
        });
        k.ui.click('run', () => {
          k.finishBuild();
          k.readout();
          k.fadeNotes();
          k.rerun('run', (t) => {
            m.lower(t, 0, ...[fT, bT, ...VB.slice(1), ...FR].filter((o) => o.alpha > 0.01));
            m.beamOn(t, 0, false, ref);
            go(t);
          });
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 'CODE · YOUR TURN', ['pick a loop or the counter,', 'set the rounds, then run it'], []);
        t.add(() => k.readout('YOUR TURN', 'PREDICT IT', 'THEN PRESS RUN IT', 'blue'), 1.2);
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
  label: 'A 3D model of JavaScript functions and scope: global, function and block scopes as nested terraces holding their variables, lookups that travel outward, a call stack of frames, a closure that keeps a scope alive, and var versus let in a loop.',
  titleBlock: { title: 'WHERE A NAME LIVES', drawing: 'QA-PG-21 · FUNCTIONS & SCOPE', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
