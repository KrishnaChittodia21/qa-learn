// Actions playground, "What an action really does" as a model. A Playwright test (robot, left) drives a browser
// (centre) whose page hangs on a card above it: a search box, a sort dropdown, a checkbox, a file input, a Login button
// and two drag boxes (SauceDemo and the-internet practice pages). Before it acts, each action runs its own actionability
// checks (card above the robot); then it fires DOM events at the element (log card, right), and those events are all
// the page ever sees. The chapters walk click, fill vs pressSequentially, check / selectOption / setInputFiles, hover and
// dragTo, then hand over an action with an obstacle (a cookie banner, a disabled field) and `force: true`.
import { button, seg, toggle } from '../engine/controls';
import type { Plane, Pose, Prism, Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, paint, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: 0.5, el: 0.6, zoom: 0.8, fx: 0, fy: 0, cy: 395 };
type Act = 'click' | 'fill' | 'type' | 'check' | 'select' | 'upload' | 'hover' | 'drag';
type El = 'search' | 'sort' | 'remember' | 'file' | 'login' | 'a';
type Obs = 'none' | 'banner' | 'disabled';
const FULL = ['VISIBLE', 'STABLE', 'RECEIVES EVENTS', 'ENABLED'];
const KEYS = (c: string) => `${c}  keydown keypress input keyup`;
// checks per action follow the actionability table in the Playwright docs; events are what the page hears
const ACT: Record<Act, { code: string; el: El; checks: string[]; events: string[]; done: string }> = {
  click: { code: 'login.click()', el: 'login', checks: FULL, events: ['scroll into view', 'pointermove mousemove', 'pointerdown mousedown', 'pointerup mouseup', 'click'], done: 'CLICKED' },
  fill: { code: "search.fill('lap')", el: 'search', checks: ['VISIBLE', 'ENABLED', 'EDITABLE'], events: ['focus', 'input · value = "lap"'], done: 'FILLED' },
  type: { code: "search.pressSequentially('lap')", el: 'search', checks: [], events: ['focus', KEYS('l'), KEYS('a'), KEYS('p')], done: 'TYPED' },
  check: { code: 'remember.check()', el: 'remember', checks: FULL, events: ['pointerdown mousedown', 'pointerup mouseup', 'click · input · change', 'verify: checked = true'], done: 'CHECKED' },
  select: { code: "sort.selectOption('lohi')", el: 'sort', checks: ['VISIBLE', 'ENABLED'], events: ['option lohi selected', 'input', 'change'], done: 'SELECTED' },
  upload: { code: "file.setInputFiles('invoice.pdf')", el: 'file', checks: [], events: ['files = [invoice.pdf]', 'input', 'change'], done: 'FILE SET' },
  hover: { code: 'boxA.hover()', el: 'a', checks: FULL.slice(0, 3), events: ['scroll into view', 'pointerover mouseover', 'pointerenter mouseenter', 'pointermove mousemove'], done: 'HOVERED' },
  drag: { code: 'boxA.dragTo(boxB)', el: 'a', checks: FULL.slice(0, 3), events: ['mousedown on A', 'dragstart', 'move to B · dragover', 'drop · mouseup', 'A and B swap'], done: 'DROPPED' },
};
const code = (a: Act, force: boolean) => {
  const c = ACT[a].code;
  return force ? c.replace(/\)$/, `${c.endsWith('()') ? '' : ', '}{ force: true })`) : c;
};

/** what one action does with this obstacle: which check fails (-1: none), whether the page changes, and the readout */
function outcome(a: Act, obs: Obs, force: boolean) {
  const A = ACT[a];
  const need = obs === 'banner' ? 'RECEIVES EVENTS' : obs === 'disabled' ? 'ENABLED' : '';
  const failAt = force || !need ? -1 : A.checks.indexOf(need);
  const n = A.checks.length;
  const r = (value: string, sub: string, color: Color) => ({ failAt, effect: color !== 'rose', value, sub, color });
  if (failAt >= 0) return r('TIMEOUT · 30 S', `${obs === 'banner' ? '<DIV> INTERCEPTS POINTER EVENTS' : 'ELEMENT IS NOT ENABLED'} · RETRIED UNTIL THE TEST TIMEOUT`, 'rose');
  if (obs === 'disabled') return r('NO EFFECT', force ? 'FORCE SKIPS THE CHECKS · A DISABLED FIELD STILL IGNORES IT' : 'IT HAS NO ENABLED CHECK · THE DISABLED FIELD IGNORED IT', 'rose');
  if (force && n) return r(`${A.done} · CHECKS SKIPPED`, obs === 'banner' && A.checks.includes('RECEIVES EVENTS') ? 'A REAL USER CANNOT GET PAST THE BANNER · BUG HIDDEN' : 'IT WORKED, BUT FORCE CAN HIDE THE NEXT REAL BUG', 'amber');
  const sub = obs === 'banner' ? 'IT DOES NOT CHECK “RECEIVES EVENTS” · THE BANNER DOES NOT STOP IT' : `${A.events.length} STEPS · THE PAGE HEARD EVERY EVENT`;
  return r(n ? `${A.done} · ${n} CHECKS PASSED` : `${A.done} · NO CHECKS`, sub, 'green');
}
console.assert(outcome('click', 'banner', false).failAt === 2, 'a banner fails click at RECEIVES EVENTS');
console.assert(outcome('fill', 'banner', false).color === 'green', 'fill does not check RECEIVES EVENTS');
console.assert(outcome('type', 'disabled', false).value === 'NO EFFECT', 'pressSequentially has no checks');
console.assert(outcome('click', 'banner', true).color === 'amber', 'force clicks through the banner');
console.assert(code('fill', true) === "search.fill('lap', { force: true })" && code('click', true) === 'login.click({ force: true })', 'force option');

function setup(k: Kit) {
  const { clock, mk } = k;
  const m = k.iso(HOME);
  const R = m.roof;

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: 0, y: 0, w: 1000, d: 440, label: 'A TEST ACTING ON A PAGE' });
  const bot = m.box({ x: -340, y: 40, w: 60, d: 40, h: 70, look: 'robot', labelAt: 'below', label: 'PLAYWRIGHT TEST', sub: 'CALLS THE ACTIONS', tone: 'cyan', spec: 'PLAYWRIGHT TEST: your spec. Each action finds the element, waits until it is ready, scrolls to it, then acts.' });
  const browser = m.box({ x: 0, y: 40, w: 70, d: 50, h: 60, label: 'BROWSER', sub: 'THE PAGE UNDER TEST', tone: 'blue', spec: 'BROWSER: shows the page. The page only sees DOM events, the same ones a real mouse and keyboard fire.' });
  const tb = m.trace([[-305, 40], [-36, 40]]);
  const toPage: Way[] = [R(bot), ...m.run(tb), R(browser)];

  /* ---------- the page, on a card above the browser ---------- */
  const pg = card(k, m, { x: browser.x, y: browser.y, z: browser.H + 215, w: 300, h: 240, face: 'full', centred: true, spec: 'THE PAGE: a search box, a sort dropdown, a checkbox, a file input, a Login button and two drag boxes.' });
  txt(k, pg.g, 12, 20, 'THE PAGE UNDER TEST', 'tpg-lbl-s');
  const part = (id: El, x: number, y: number, w: number, h: number) => {
    const g = mk('g', {}, pg.g);
    g.dataset.el = id;
    return { g, r: mk('rect', { x, y, width: w, height: h, rx: 4, class: 'tpg-ink' }, g) };
  };
  const EL: Record<El, { g: SVGGElement; r: SVGRectElement }> = {
    search: part('search', 96, 36, 180, 24),
    sort: part('sort', 96, 70, 180, 24),
    remember: part('remember', 12, 106, 16, 16),
    file: part('file', 96, 136, 70, 24),
    login: part('login', 12, 176, 110, 30),
    a: part('a', 150, 172, 40, 40),
  };
  txt(k, pg.g, 12, 53, 'SEARCH', 'tpg-lbl-s');
  txt(k, pg.g, 12, 87, 'SORT', 'tpg-lbl-s');
  txt(k, pg.g, 12, 153, 'FILE', 'tpg-lbl-s');
  const val = txt(k, EL.search.g, 104, 53, '', 'tpg-lbl');
  const sortT = txt(k, EL.sort.g, 104, 87, '', 'tpg-lbl');
  const tickT = txt(k, EL.remember.g, 20, 119, '', 'tpg-lbl', 'middle');
  txt(k, EL.remember.g, 38, 119, 'REMEMBER ME', 'tpg-lbl');
  txt(k, EL.file.g, 131, 153, 'CHOOSE', 'tpg-lbl-s', 'middle');
  const fileT = txt(k, pg.g, 174, 153, '', 'tpg-lbl-s');
  const loginT = txt(k, EL.login.g, 67, 196, 'LOGIN', 'tpg-lbl', 'middle');
  const aT = txt(k, EL.a.g, 170, 197, '', 'tpg-lbl', 'middle');
  mk('rect', { x: 206, y: 172, width: 40, height: 40, rx: 4, class: 'tpg-ink' }, pg.g);
  const bT = txt(k, pg.g, 226, 197, '', 'tpg-lbl', 'middle');
  const sug = mk('g', {}, pg.g);
  mk('rect', { x: 96, y: 62, width: 180, height: 46, rx: 4, class: 'tpg-ink', style: 'fill: var(--paper)' }, sug);
  txt(k, sug, 104, 80, 'LAPTOP', 'tpg-lbl', 'green');
  txt(k, sug, 104, 100, 'LAMP', 'tpg-lbl', 'green');
  const banner = mk('g', {}, pg.g);
  mk('rect', { x: 4, y: 28, width: 292, height: 208, rx: 6, style: 'fill: var(--rose); fill-opacity: 0.16; stroke: var(--rose)' }, banner);
  txt(k, banner, 150, 230, 'COOKIE BANNER · ACCEPT', 'tpg-lbl', 'middle', 'rose');

  function setPage(obs: Obs = 'none', on: El | '' = '') {
    val.textContent = '';
    sortT.textContent = 'NAME A→Z ▾';
    tickT.textContent = '';
    fileT.textContent = 'NO FILE';
    aT.textContent = 'A';
    bT.textContent = 'B';
    paint(loginT, '');
    sug.style.display = 'none';
    banner.style.display = obs === 'banner' ? '' : 'none';
    (Object.keys(EL) as El[]).forEach((id) => {
      EL[id].g.style.opacity = obs === 'disabled' && id === on ? '0.35' : '1';
      EL[id].r.style.stroke = id === on ? 'var(--cyan)' : '';
      EL[id].r.style.strokeWidth = id === on ? '2.5' : '';
    });
  }
  /** what the page shows after event `i` of action `a` */
  function step(a: Act, i: number) {
    if (a === 'fill' && i === 1) val.textContent = 'lap';
    if (a === 'type' && i > 0) val.textContent = 'lap'.slice(0, i);
    if (a === 'type' && i === 3) sug.style.display = '';
    if (a === 'check' && i === 2) tickT.textContent = '✓';
    if (a === 'select' && i === 0) sortT.textContent = 'PRICE LOW→HIGH ▾';
    if (a === 'upload' && i === 0) fileT.textContent = 'INVOICE.PDF';
    if (a === 'click' && i === 4) paint(loginT, 'green');
    if (a === 'drag' && i === 4) {
      aT.textContent = 'B';
      bT.textContent = 'A';
    }
  }

  /* ---------- the checks, on a card above the test ---------- */
  const chk = card(k, m, { x: bot.x - 150, y: bot.y + 60, z: bot.H + 110, w: 280, h: 120, face: 'full', centred: true });
  const chkH = txt(k, chk.g, 12, 20, '', 'tpg-lbl-s');
  const rows = [0, 1, 2, 3].map((i) => txt(k, chk.g, 12, 44 + i * 20, '', 'tpg-lbl'));
  function setChecks(list: string[], force: boolean) {
    chkH.textContent = force ? 'force: true · CHECKS SKIPPED' : list.length ? 'BEFORE IT ACTS, IT CHECKS' : 'NO CHECKS · IT ACTS AT ONCE';
    rows.forEach((r, i) => {
      r.textContent = list[i] ? `${force ? '–' : '○'}  ${list[i]}` : '';
      paint(r, '');
      r.style.opacity = force ? '0.4' : '1';
    });
  }
  function mark(i: number, ok: boolean) {
    rows[i].textContent = `${ok ? '✓' : '✗'}${rows[i].textContent!.slice(1)}`;
    paint(rows[i], ok ? 'green' : 'rose');
  }

  /* ---------- the events the page heard, on a card to the right ---------- */
  const log = card(k, m, { x: 340, y: -20, z: 150, w: 340, h: 150, face: 'full', centred: true });
  txt(k, log.g, 12, 20, 'EVENTS THE PAGE HEARD', 'tpg-lbl-s');
  const lines = [0, 1, 2, 3, 4].map((i) => txt(k, log.g, 12, 44 + i * 22, '', 'tpg-lbl-s'));
  const heard: string[] = [];
  function hear(s?: string) {
    if (s === undefined) heard.length = 0;
    else heard.push(s);
    lines.forEach((l, i) => (l.textContent = heard.slice(-5)[i] ?? ''));
  }
  const CARDS: Plane[] = [pg, chk, log];
  CARDS.forEach((c) => readable(c));

  /* ---------- helpers ---------- */
  function tag(text: string, at: [number, number, number], c: Color, life = 1.6) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  const ABOVE_BOT: [number, number, number] = [bot.x + 40, bot.y + 60, 30];
  const leg = (c: Color, dur: number, size?: number) => m.send(toPage, c, { speed: 380 / dur, size });

  /**
   * One action on timeline `t` from `at`: the test sends it, the checks tick one by one (a failing one is retried until
   * the timeout), then each DOM event lands in the log and changes the page. Ends with a readout. Returns when it ends.
   */
  function act(t: gsap.core.Timeline, at: number, a: Act, obs: Obs = 'none', force = false) {
    const A = ACT[a];
    const o = outcome(a, obs, force);
    t.add(() => {
      setPage(obs, A.el);
      setChecks(A.checks, force);
      hear();
      tag(code(a, force), ABOVE_BOT, 'cyan', 1.4);
      leg('cyan', 0.3);
    }, at);
    let s = at + 0.5;
    const ok = force ? 0 : o.failAt >= 0 ? o.failAt : A.checks.length;
    for (let i = 0; i < ok; i++, s += 0.3) t.add(() => mark(i, true), s);
    if (o.failAt >= 0) {
      for (let r = 0; r < 4; r++, s += 0.35)
        t.add(() => {
          mark(o.failAt, false);
          leg('rose', 0.25, 3);
        }, s);
    } else {
      const evs = o.effect ? A.events : ['ignored · the field is disabled'];
      evs.forEach((e, i) => {
        t.add(() => {
          hear(e);
          leg(o.effect ? 'green' : 'rose', 0.2, 3);
          if (o.effect) step(a, i);
        }, s);
        s += 0.3;
      });
    }
    t.add(() => {
      m.burst(browser.x, browser.y, browser.H + 40, o.color, o.color === 'green' ? 10 : 18);
      k.readout('THE ACTION', o.value, o.sub, o.color);
    }, s);
    return s + 0.6;
  }

  /* ---------- what each chapter shows ---------- */
  function scene(t: gsap.core.Timeline) {
    const show = (...ps: Prism[]) => m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99));
    show(plinth, bot, browser);
    m.drawTrace(t, 0.6, true, tb);
    m.fade(t, 0.5, true, ...CARDS.filter((p) => p.alpha < 0.99));
  }
  const fresh = () => {
    setPage();
    setChecks([], false);
    chkH.textContent = 'BEFORE IT ACTS, IT CHECKS';
    hear();
  };

  /* ---------- your turn ---------- */
  const you = { a: 'click' as Act, obs: 'none' as Obs, force: false };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'The page',
      title: 'An action does what a user does',
      body: '<p>Your <b>test</b> drives a <b>browser</b>. The page has a search box, a sort dropdown, a checkbox, a file input, a Login button and two drag boxes.</p><p>Every action <b>finds</b> its element, <b>waits</b> until it is ready, <b>scrolls</b> to it, then <b>acts</b>. The page only sees the DOM events it fires.</p>',
      enter: fresh,
      build(t) {
        m.fold(t, 0, HOME);
        scene(t);
        noteAt(k, m, t, 3, [browser.x, browser.y, 20], [60, 95], ['the page only hears', 'DOM events'], 'cyan');
      },
    },
    {
      mark: 'Click',
      title: 'click(): four checks, then the mouse',
      body: '<p><code>click()</code> waits until the button is <b>visible</b>, <b>stable</b>, <b>receives events</b> (nothing covers it) and <b>enabled</b>. Then it moves the mouse, presses and releases.</p><p>A cookie banner covers the button: it keeps retrying until the 30 s test timeout. <code>{ force: true }</code> would click through it, and hide a bug a real user hits.</p>',
      enter: fresh,
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const end = act(t, 1.2, 'click');
        act(t, end + 1.2, 'click', 'banner');
      },
    },
    {
      mark: 'Typing',
      title: 'fill() pastes, pressSequentially() types',
      body: "<p><code>fill('lap')</code> focuses the box and sets the whole value in one <b>input</b> event. Use it by default.</p><p><code>pressSequentially('lap')</code> sends <b>keydown, keypress, input, keyup</b> for every key. A search box that suggests only on key presses needs it.</p>",
      enter: fresh,
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const end = act(t, 1.2, 'fill');
        const end2 = act(t, end + 1.2, 'type');
        noteAt(k, m, t, end2 - 0.4, () => m.planePt(pg, 276, 90), { x: 780, y: 190 }, ['suggestions appear', 'only on real keys'], 'green');
      },
    },
    {
      mark: 'Pick & tick',
      title: 'check(), selectOption(), setInputFiles()',
      body: "<p><code>check()</code> clicks, then <b>verifies</b> the box really is ticked. A plain <code>click()</code> does not.</p><p><code>selectOption('lohi')</code> picks from a real <code>&lt;select&gt;</code> and fires <b>input</b> and <b>change</b>. <code>setInputFiles()</code> attaches a file with no checks and no file picker, even on a hidden input.</p>",
      enter: fresh,
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const e1 = act(t, 1.2, 'check');
        const e2 = act(t, e1 + 1, 'select');
        act(t, e2 + 1, 'upload');
      },
    },
    {
      mark: 'Hover & drag',
      title: 'hover() and dragTo()',
      body: '<p><code>hover()</code> moves the mouse over the element: <b>pointerover</b>, <b>mouseover</b>, <b>mousemove</b>. Menus that open on hover need it first.</p><p><code>boxA.dragTo(boxB)</code> presses on A, moves to B and lets go. On the-internet <code>/drag_and_drop</code> the boxes swap: that swap is what you assert.</p>',
      enter: fresh,
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const end = act(t, 1.2, 'hover');
        act(t, end + 1, 'drag');
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: act on the page',
      body: '<p>Pick an action, put something in its way, then <b>run</b> it.</p><p>Find an obstacle that stops <code>click()</code> but not <code>fill()</code>, and see what <code>force: true</code> really buys you.</p>',
      enter: () => {
        Object.assign(you, { a: 'click', obs: 'none', force: false });
        fresh();
      },
      try: () =>
        seg('act', 'Action', [['click', 'click()'], ['fill', 'fill()'], ['type', 'pressSequentially()'], ['check', 'check()'], ['select', 'selectOption()']], you.a) +
        seg('obs', 'Obstacle', [['none', 'Nothing'], ['banner', 'Cookie banner'], ['disabled', 'Disabled']], you.obs) +
        toggle('force', '{ force: true }', you.force) +
        button('go', 'Run the action', 'primary'),
      onTry() {
        k.ui.seg('act', (v) => (you.a = v as Act));
        k.ui.seg('obs', (v) => (you.obs = v as Obs));
        k.ui.toggle('force', (on) => (you.force = on));
        k.ui.click('go', () => {
          k.finishBuild();
          k.readout();
          k.rerun('act', (t) => {
            act(t, 0.2, you.a, you.obs, you.force);
          });
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      fresh();
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of a Playwright test acting on a page: each action runs its actionability checks, then fires the DOM events the page hears, for click, fill, pressSequentially, check, selectOption, setInputFiles, hover and dragTo.',
  titleBlock: { title: 'WHAT AN ACTION REALLY DOES', drawing: 'QA-PG-17 · ACTIONS', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
