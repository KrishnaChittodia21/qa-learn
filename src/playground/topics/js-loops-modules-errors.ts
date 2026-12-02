// Loops, modules and errors playground, "Round, import, throw" as a model. Three small scenes share one plinth and
// take turns on it. LOOPS: five test results stand in a row and a cursor visits them; for…of reads the values,
// for…in the keys, continue skips one and break leaves early. MODULES: three files stand as documents, and import
// beams run from the exports into the spec file; a name that is not exported stops the file before it runs. ERRORS:
// TRY, CATCH, FINALLY and AFTER blocks in a row beside the test runner; a packet walks them in the real order, and an
// error that leaves the catch reaches the runner and fails the test. A call-stack tower shows an uncaught throw
// bubbling down to the test. The code runs on a card top right. Every output shown is computed below and asserted.
import { button, seg, toggle } from '../engine/controls';
import type { Pose, Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, paint, pin, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: -0.3, el: 0.72, zoom: 0.86, fx: -30, fy: 10 };

/* ---------- the lesson's code, run for real ---------- */
const RESULTS = ['pass', 'skip', 'pass', 'fail', 'pass'];
const OF_OUT: string[] = [];
for (const r of RESULTS) OF_OUT.push(r);
const IN_OUT: string[] = [];
for (const key in RESULTS) IN_OUT.push(key);
console.assert(OF_OUT.join(' ') === 'pass skip pass fail pass', 'for…of gives the values');
console.assert(IN_OUT.join(' ') === '0 1 2 3 4' && typeof IN_OUT[0] === 'string', 'for…in gives the keys, as strings');
/** what break / continue do to each round: checked, skipped, stopped, or never reached */
type Act = 'checked' | 'continue' | 'break' | 'never';
const ACTS: Act[] = RESULTS.map(() => 'never');
const CHECKED: string[] = [];
for (const [i, r] of RESULTS.entries()) {
  if (r === 'skip') {
    ACTS[i] = 'continue';
    continue;
  }
  if (r === 'fail') {
    ACTS[i] = 'break';
    break;
  }
  ACTS[i] = 'checked';
  CHECKED.push('checked ' + r);
}
console.assert(ACTS.join(' ') === 'checked continue checked break never' && CHECKED.length === 2, 'continue skips one, break stops');
/** a module is an object of its exports: a name it does not export is not there */
const DATA_EXPORTS: Record<string, unknown> = { BASE_URL: 'https://www.saucedemo.com' };
console.assert('BASE_URL' in DATA_EXPORTS && !('login' in DATA_EXPORTS), 'data.ts exports BASE_URL only');
/** try / catch / finally inside a test: where it throws, and whether the catch rethrows */
type Where = 'none' | 'try' | 'catch';
type Step = 'try' | 'catch' | 'finally' | 'after';
function trial(where: Where, rethrow: boolean) {
  const log: Step[] = [];
  let passed = true;
  try {
    try {
      log.push('try');
      if (where !== 'none') throw new Error('step failed');
    } catch (e) {
      log.push('catch');
      if (where === 'catch') throw new Error('catch broke too');
      if (rethrow) throw e;
    } finally {
      log.push('finally');
    }
    log.push('after');
  } catch {
    passed = false;
  }
  return { log, passed };
}
const T = (w: Where, r: boolean) => {
  const o = trial(w, r);
  return `${o.log.join(' ')} ${o.passed ? 'PASSED' : 'FAILED'}`;
};
console.assert(T('none', false) === 'try finally after PASSED' && T('none', true) === 'try finally after PASSED', 'nothing thrown: catch never runs');
console.assert(T('try', false) === 'try catch finally after PASSED', 'caught and swallowed: the test passes');
console.assert(T('try', true) === 'try catch finally FAILED' && T('catch', false) === 'try catch finally FAILED' && T('catch', true) === 'try catch finally FAILED', 'an error leaving catch fails the test, finally still runs');
/** the bubbling demo: parsePrice(null) throws a TypeError; uncaught it fails the test, swallowed it passes */
const parsePrice = (s: string | null) => Number((s as string).replace('$', ''));
const runTest = (fn: () => void) => {
  try {
    fn();
    return 'PASSED';
  } catch {
    return 'FAILED';
  }
};
let SWALLOWED_NAME = '';
const UNCAUGHT = runTest(() => parsePrice(null));
const SWALLOWED = runTest(() => {
  try {
    parsePrice(null);
  } catch (e) {
    SWALLOWED_NAME = (e as Error).name;
  }
});
console.assert(parsePrice('$9.99') === 9.99 && UNCAUGHT === 'FAILED' && SWALLOWED === 'PASSED' && SWALLOWED_NAME === 'TypeError', 'uncaught fails, swallowed passes');

const CODE_N = 9;
/** notes sit below the plinth's front edge, left of the title block */
const NOTE = { x: 560, y: 615 };
const nb = (s: string) => s.replace(/ /g, ' ');
/** the display font's space is thin: outputs in the readout get en spaces */
const spaced = (a: string[]) => a.join(' ');
const IX = (i: number) => -410 + i * 110;
const STK = { x: -150, y: 0, h: 12 };
type Zone = 'loop' | 'mod' | 'err' | 'stack';

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = m.roof;

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: -40, y: 0, w: 920, d: 470, label: 'LOOPS · MODULES · ERRORS' });
  // loops: the results array
  const items = RESULTS.map((r, i) => m.box({ x: IX(i), y: 0, w: 70, d: 56, h: 36, look: 'none', label: `'${r}'`, sub: `[${i}]`, spec: `results[${i}] = '${r}'. for…of gives the value, for…in gives the key '${i}' as a string.` }));
  const ITEM_TONE: Record<string, Color> = { pass: 'green', skip: 'amber', fail: 'rose' };
  // modules: three files
  const dataF = m.box({ x: -330, y: -110, w: 60, d: 44, h: 76, look: 'doc', labelAt: 'below', label: 'UTILS/DATA.TS', sub: 'NAMED EXPORTS', tone: 'cyan', spec: 'utils/data.ts: export const BASE_URL. A named export: import it with { } and the exact name.' });
  const pageF = m.box({ x: -330, y: 120, w: 60, d: 44, h: 76, look: 'doc', labelAt: 'below', label: 'PAGES/LOGINPAGE.TS', sub: 'DEFAULT EXPORT', tone: 'mag', spec: 'pages/LoginPage.ts: export default class LoginPage. One default per file, imported under any name.' });
  const specF = m.box({ x: 60, y: 30, w: 70, d: 50, h: 90, look: 'doc', labelAt: 'below', label: 'TESTS/LOGIN.SPEC.TS', sub: 'IMPORTS BOTH', tone: 'blue', spec: 'tests/login.spec.ts: imports what the other files export, at the top of the file.' });
  const named = m.beam(() => [dataF.x, dataF.y, dataF.z0 + dataF.H + 10], () => [specF.x, specF.y, specF.z0 + specF.H + 10], 'cyan');
  const deflt = m.beam(() => [pageF.x, pageF.y, pageF.z0 + pageF.H + 10], () => [specF.x, specF.y, specF.z0 + specF.H + 10], 'mag');
  // errors: the test runner and the blocks of a try statement
  const runner = m.box({ x: -430, y: 90, w: 56, d: 40, h: 70, look: 'robot', labelAt: 'below', label: 'TEST RUNNER', sub: 'PLAYWRIGHT', tone: 'cyan', spec: 'TEST RUNNER: runs the test. If an error reaches it, the test FAILED. If none does, it PASSED.' });
  const BX: Record<Step, number> = { try: -270, catch: -120, finally: 30, after: 180 };
  const STEP_TONE: Record<Step, Color> = { try: 'blue', catch: 'amber', finally: 'green', after: 'cyan' };
  const SPEC: Record<Step, string> = {
    try: 'TRY: the risky code. It runs until something throws; the rest of it is skipped.',
    catch: 'CATCH: runs only if try threw. Handle the error, or rethrow it with throw e.',
    finally: 'FINALLY: always runs, after success, after a catch, even when the error goes on.',
    after: 'AFTER: the code below the try statement. It runs only if no error is still flying.',
  };
  const blk = (s: Step) => m.box({ x: BX[s], y: 0, w: 110, d: 76, h: 34, look: 'none', label: s === 'after' ? 'AFTER' : s.toUpperCase(), labelAt: 'front', spec: SPEC[s] });
  const B: Record<Step, Prism> = { try: blk('try'), catch: blk('catch'), finally: blk('finally'), after: blk('after') };
  const BLOCKS = Object.values(B);
  // the call stack for bubbling
  const stackB = m.box({ x: STK.x, y: STK.y, w: 150, d: 100, h: STK.h, look: 'none', label: 'CALL STACK', labelAt: 'front', spec: 'CALL STACK: one frame per call. A thrown error falls down through them until a catch stops it.' });
  const FR = [...Array(3)].map(() => m.box({ x: STK.x, y: STK.y, w: 124, d: 80, h: 26, look: 'none', labelAt: 'side', labelDx: 16 }));
  const lvl = (n: number) => STK.h + n * 30;
  const ZONES: Record<Zone, Prism[]> = { loop: items, mod: [dataF, pageF, specF], err: [runner, ...BLOCKS], stack: [runner, stackB] };
  const ALL = [...items, dataF, pageF, specF, runner, ...BLOCKS, stackB, ...FR];

  /* ---------- the code card ---------- */
  const codeC = card(k, m, { x: 0, y: 0, z: 200, w: 460, h: 46 + CODE_N * 22, face: 'full', centred: true, spec: 'THE CODE: the line running now is marked. log = console.log.' });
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
  function tag(text: string, at: [number, number, number], c?: Color, life = 1.6) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  const top = (o: Prism, dz = 14): [number, number, number] => [o.x, o.y, o.z0 + o.H + dz];
  const hopTo = (t: gsap.core.Timeline, at: number, a: Prism, b: Prism, c: Color) => t.add(() => m.send([R(a), R(b)], c, { speed: 420 }), at);

  /** show one zone's parts (frames stay down), the code card and its code */
  function scene(t: gsap.core.Timeline, zone: Zone, head: string, lines: string[]) {
    const on = ZONES[zone];
    t.add(() => {
      setCode(head, lines);
      items.forEach((o, i) => m.tone(o, ITEM_TONE[RESULTS[i]]));
      BLOCKS.forEach((o) => m.tone(o, 'grey'));
    }, 0);
    m.lower(t, 0, ...ALL.filter((o) => !on.includes(o) && o.alpha > 0.01));
    m.raise(t, 0.15, ...[plinth, ...on].filter((o) => o.alpha < 0.99));
    m.beamOn(t, 0, false, named, deflt);
    m.fade(t, 0.5, true, ...[codeC].filter((p) => p.alpha < 0.99));
  }

  /** a loop over the results: for…of (values), for…in (keys) or for…of with continue / break */
  function walk(t: gsap.core.Timeline, t0: number, how: 'of' | 'in' | 'bc') {
    let at = t0;
    let prev: Prism | null = null;
    RESULTS.forEach((r, i) => {
      const o = items[i];
      const act = how === 'bc' ? ACTS[i] : 'checked';
      if (act === 'never') {
        t.add(() => (m.tone(o, 'grey'), tag('never checked', top(o), undefined, 2.4)), at);
        return;
      }
      t.add(() => hi(how === 'bc' ? (act === 'continue' ? 1 : act === 'break' ? 2 : 3) : 2), at);
      if (prev) hopTo(t, at, prev, o, 'cyan');
      const text = how === 'in' ? `'${IN_OUT[i]}'` : how === 'of' ? `'${OF_OUT[i]}'` : act === 'continue' ? 'continue → next' : act === 'break' ? 'break → out' : `checked ${r}`;
      const c: Color = act === 'continue' ? 'amber' : act === 'break' ? 'rose' : how === 'in' ? 'blue' : 'green';
      t.add(() => {
        tag(text, top(o), c, how === 'bc' ? 2.4 : 1.2);
        if (act === 'break') m.burst(o.x, o.y, o.H + 10, 'rose', 16);
        if (act === 'continue') m.tone(o, 'grey');
      }, at + 0.35);
      prev = o;
      at += 0.8;
    });
    t.add(() => {
      hi(-1);
      if (how === 'of') k.readout('FOR…OF PRINTS', spaced(OF_OUT), 'THE VALUES · YOUR DEFAULT LOOP', 'green');
      else if (how === 'in') k.readout('FOR…IN PRINTS', spaced(IN_OUT.map((s) => `'${s}'`)), 'THE KEYS · ALWAYS STRINGS · SO KEY + 1 IS TEXT', 'blue');
      else k.readout('BREAK & CONTINUE', `CHECKED ${CHECKED.length} OF ${RESULTS.length}`, `CONTINUE SKIPPED [1] · BREAK LEFT AT [3] · [4] NEVER RAN`, 'rose');
    }, at);
    return at + 0.3;
  }

  /** the try statement's code, for these settings */
  const tryCode = (where: Where, re: boolean) => [
    "test('checkout', () => {",
    '  try {',
    `    log('try'); step();${where === 'none' ? '' : ' // throws'}`,
    '  } catch (e) {',
    `    log('catch');${where === 'catch' ? ' oops(); // throws' : ''}`,
    re ? '    throw e; // rethrow' : '    // error swallowed',
    "  } finally { log('finally'); }",
    "  log('after');",
    '});',
  ];
  const LINE: Record<Step, number> = { try: 2, catch: 4, finally: 6, after: 7 };

  /** one run of the try statement: a packet walks the blocks in the real order, then reaches the runner */
  function flow(t: gsap.core.Timeline, t0: number, where: Where, re: boolean) {
    const { log, passed } = trial(where, re);
    let at = t0;
    let prev: Prism = runner;
    let c: Color = 'green';
    t.add(() => (setCode('CODE · TRY / CATCH / FINALLY', tryCode(where, re)), BLOCKS.forEach((o) => m.tone(o, 'grey'))), at);
    at += 0.3;
    log.forEach((s) => {
      const o = B[s];
      const from = prev;
      const col = c;
      t.add(() => (hi(LINE[s]), m.send([R(from), R(o)], col, { speed: 420 })), at);
      t.add(() => (m.tone(o, STEP_TONE[s]), tag(`log('${s}')`, top(o), STEP_TONE[s], 1.3)), at + 0.5);
      if (s === 'try' && where !== 'none') {
        t.add(() => (m.burst(o.x, o.y, o.H + 10, 'rose', 16), tag('throw · rest of try skipped', top(o, 50), 'rose', 1.4)), at + 0.8);
        c = 'rose';
      }
      if (s === 'catch') {
        const out = where === 'catch' || re;
        t.add(() => tag(out ? (re && where !== 'catch' ? 'throw e · rethrown' : 'throws again') : 'caught · swallowed', top(o, 50), out ? 'rose' : 'amber', 1.4), at + 0.8);
        c = out ? 'rose' : 'amber';
      }
      prev = o;
      at += 1.1;
    });
    const last = prev;
    const end = passed ? (where === 'none' ? 'green' : 'amber') : 'rose';
    t.add(() => (hi(passed ? 8 : 6), m.send([R(last), R(runner)], passed ? 'green' : 'rose', { speed: 520 })), at);
    t.add(() => {
      m.burst(runner.x, runner.y, runner.H, passed ? 'green' : 'rose', passed ? 12 : 22);
      tag(passed ? 'TEST PASSED' : 'TEST FAILED', top(runner, 30), passed ? 'green' : 'rose', 2.4);
      const sub = !passed ? 'THE ERROR LEFT THE CATCH · FINALLY STILL RAN' : where === 'none' ? 'NOTHING THREW · CATCH NEVER RAN' : 'THE ERROR WAS SWALLOWED · IF IT WAS AN ASSERTION, A BUG HID';
      k.readout(`PRINTED · TEST ${passed ? 'PASSED' : 'FAILED'}`, spaced(log), sub, end);
    }, at + 1.1);
    return at + 1.4;
  }

  /** an error thrown at the top of the stack falls down through the frames; `swallow`: checkout() catches it */
  const BUB = ['function parsePrice(s) {', "  return Number(s.replace('$', ''));", '}', 'function checkout() {', '  parsePrice(null);', '}', "test('checkout', () => checkout());"];
  const BUB_SW = [...BUB.slice(0, 4), '  try { parsePrice(null); }', '  catch (e) { log(e.name); } }', BUB[6]];
  /** a tag above the stack, clear of the frame labels on its right and of the runner */
  const ABOVE: [number, number, number] = [STK.x - 20, STK.y - 30, lvl(3) + 50];
  function bubble(t: gsap.core.Timeline, t0: number, swallow: boolean) {
    const names = ['test()', 'checkout()', 'parsePrice(null)'];
    t.add(() => setCode(swallow ? 'CODE · CAUGHT AND IGNORED' : 'CODE · NO CATCH ANYWHERE', swallow ? BUB_SW : BUB), t0);
    m.lower(t, t0, ...FR.filter((o) => o.alpha > 0.01));
    let at = t0 + 0.5;
    names.forEach((n, i) => {
      t.set(FR[i], { z0: lvl(i) }, at);
      t.add(() => (hi([6, 4, 1][i]), m.setLabel(FR[i], n), m.tone(FR[i], 'blue')), at);
      m.raise(t, at, FR[i]);
      at += 0.5;
    });
    t.add(() => (m.tone(FR[2], 'rose'), m.burst(STK.x, STK.y, lvl(3), 'rose', 18), tag('TypeError: s is null', ABOVE, 'rose', 1.15)), at + 0.2);
    m.lower(t, at + 1.2, FR[2]);
    at += 1.4;
    if (swallow) {
      t.add(() => (hi(5), m.tone(FR[1], 'amber'), tag(`caught · log('${SWALLOWED_NAME}') · ignored`, ABOVE, 'amber', 2)), at);
      m.lower(t, at + 1.4, FR[1]);
      t.add(() => (hi(6), m.tone(FR[0], 'green')), at + 1.6);
      m.lower(t, at + 2.4, FR[0]);
      t.add(() => (tag(`TEST ${SWALLOWED}`, top(runner, 30), 'amber', 2.6), k.readout('THE TEST', SWALLOWED, 'BUT CHECKOUT IS BROKEN · RETHROW, OR LET IT FAIL', 'amber')), at + 2.6);
      return at + 3;
    }
    [1, 0].forEach((i) => {
      t.add(() => (m.tone(FR[i], 'rose'), tag('no catch · keeps falling', ABOVE, 'rose', 0.9)), at);
      m.lower(t, at + 0.8, FR[i]);
      at += 1;
    });
    t.add(() => m.send([[STK.x, STK.y, lvl(1), 1], R(runner)], 'rose', { speed: 420 }), at);
    t.add(() => (m.burst(runner.x, runner.y, runner.H, 'rose', 22), tag(`TEST ${UNCAUGHT}`, top(runner, 30), 'rose', 2.6), k.readout('THE TEST', UNCAUGHT, 'THE ERROR FELL TO THE RUNNER · THAT IS HOW EXPECT FAILS A TEST', 'rose')), at + 0.8);
    return at + 1.2;
  }

  /* ---------- your turn ---------- */
  const you = { where: 'try' as Where, re: false };

  /* ---------- chapters ---------- */
  const LOOP_CODE = (kw: 'of' | 'in') => ["const results = ['pass', 'skip', 'pass',", "                 'fail', 'pass'];", kw === 'of' ? 'for (const r of results) log(r);' : 'for (const k in results) log(k);'];
  const chapters: Chapter[] = [
    {
      mark: 'Loops',
      title: 'for…of visits values, for…in visits keys',
      body: "<p>A loop runs the same code once per item. <code>for (const r of results)</code> hands you each <b>value</b>: 'pass', 'skip' …</p><p><code>for…in</code> hands you the <b>keys</b>, and they are strings: '0', '1' … Use <code>for…of</code> on arrays, and with <code>await</code> in tests.</p>",
      build(t) {
        m.fold(t, 0, HOME);
        scene(t, 'loop', 'CODE · FOR…OF', LOOP_CODE('of'));
        const e = walk(t, 2.6, 'of');
        t.add(() => setCode('CODE · FOR…IN', LOOP_CODE('in')), e + 1);
        walk(t, e + 1.2, 'in');
      },
    },
    {
      mark: 'Break',
      title: 'continue skips a round, break leaves the loop',
      body: '<p><code>continue</code> skips the rest of this round and goes on with the next item. <code>break</code> stops the whole loop.</p><p>Here the last <b>pass</b> is never checked. <code>forEach</code> cannot break: use <code>for…of</code>, or <code>find</code> / <code>some</code>.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 'loop', 'CODE · BREAK & CONTINUE', ['for (const r of results) {', "  if (r === 'skip') continue;", "  if (r === 'fail') break;", "  log('checked', r);", '}']);
        const e = walk(t, 1.6, 'bc');
        noteAt(k, m, t, e, top(items[4], 0), NOTE, ['break left the loop:', 'this round never ran'], 'rose');
      },
    },
    {
      mark: 'Modules',
      title: 'export in one file, import in another',
      body: "<p>A <b>module</b> is a file. <code>export</code> marks what others may use; <code>import</code> brings it in.</p><p>A <b>named</b> export comes in with <code>{ }</code> and the exact name. A <b>default</b> export (one per file) takes any name. Import a name that is not exported and Node stops with a <b>SyntaxError</b> before a line runs. (Older CommonJS files use <code>require</code> and <code>module.exports</code>.)</p>",
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 'mod', 'CODE · THREE FILES', ['// utils/data.ts', "export const BASE_URL = '…';", '// pages/LoginPage.ts', 'export default class LoginPage {…}', '// tests/login.spec.ts', "import { BASE_URL } from '../utils/data';", "import LoginPage from '../pages/LoginPage';", "import { login } from '../utils/data';"]);
        t.add(() => hi(5), 1.8);
        m.beamOn(t, 1.9, true, named);
        t.add(() => tag('named · { BASE_URL }', top(dataF, 30), 'cyan', 2.4), 2.3);
        t.add(() => hi(6), 3.4);
        m.beamOn(t, 3.5, true, deflt);
        t.add(() => tag('default · any name', top(pageF, 30), 'mag', 2.4), 3.9);
        t.add(() => hi(7), 5.2);
        t.add(() => m.send([R(specF), R(dataF)], 'rose', { speed: 400 }), 5.3);
        t.add(() => {
          m.burst(dataF.x, dataF.y, dataF.H, 'rose', 18);
          tag(`no export named 'login'`, top(dataF, 30), 'rose', 3);
          k.readout('IMPORT { login }', 'SyntaxError', `DATA.TS EXPORTS ${Object.keys(DATA_EXPORTS).join(', ')} ONLY · NAMES MUST MATCH`, 'rose');
        }, 6.4);
        noteAt(k, m, t, 6.8, top(specF, 0), NOTE, ['the spec never runs:', 'imports are checked first'], 'rose');
      },
    },
    {
      mark: 'try/catch',
      title: 'try runs until something throws, then catch',
      body: '<p><code>try</code> holds the risky code. When a line <b>throws</b>, JavaScript jumps straight to <code>catch (e)</code>: the rest of <code>try</code> is skipped.</p><p>If nothing throws, <code>catch</code> never runs. Read <code>e.name</code> and <code>e.message</code> to see what went wrong.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 'err', 'CODE · TRY / CATCH / FINALLY', tryCode('none', false));
        const e = flow(t, 1.6, 'none', false);
        flow(t, e + 1, 'try', false);
      },
    },
    {
      mark: 'Finally',
      title: 'finally always runs, even when the error goes on',
      body: '<p><code>finally</code> runs after success, after a catch, and when the error leaves the catch again. Put cleanup there: delete the test booking, log out.</p><p><code>throw e</code> in a catch <b>rethrows</b>: log it, then let it fail the test.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 'err', 'CODE · TRY / CATCH / FINALLY', tryCode('try', true));
        const e = flow(t, 1.6, 'try', true);
        noteAt(k, m, t, e - 1.2, top(B.finally, 0), NOTE, ['finally lit up', 'though the test failed'], 'green');
      },
    },
    {
      mark: 'Bubbling',
      title: 'An uncaught error falls to the test and fails it',
      body: '<p>A thrown error leaves its function and falls down the <b>call stack</b> until a <code>catch</code> stops it. If none does, the test runner gets it: the test <b>FAILED</b>. That is how <code>expect</code> fails a test.</p><p>Catch it and only log it, and the test <b>passes</b> while checkout is broken.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 'stack', 'CODE · NO CATCH ANYWHERE', BUB);
        const e = bubble(t, 1.4, false);
        t.add(() => k.readout(), e + 1.4);
        bubble(t, e + 1.6, true);
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: where does it throw?',
      body: '<p>Pick where the code throws and whether the catch <b>rethrows</b>. Say what prints and whether the test passes, then press <b>Run it</b>.</p><p>Watch <code>finally</code>: it lights up every time.</p>',
      enter: () => Object.assign(you, { where: 'try', re: false }),
      try: () => seg('where', 'Where it throws', [['none', 'Nowhere'], ['try', 'In try'], ['catch', 'In try + catch']], you.where) + toggle('re', 'catch rethrows (throw e)', you.re) + button('run', 'Run it', 'primary'),
      onTry() {
        const show = () => setCode('CODE · TRY / CATCH / FINALLY', tryCode(you.where, you.re));
        k.ui.seg('where', (v) => {
          k.finishBuild();
          you.where = v as Where;
          show();
        });
        k.ui.toggle('re', (on) => {
          k.finishBuild();
          you.re = on;
          show();
        });
        k.ui.click('run', () => {
          k.finishBuild();
          k.readout();
          k.fadeNotes();
          k.rerun('run', (t) => flow(t, 0.1, you.where, you.re));
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, 'err', 'CODE · TRY / CATCH / FINALLY', tryCode(you.where, you.re));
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
  label: 'A 3D model of JavaScript loops, modules and errors: a cursor visiting an array with for…of, for…in, continue and break; files linked by named and default imports; and a try, catch and finally flow where an uncaught error falls down the call stack and fails the test.',
  titleBlock: { title: 'ROUND, IMPORT, THROW', drawing: 'QA-PG-24 · LOOPS, MODULES & ERRORS', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
