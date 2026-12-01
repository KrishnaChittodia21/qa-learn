// Async JavaScript playground, "Who runs next" as a model. The CALL STACK is a tower on the left: one job sits on it
// at a time and prints to the CONSOLE card. Timers go out to the WEB APIS shelf at the back, then wait in the TASK
// QUEUE lane; promise callbacks and code after await wait in the MICROTASK QUEUE lane. The EVENT LOOP disc in front of
// the stack moves work over once the stack is empty: every microtask first, then one task. The code runs on a card to
// the right, its current line marked. The order printed is computed from a small model of the queues (`simulate`).
import { button, seg } from '../engine/controls';
import type { Plane, Pose, Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, paint, pin, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: -0.22, el: 0.74, zoom: 0.9, fx: 70, fy: -100 };

/* ---------- the code, and a model of the queues ---------- */
type Sub = 'THEN' | 'AWAIT' | 'MICRO';
/** one statement: its code lines, what it prints now, what it puts in the microtask queue, what it hands to a timer */
type Op = { code: string[]; sync?: string; micro?: string; sub?: Sub; timer?: string };
type Snip = { name: string; ops: Op[] };
type Ev = { k: 'run' | 'micro' | 'timer' | 'loop'; v: string; line: number; sub?: Sub; lane?: 'micro' | 'task' };
type How = 'real' | 'instant' | 'timers-first';

const log = (v: string): Op => ({ code: [`log('${v}');`], sync: v });
const SNIPS: Record<string, Snip> = {
  sync: { name: 'SYNC', ops: [log('A'), log('B'), log('C')] },
  timer: { name: 'SETTIMEOUT 0', ops: [log('A'), { code: [`setTimeout(() => log('B'), 0);`], timer: 'B' }, log('D')] },
  classic: {
    name: 'THE CLASSIC',
    ops: [log('A'), { code: [`setTimeout(() => log('B'), 0);`], timer: 'B' }, { code: [`Promise.resolve().then(() => log('C'));`], micro: 'C', sub: 'THEN' }, log('D')],
  },
  exec: {
    name: 'NEW PROMISE',
    ops: [{ code: [`setTimeout(() => log('B'), 0);`], timer: 'B' }, { code: [`new Promise((r) => { log('E'); r(); })`, `  .then(() => log('F'));`], sync: 'E', micro: 'F', sub: 'THEN' }, log('G')],
  },
  await: {
    name: 'AWAIT',
    ops: [
      { code: ['async function f() {', `  log('B'); await null; log('C');`, '}'] },
      { code: [`setTimeout(() => log('E'), 0);`], timer: 'E' },
      log('A'),
      { code: ['f();'], sync: 'B', micro: 'C', sub: 'AWAIT' },
      log('D'),
    ],
  },
  seven: {
    name: 'ALL SEVEN',
    ops: [
      log('A'),
      { code: [`setTimeout(() => log('B'), 0);`], timer: 'B' },
      { code: [`Promise.resolve().then(() => log('C'));`], micro: 'C', sub: 'THEN' },
      { code: [`queueMicrotask(() => log('D'));`], micro: 'D', sub: 'MICRO' },
      { code: [`new Promise((r) => { log('E'); r(); })`, `  .then(() => log('F'));`], sync: 'E', micro: 'F', sub: 'THEN' },
      log('G'),
    ],
  },
};

/**
 * Run a snippet through the queues. `real`: all sync code, then every microtask, then one task, then microtasks again.
 * The two wrong models give the learner's likely guesses: `instant` runs every callback at once, `timers-first` lets
 * tasks jump the microtasks.
 */
function simulate(ops: Op[], how: How = 'real') {
  const ev: Ev[] = [];
  const micro: string[] = [];
  const task: string[] = [];
  let line = 0;
  for (const op of ops) {
    if (op.sync) ev.push({ k: 'run', v: op.sync, line });
    if (how === 'instant') {
      if (op.micro) ev.push({ k: 'run', v: op.micro, line });
      if (op.timer) ev.push({ k: 'run', v: op.timer, line });
    } else {
      if (op.micro) {
        micro.push(op.micro);
        ev.push({ k: 'micro', v: op.micro, line, sub: op.sub });
      }
      if (op.timer) {
        task.push(op.timer);
        ev.push({ k: 'timer', v: op.timer, line });
      }
    }
    line += op.code.length;
  }
  const first = how === 'timers-first' ? task : micro;
  const then = how === 'timers-first' ? micro : task;
  while (micro.length || task.length) {
    while (first.length) ev.push({ k: 'loop', v: first.shift()!, line: -1, lane: first === micro ? 'micro' : 'task' });
    if (then.length) ev.push({ k: 'loop', v: then.shift()!, line: -1, lane: then === micro ? 'micro' : 'task' });
  }
  return { ev, out: ev.filter((e) => e.k === 'run' || e.k === 'loop').map((e) => e.v) };
}
const order = (s: Snip, how: How = 'real') => simulate(s.ops, how).out.join(' ');
console.assert(order(SNIPS.classic) === 'A D C B', 'the classic snippet must print A D C B');
console.assert(order(SNIPS.exec) === 'E G F B' && order(SNIPS.seven) === 'A E G C D F B', 'the lesson snippets must print in the lesson order');

/** candidate orders for the guess: the real one and the two wrong models, sorted so the right one moves around */
const guesses = (s: Snip) => [...new Set((['real', 'instant', 'timers-first'] as How[]).map((h) => order(s, h)))].sort();

/* ---------- the bench, in world units ---------- */
const STK = { x: -230, y: -30, h: 30 };
const LOOP = { x: -230, y: 130 };
const API = { x: 165, y: -200, h: 14 };
const MQ = 0;
const TQ = 130;
const LANE_H = 6;
const slotX = (i: number) => 36 + i * 62;
const apiX = (i: number) => 50 + i * 80;
const lvl = (n: number) => STK.h + n * 27;
const CODE_N = 7;
const CON_N = 8;
/** SVG text collapses runs of spaces: keep code indents and gaps */
const nb = (s: string) => s.replace(/ /g, '\u00a0');
/** the display font's space is thin: letters in the readout get en spaces */
const spaced = (out: string[]) => out.join('\u2002');
const big = (e: SVGTextElement) => ((e.style.fontSize = '15px'), e);

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: -60, y: -20, w: 840, d: 460, label: 'ONE THREAD · WHO RUNS NEXT' });
  const tower = m.box({ x: STK.x, y: STK.y, w: 96, d: 76, h: STK.h, label: 'CALL STACK', sub: 'RUNS NOW · ONE AT A TIME', labelAt: 'front', tone: 'blue', spec: 'CALL STACK: the one thread runs the job on top, line by line. Nothing else runs until it is empty.' });
  const api = m.box({ x: API.x, y: API.y, w: 330, d: 80, h: API.h, label: 'WEB APIS', sub: 'TIMERS · NETWORK · THE BROWSER', labelAt: 'front', spec: 'WEB APIS: timers and network calls run here, outside JavaScript. When one is done, its callback joins the task queue.' });
  const mLane = m.box({ x: 165, y: MQ, w: 330, d: 56, h: LANE_H, ground: true, label: 'MICROTASK QUEUE', sub: '.THEN · AFTER AWAIT', labelAt: 'front', labelDx: 70, tone: 'cyan', spec: 'MICROTASK QUEUE: promise jobs. Once the stack is empty, ALL of them run, even ones added meanwhile.' });
  const tLane = m.box({ x: 165, y: TQ, w: 330, d: 56, h: LANE_H, ground: true, label: 'TASK QUEUE', sub: 'SETTIMEOUT · EVENTS', labelAt: 'front', labelDx: 70, tone: 'amber', spec: 'TASK QUEUE (macrotasks): timers and events. The event loop takes ONE, then runs the microtasks again.' });
  const loop = m.prism({ x: LOOP.x, y: LOOP.y, base: [...Array(14)].map((_, i) => [Math.cos((i * Math.PI) / 7) * 34, Math.sin((i * Math.PI) / 7) * 34] as [number, number]), h: 12, label: 'EVENT LOOP', labelAt: 'front', tone: 'mag', spec: 'EVENT LOOP: when the stack is empty it moves work over: every microtask, then one task, then microtasks again.' });
  const lit = m.beam(() => [LOOP.x, LOOP.y, 14], () => [STK.x, STK.y, STK.h + 2], 'mag');
  const STATIC: Prism[] = [plinth, tower, api, mLane, tLane, loop];
  // the jobs: one block per printed letter, reused by every run
  const J = [...Array(8)].map(() => m.box({ x: STK.x, y: STK.y, w: 52, d: 40, h: 24, look: 'none' }));

  /* ---------- the code card ---------- */
  const codeC = card(k, m, { x: 560, y: -60, z: 250, w: 420, h: 46 + CODE_N * 22, face: 'full', centred: true, spec: 'THE CODE: the line running now is marked. log = console.log.' });
  const codeHead = txt(k, codeC.g, 16, 24, '', 'tpg-lbl-s');
  const codeL = [...Array(CODE_N)].map((_, i) => big(txt(k, codeC.g, 14, 52 + i * 22, '', 'tpg-note')));
  readable(codeC, 12);
  let code: string[] = [];
  function setCode(head: string, lines: string[]) {
    code = lines;
    codeHead.textContent = head;
    hi(-1);
  }
  function hi(i: number) {
    codeL.forEach((e, j) => {
      e.textContent = code[j] === undefined ? '' : nb(`${j === i ? '▶' : ' '} ${code[j]}`);
      paint(e, j === i ? 'cyan' : '');
    });
  }

  /* ---------- the console card ---------- */
  const conC = card(k, m, { x: -560, y: 120, z: 150, w: 230, h: 44 + CON_N * 21, face: 'full', centred: true, spec: 'CONSOLE: what has been printed, in order.' });
  txt(k, conC.g, 16, 24, 'CONSOLE', 'tpg-lbl-s');
  const conL = [...Array(CON_N)].map((_, i) => big(txt(k, conC.g, 16, 50 + i * 21, '', 'tpg-note')));
  readable(conC, 12);
  let conN = 0;
  const clearCon = () => {
    conN = 0;
    conL.forEach((e) => ((e.textContent = ''), paint(e, '')));
  };
  function print(text: string, c: Color | '' = '') {
    const e = conL[Math.min(conN++, CON_N - 1)];
    e.textContent = nb(text);
    paint(e, c);
  }
  const CARDS: Plane[] = [codeC, conC];

  /* ---------- helpers ---------- */
  function tag(text: string, at: [number, number, number], c: Color, life = 1.4) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  /** a job appears on the stack (level n), labelled beside it */
  function spawn(t: gsap.core.Timeline, at: number, b: Prism, label: string, sub: string, c: Color, n = 0) {
    t.set(b, { x: STK.x, y: STK.y, z0: lvl(n) }, at);
    t.add(() => {
      m.setLabel(b, label, sub);
      m.tone(b, c);
      b.labelAt = 'side';
    }, at);
    m.raise(t, at, b);
  }
  /** slide a job to a spot; off the stack its label sits on top */
  function move(t: gsap.core.Timeline, at: number, b: Prism, to: [number, number, number], d = 0.6, onStack = false) {
    t.add(() => void (b.labelAt = onStack ? 'side' : 'top'), at);
    t.to(b, { x: to[0], y: to[1], z0: to[2], duration: d, ease: 'power2.inOut' }, at);
  }
  /** the event loop lights and carries a job from a lane's head to the stack */
  function carry(t: gsap.core.Timeline, at: number, b: Prism, n = 0) {
    t.add(() => m.burst(LOOP.x, LOOP.y, 14, 'mag', 10), at);
    m.beamOn(t, at, true, lit);
    move(t, at, b, [LOOP.x, LOOP.y, 46], 0.45);
    move(t, at + 0.45, b, [STK.x, STK.y, lvl(n)], 0.4, true);
    m.beamOn(t, at + 0.9, false, lit);
  }
  const WHERE: Record<string, string> = { run: 'runs now', micro: 'microtask', task: 'task' };
  const SUBC: Record<Sub, Color> = { THEN: 'cyan', AWAIT: 'mag', MICRO: 'cyan' };

  /**
   * One snippet on timeline `t` from `t0`, step by step from `simulate`: sync lines run on the stack and print, timers
   * go out to the Web APIs and back into the task queue, promise jobs wait in the microtask queue; once the stack is
   * empty the event loop carries them over. `fin` gets the printed order at the end. Returns the end time.
   */
  function play(t: gsap.core.Timeline, t0: number, s: Snip, fin?: (out: string[]) => void) {
    const { ev, out } = simulate(s.ops);
    const micro: Prism[] = [];
    const task: Prism[] = [];
    const blk = new Map<string, Prism>();
    const get = (v: string) => blk.get(v) ?? blk.set(v, J[blk.size]).get(v)!;
    let at = t0;
    let apiN = 0;
    let empty = false;
    m.lower(t, t0, ...J.filter((o) => o.alpha > 0.01));
    t.add(() => {
      setCode(`CODE · ${s.name}`, s.ops.flatMap((o) => o.code));
      clearCon();
    }, t0);
    at += 0.5;
    for (const e of ev) {
      const b = get(e.v);
      if (e.k === 'loop' && !empty) {
        empty = true;
        t.add(() => (hi(-1), tag('STACK EMPTY', [STK.x, STK.y, 70], 'mag', 1.6)), at);
        at += 0.7;
      }
      if (e.k !== 'loop') t.add(() => hi(e.line), at);
      if (e.k === 'run') {
        spawn(t, at, b, e.v, 'LOG', 'blue');
        t.add(() => (print(`${e.v}   · ${WHERE.run}`), m.burst(STK.x, STK.y, lvl(1), 'blue', 8)), at + 0.6);
        m.lower(t, at + 0.85, b);
        at += 1.15;
      } else if (e.k === 'micro') {
        spawn(t, at, b, e.v, e.sub!, SUBC[e.sub!]);
        move(t, at + 0.5, b, [slotX(micro.push(b) - 1), MQ, LANE_H]);
        at += 1.2;
      } else if (e.k === 'timer') {
        spawn(t, at, b, e.v, 'TIMER', 'amber');
        const ax = apiX(apiN++);
        move(t, at + 0.5, b, [ax, API.y, API.h]);
        t.add(() => tag('0 MS · DONE', [ax, API.y, 70], 'amber', 0.9), at + 1.1);
        move(t, at + 1.7, b, [slotX(task.push(b) - 1), TQ, LANE_H], 0.7);
        at += 1.2; // the next line runs while the timer waits outside
      } else {
        const q = e.lane === 'micro' ? micro : task;
        q.shift();
        carry(t, at, b);
        q.forEach((o, i) => move(t, at + 0.4, o, [slotX(i), e.lane === 'micro' ? MQ : TQ, LANE_H], 0.4));
        t.add(() => (print(`${e.v}   · ${WHERE[e.lane!]}`, e.lane === 'micro' ? 'cyan' : 'amber'), m.burst(STK.x, STK.y, lvl(1), e.lane === 'micro' ? 'cyan' : 'amber', 8)), at + 1);
        m.lower(t, at + 1.25, b);
        at += 1.55;
      }
    }
    // a timer queued last may still be sliding when the sync code ends; give it time to land
    t.add(() => (hi(-1), fin?.(out)), at + 0.2);
    return at + 0.4;
  }

  /* ---------- what each chapter starts from ---------- */
  function scene(t: gsap.core.Timeline) {
    t.add(() => {
      clearCon();
      setCode('', []);
      m.tone(loop, 'mag');
    }, 0);
    m.raise(t, 0.15, ...STATIC.filter((o) => o.alpha < 0.99));
    m.lower(t, 0, ...J.filter((o) => o.alpha > 0.01));
    m.fade(t, 0.5, true, ...CARDS.filter((p) => p.alpha < 0.99));
  }
  const printed = (key: string, sub: string, c: Color) => (out: string[]) => k.readout(key, spaced(out), sub, c);

  /* ---------- the test chapter: a missing await, then the fix ---------- */
  const TEST_BAD = ['test(\'add to cart\', async ({ page }) => {', '  page.click(addToCart);', "  expect(badge).toHaveText('1');", '});'];
  const TEST_OK = ['test(\'add to cart\', async ({ page }) => {', '  await page.click(addToCart);', "  await expect(badge).toHaveText('1');", '});'];
  function testRun(t: gsap.core.Timeline, t0: number, awaited: boolean) {
    const [T, C, X] = J;
    let at = t0;
    m.lower(t, at, ...J.filter((o) => o.alpha > 0.01));
    t.add(() => (setCode(awaited ? 'TEST · WITH AWAIT' : 'TEST · AWAIT MISSING', awaited ? TEST_OK : TEST_BAD), clearCon(), hi(0)), at);
    spawn(t, at + 0.3, T, 'TEST', 'ASYNC FN', 'blue');
    at += 1.3;
    if (!awaited) {
      t.add(() => hi(1), at);
      spawn(t, at, C, 'CLICK', 'BROWSER', 'amber', 1);
      move(t, at + 0.5, C, [apiX(0), API.y, API.h]);
      t.add(() => tag('CLICKING… 300 MS', [apiX(0), API.y, 70], 'amber', 3.2), at + 1.1);
      at += 1.2;
      t.add(() => hi(2), at);
      spawn(t, at, X, 'EXPECT', 'RETRIES', 'amber', 1);
      move(t, at + 0.5, X, [apiX(2), API.y, API.h]);
      t.add(() => tag('WAITING FOR 1', [apiX(2), API.y, 70], 'amber', 2), at + 1.1);
      at += 1.3;
      t.add(() => hi(3), at);
      m.lower(t, at + 0.2, T);
      t.add(() => (print('✓ test passed', 'green'), k.readout('NO AWAIT', 'PASSED · FALSELY', 'THE TEST ENDED BEFORE THE CLICK AND THE CHECK', 'rose')), at + 0.6);
      t.add(() => print('page closed', ''), at + 1.3);
      t.add(() => {
        [apiX(0), apiX(2)].forEach((x) => (m.burst(x, API.y, API.h + 20, 'rose', 12), tag('PAGE CLOSED', [x, API.y, 70], 'rose', 2.4)));
        m.tone(C, 'rose');
        m.tone(X, 'rose');
        print('Error: Target page …', 'rose');
        print('  has been closed', 'rose');
      }, at + 2);
      m.lower(t, at + 3.2, C, X);
      return at + 3.6;
    }
    // with await: the test pauses at each await; the browser finishes, and the rest resumes as a microtask
    const step = (line: number, b: Prism, name: string, sub: string, busy: string, ok: string, said: string) => {
      t.add(() => hi(line), at);
      spawn(t, at, b, name, sub, 'amber', 1);
      move(t, at + 0.5, b, [apiX(line - 1), API.y, API.h]);
      t.add(() => tag('PAUSED AT AWAIT', [STK.x, STK.y, 82], 'mag', 1.3), at + 0.7);
      m.lower(t, at + 0.7, T); // the paused test leaves the stack: nothing else blocks the thread
      t.add(() => tag(busy, [apiX(line - 1), API.y, 70], 'amber', 1), at + 1.1);
      t.add(() => (m.tone(b, 'green'), tag(ok, [apiX(line - 1), API.y, 70], 'green', 1)), at + 2.1);
      m.lower(t, at + 2.6, b);
      // the rest of the test: a microtask, carried to the stack by the event loop
      t.set(T, { x: slotX(0), y: MQ, z0: LANE_H }, at + 2.6);
      t.add(() => (m.setLabel(T, 'TEST', 'RESUME'), m.tone(T, 'mag'), (T.labelAt = 'top')), at + 2.6);
      m.raise(t, at + 2.6, T);
      carry(t, at + 3.4, T);
      t.add(() => (m.tone(T, 'blue'), m.setLabel(T, 'TEST', 'ASYNC FN'), print(said, 'green')), at + 4.3);
      at += 4.6;
    };
    step(1, C, 'CLICK', 'BROWSER', 'CLICKING… 300 MS', 'CLICKED', '✓ clicked');
    step(2, X, 'EXPECT', 'RETRIES', 'WAITING FOR 1', 'BADGE = 1', '✓ badge is 1');
    t.add(() => hi(3), at);
    m.lower(t, at + 0.2, T);
    t.add(() => (print('✓ test passed', 'green'), k.readout('WITH AWAIT', 'PASSED · FOR REAL', 'EACH STEP FINISHED BEFORE THE NEXT ONE', 'green')), at + 0.6);
    return at + 1;
  }

  /* ---------- your turn ---------- */
  const you = { snip: 'classic', guess: '' };
  const PICK: [string, string][] = [['classic', 'Classic'], ['exec', 'new Promise'], ['await', 'await'], ['seven', 'All seven']];
  const guessSeg = () => seg('guess', 'Your guess: the printed order', guesses(SNIPS[you.snip]).map((g) => [g, spaced(g.split(' '))]), you.guess);
  function wireGuess() {
    k.ui.seg('guess', (v) => {
      k.finishBuild();
      you.guess = v;
    });
  }

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'One thread',
      title: 'One thread runs one line at a time',
      body: '<p>JavaScript has <b>one thread</b>. Normal lines of code <b>run now</b>, top to bottom, on the <b>call stack</b>.</p><p>While a line runs, nothing else can. Every job waits for the stack to be empty. That is the whole story of this page.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        scene(t);
        play(t, 2, SNIPS.sync, printed('CALL STACK', 'TOP TO BOTTOM, ONE AT A TIME', 'blue'));
        noteAt(k, m, t, 3.2, [STK.x, STK.y - 38, STK.h], [30, -150], ['one job on the stack', 'at a time'], 'blue');
      },
      ambient: () => m.float(loop, 4),
    },
    {
      mark: 'setTimeout 0',
      title: 'setTimeout(fn, 0) does not mean now',
      body: '<p><code>setTimeout</code> hands its callback to the <b>Web APIs</b>, outside JavaScript. After 0 ms the timer is done, and <b>B</b> joins the <b>task queue</b>.</p><p>It still waits. The event loop moves a task only when the stack is empty, so <code>D</code> prints first: <b>A D B</b>.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        play(t, 1.2, SNIPS.timer, printed('PRINTED', '0 MS = AFTER ALL CURRENT CODE', 'amber'));
        noteAt(k, m, t, 4.2, [slotX(0), TQ + 28, LANE_H], [-40, 110], ['B is ready,', 'but the stack is busy'], 'amber');
      },
      ambient: () => m.float(loop, 4),
    },
    {
      mark: 'Microtasks',
      title: 'Promise jobs go first: A D C B',
      body: '<p>A <code>.then</code> callback never runs at once. It waits in the <b>microtask queue</b>. A timer waits in the <b>task queue</b>.</p><p>When the stack is empty, the event loop runs <b>every</b> microtask, then <b>one</b> task. So the classic snippet prints <b>A D C B</b>.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        play(t, 1.2, SNIPS.classic, printed('PRINTED', 'NOW → MICROTASKS → ONE TASK', 'cyan'));
        noteAt(k, m, t, 5.4, [slotX(0), MQ - 28, LANE_H + 24], [-120, -110], ['C waits here,', 'but goes before B'], 'cyan');
      },
      ambient: () => m.float(loop, 4),
    },
    {
      mark: 'await',
      title: 'await splits the function in two',
      body: '<p>Calling <code>f()</code> runs it <b>now</b>, up to the first <code>await</code>. Then <code>f</code> pauses. Only <code>f</code>: the caller goes on and prints <b>D</b>.</p><p>The rest of <code>f</code> comes back as a <b>microtask</b>. So <b>C</b> runs after the current code, but before the timer: <b>A B D C E</b>.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        play(t, 1.2, SNIPS.await, printed('PRINTED', 'CODE AFTER AWAIT = A MICROTASK', 'mag'));
        noteAt(k, m, t, 5.4, [slotX(0), MQ - 28, LANE_H + 24], [-120, -110], ['the rest of f(),', 'after await'], 'mag');
      },
      ambient: () => m.float(loop, 4),
    },
    {
      mark: 'In a test',
      title: 'A missing await ends the test early',
      body: '<p>Without <code>await</code>, <code>page.click()</code> only <b>starts</b> the click. The test runs on, reaches its end and <b>passes</b>. Playwright closes the page, and the click fails later: <i>"Target page … has been closed"</i>.</p><p>With <code>await</code>, the test pauses until the browser is done. The check really runs, and can really fail.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const e = testRun(t, 1.2, false);
        noteAt(k, m, t, e - 1.4, [apiX(0), API.y - 40, API.h], [-30, -60], ['still working', 'when the test ended'], 'rose');
        t.add(() => k.readout('NOW WITH AWAIT', 'THE SAME TEST', 'WATCH IT WAIT', 'blue'), e + 0.6);
        t.add(() => k.fadeNotes(), e + 0.6);
        testRun(t, e + 1.2, true);
      },
      ambient: () => m.float(loop, 4),
    },
    {
      mark: 'Your turn',
      title: 'Your turn: predict the order',
      body: '<p>Pick a snippet and read its code on the card. Then pick the order you think it prints, and press <b>Run it</b>.</p><p>Say the rule as you go: first all normal code, then all microtasks, then one task.</p>',
      enter: () => Object.assign(you, { snip: 'classic', guess: '' }),
      try: () => seg('snip', 'Snippet', PICK, you.snip) + `<div id="tpg-gwrap">${guessSeg()}</div>` + button('run', 'Run it', 'primary'),
      onTry() {
        k.ui.seg('snip', (v) => {
          k.finishBuild();
          you.snip = v;
          you.guess = '';
          k.ui.el('gwrap').innerHTML = guessSeg();
          wireGuess();
          const s = SNIPS[v];
          setCode(`CODE · ${s.name}`, s.ops.flatMap((o) => o.code));
          k.readout('YOUR TURN', s.name, 'PICK YOUR GUESS, THEN RUN IT', 'blue');
        });
        wireGuess();
        k.ui.click('run', () => {
          k.finishBuild();
          k.readout();
          const g = you.guess;
          k.rerun('run', (t) =>
            play(t, 0.2, SNIPS[you.snip], (out) => {
              const real = spaced(out);
              if (!g) k.readout('PRINTED', real, 'PICK A GUESS FIRST NEXT TIME', 'blue');
              else if (g === out.join(' ')) k.readout('PRINTED', `${real} · ✓`, 'YOUR GUESS WAS RIGHT', 'green');
              else k.readout('PRINTED', `${real} · ✗`, `YOU GUESSED ${spaced(g.split(' '))}`, 'rose');
            }),
          );
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        t.add(() => {
          const s = SNIPS[you.snip];
          setCode(`CODE · ${s.name}`, s.ops.flatMap((o) => o.code));
          k.readout('YOUR TURN', s.name, 'PICK YOUR GUESS, THEN RUN IT', 'blue');
        }, 1.2);
      },
      ambient: () => m.float(loop, 4),
    },
  ];

  return {
    chapters,
    // the cards stay put on the sheet while the camera moves: code top right, console left
    tick: () => {
      pin(m, codeC, 975, 132);
      pin(m, conC, 150, 400);
    },
    reset: () => {
      m.reset();
      clearCon();
      setCode('', []);
      J.forEach((o) => Object.assign(o, { x: STK.x, y: STK.y, z0: 0 }));
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of the JavaScript event loop: a call stack tower runs one job at a time, timers wait in the Web APIs and then the task queue, promise jobs wait in the microtask queue, and the event loop moves them to the stack, all microtasks before one task. The console card shows the printed order.',
  titleBlock: { title: 'WHO RUNS NEXT', drawing: 'QA-PG-10 · EVENT LOOP', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
