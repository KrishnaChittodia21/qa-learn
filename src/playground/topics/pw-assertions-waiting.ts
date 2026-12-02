// Assertions and waiting playground, "Wait for the page, not the clock" as a model. A Playwright test (robot, left)
// drives a browser (centre) whose page, the-internet's dynamic loading demo, hangs on a card above it: a START button
// and a status line. The page asks a slow API server (right) before it is ready. The chapters race the test against
// the page: a one-time read (isVisible) fails, a hard wait is slow or flaky, click() auto-waits through its
// actionability checks, and a web-first expect keeps looking until its 5 s timeout. The last chapter hands over the race.
import { button, seg, slider } from '../engine/controls';
import type { Plane, Pose, Prism, Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, paint, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: 0.5, el: 0.6, zoom: 0.9, fx: 0, fy: 0 };
const CHECKS = ['VISIBLE', 'STABLE', 'RECEIVES EVENTS', 'ENABLED'];
type Mode = 'once' | 'hard' | 'web';
type Page = 'blank' | 'off' | 'start' | 'loading' | 'hello';

function setup(k: Kit) {
  const { clock, mk } = k;
  const m = k.iso(HOME);
  const R = m.roof;

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: 0, y: 0, w: 1000, d: 440, label: 'A TEST RACING A SLOW PAGE' });
  const bot = m.box({ x: -340, y: 40, w: 60, d: 40, h: 70, look: 'robot', labelAt: 'side', label: 'PLAYWRIGHT TEST', sub: 'YOUR SPEC FILE', tone: 'cyan', spec: 'PLAYWRIGHT TEST: your spec. It tells the browser what to do and checks what the page shows.' });
  const browser = m.box({ x: 0, y: 40, w: 70, d: 50, h: 60, label: 'BROWSER', sub: 'THE PAGE UNDER TEST', tone: 'blue', spec: 'BROWSER: shows the page. The page is not ready the moment it opens: it waits for the API first.' });
  const api = m.box({ x: 330, y: -30, w: 80, d: 70, h: 100, label: 'API SERVER', sub: 'SLOW TO ANSWER', spec: 'API SERVER: the page asks it for data. Until it answers, the page shows a spinner.' });
  const TR = { tb: m.trace([[-305, 40], [-36, 40]]), ba: m.trace([[36, 40], [330, 40], [330, 6]]) };
  const toPage: Way[] = [R(bot), ...m.run(TR.tb), R(browser)];
  const toApi: Way[] = [R(browser), ...m.run(TR.ba), R(api)];
  const rev = (w: Way[]) => [...w].reverse();

  /* ---------- the page, on a card above the browser ---------- */
  const pg = card(k, m, { x: browser.x, y: browser.y, z: browser.H + 130, w: 210, h: 116, face: 'full', centred: true });
  txt(k, pg.g, 12, 20, 'DYNAMIC LOADING · EXAMPLE 1', 'tpg-lbl-s');
  const btnR = mk('rect', { x: 12, y: 32, width: 84, height: 28, rx: 4, class: 'tpg-ink' }, pg.g);
  const btnT = txt(k, pg.g, 54, 51, 'START', 'tpg-lbl', 'middle');
  const status = txt(k, pg.g, 12, 86, '', 'tpg-lbl');
  const bar = mk('rect', { x: 12, y: 96, width: 0, height: 6, rx: 3 }, pg.g);
  bar.style.fill = 'var(--cyan)';
  function setPage(s: Page) {
    const on = s !== 'blank';
    [btnR, btnT].forEach((e) => (e.style.display = on ? '' : 'none'));
    btnR.style.stroke = s === 'off' ? 'var(--pen-3)' : 'var(--green)';
    paint(btnT, s === 'off' ? '' : 'green');
    btnT.style.opacity = s === 'off' ? '0.45' : '1';
    status.textContent = s === 'blank' ? '· · ·' : s === 'off' ? 'BUTTON DISABLED' : s === 'loading' ? 'LOADING…' : s === 'hello' ? 'HELLO WORLD!' : '';
    paint(status, s === 'hello' ? 'green' : '');
    bar.style.display = s === 'loading' ? '' : 'none';
    if (s !== 'loading') bar.setAttribute('width', '0');
  }

  /* ---------- the actionability checklist, on a card above the test ---------- */
  const chk = card(k, m, { x: bot.x - 120, y: bot.y + 110, z: bot.H + 110, w: 252, h: 120, face: 'full', centred: true });
  txt(k, chk.g, 12, 20, 'BEFORE A CLICK, IT CHECKS', 'tpg-lbl-s');
  const rows = CHECKS.map((c, i) => txt(k, chk.g, 12, 44 + i * 20, `○  ${c}`, 'tpg-lbl'));
  const tick = (n: number) =>
    rows.forEach((r, i) => {
      r.textContent = `${i < n ? '✓' : '○'}  ${CHECKS[i]}`;
      paint(r, i < n ? 'green' : '');
    });
  const CARDS: Plane[] = [pg, chk];
  CARDS.forEach((c) => readable(c));

  /* ---------- helpers ---------- */
  function tag(text: string, at: [number, number, number], c: Color, life = 1.6) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  const ABOVE_BOT: [number, number, number] = [bot.x + 40, bot.y + 60, 30];
  const routeLen = (r: Way[]) => r.slice(1).reduce((d, p, i) => d + Math.hypot(p[0] - r[i][0], p[1] - r[i][1], p[2] - r[i][2]), 0);
  const leg = (route: Way[], c: Color, dur: number, size?: number) => m.send(route, c, { speed: routeLen(route) / dur, size });

  /**
   * One race on timeline `t` from `at`: the test clicks START, the page shows LOADING… for `need` seconds (it waits for
   * the API), then HELLO WORLD!. The test then reads the text: once right away (`once`), once after a hard wait of
   * `hard` s (`hard`), or again and again until `timeout` s run out (`web`). Returns when it ends.
   */
  function race(t: gsap.core.Timeline, at: number, need: number, mode: Mode, hard = 0, timeout = 5) {
    const hop = Math.max(0.01, Math.min(0.35, need / 2));
    t.add(() => (setPage('start'), tag("click('Start')", ABOVE_BOT, 'cyan', 1), leg(toPage, 'cyan', 0.3)), at);
    t.add(() => (setPage('loading'), leg(toApi, 'blue', hop)), at + 0.3);
    t.fromTo(bar, { attr: { width: 0 } }, { attr: { width: 186 }, duration: Math.max(0.01, need), ease: 'none' }, at + 0.3);
    t.add(() => leg(rev(toApi), 'amber', hop), at + 0.3 + need - hop);
    const ready = at + 0.3 + need;
    t.add(() => (setPage('hello'), m.burst(browser.x, browser.y, browser.H + 40, 'green', 10)), ready);
    const start = at + 0.4;
    let check: number;
    let pass: boolean;
    if (mode === 'web') {
      check = Math.min(Math.max(ready, start), start + timeout);
      pass = ready <= start + timeout;
      for (let s = start; s < check; s += 0.3) t.add(() => leg(toPage, 'cyan', 0.25, 3), s);
      t.add(() => tag(`expect(…).toHaveText() · up to ${timeout} s`, ABOVE_BOT, 'cyan', Math.max(1, check - start)), start);
    } else {
      check = start + (mode === 'hard' ? hard : 0);
      pass = ready <= check;
      if (mode === 'hard') t.add(() => tag(`waitForTimeout(${Math.round(hard * 1000)})`, ABOVE_BOT, 'amber', Math.max(0.6, hard)), start);
      t.add(() => (tag('textContent() · reads once', ABOVE_BOT, 'amber', 1), leg(toPage, 'amber', 0.25)), check);
    }
    const wasted = mode === 'hard' && pass ? check - ready : 0;
    t.add(() => {
      m.burst(bot.x, bot.y, bot.H, pass ? 'green' : 'rose', pass ? 12 : 20);
      tag(pass ? 'PASSED' : mode === 'web' ? `TIMEOUT ${timeout * 1000}MS EXCEEDED` : 'SAW “LOADING…” · FAILED', [bot.x, bot.y, bot.H + 40], pass ? 'green' : 'rose', 2.2);
      const when = `CHECKED AT ${(check - at).toFixed(1)} S`;
      const sub = !pass ? `PAGE NEEDED ${need.toFixed(1)} S` : wasted > 0.05 ? `${when} · ${wasted.toFixed(1)} S WAITED FOR NOTHING` : `${when} · THE MOMENT IT WAS READY`;
      k.readout('THE TEST', pass ? 'PASSED' : 'FAILED', sub, pass ? (wasted > 0.05 ? 'amber' : 'green') : 'rose');
    }, check + 0.3);
    return check + 0.6;
  }

  /* ---------- what each chapter shows ---------- */
  function scene(t: gsap.core.Timeline, checklist = false) {
    const show = (on: boolean, ...ps: Prism[]) => (on ? m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, 0, ...ps.filter((o) => o.alpha > 0.01)));
    show(true, plinth, bot, browser, api);
    m.drawTrace(t, 0.6, true, TR.tb, TR.ba);
    const on = checklist ? CARDS : [pg];
    m.fade(t, 0, false, ...CARDS.filter((p) => !on.includes(p) && p.alpha > 0.01));
    m.fade(t, 0.5, true, ...on.filter((p) => p.alpha < 0.99));
    t.add(() => tick(0), 0);
  }

  /* ---------- your turn ---------- */
  const you = { need: 2, mode: 'web' as Mode, hard: 1, timeout: 5 };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'The race',
      title: 'The page is not ready when it opens',
      body: '<p>The page asks the <b>API server</b> for data first. Until the answer comes back, its <b>START</b> button is greyed out.</p><p>A person just waits. A test that acts too early clicks or reads the wrong thing, and fails.</p>',
      enter: () => setPage('blank'),
      build(t) {
        m.fold(t, 0, HOME);
        scene(t);
        t.add(() => (setPage('off'), leg(toApi, 'blue', 0.5)), 2.4);
        t.add(() => leg(rev(toApi), 'amber', 0.5), 3.6);
        t.add(() => (setPage('start'), m.burst(browser.x, browser.y, browser.H + 40, 'green', 10)), 4.1);
        noteAt(k, m, t, 4.3, [api.x + 40, api.y + 35, 60], [-130, 140], ['the page waits for the API', 'the test has to wait for the page'], 'amber');
      },
    },
    {
      mark: 'Read once',
      title: 'Reading once: the isVisible trap',
      body: '<p><code>textContent()</code> and <code>isVisible()</code> look at the page <b>once</b> and answer at once. They never wait.</p><p>Right after the click the page still says <b>LOADING…</b>, so the check fails, even though the page works.</p>',
      enter: () => setPage('start'),
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        race(t, 1.2, 2, 'once');
        noteAt(k, m, t, 2.2, [bot.x, bot.y, bot.H], [-20, 150], ['read too early:', 'it saw LOADING…'], 'rose');
      },
    },
    {
      mark: 'Hard wait',
      title: 'Hard waits: too slow, or not slow enough',
      body: '<p><code>waitForTimeout(3000)</code> sleeps for a fixed time, then reads once. If the page needed 2 s, you <b>wasted</b> 1 s. If it needed 4 s, the test <b>fails</b>.</p><p>The same test passes on your laptop and fails in CI. That is a flaky test.</p>',
      enter: () => setPage('start'),
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const end = race(t, 1.2, 2, 'hard', 3);
        t.add(() => setPage('start'), end + 0.8);
        race(t, end + 1.2, 4, 'hard', 3);
      },
    },
    {
      mark: 'Auto-wait',
      title: 'Auto-waiting: click() checks first',
      body: '<p><code>click()</code> waits for the button itself. Before it clicks, it checks the button is <b>visible</b>, <b>stable</b>, <b>receives events</b> (nothing covers it) and <b>enabled</b>, and checks again until all four pass.</p><p>No sleep needed. It clicks the moment the button is ready.</p>',
      enter: () => setPage('blank'),
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -60 });
        scene(t, true);
        t.add(() => (setPage('off'), leg(toApi, 'blue', 0.5), tag("click('Start')", ABOVE_BOT, 'cyan', 2.6)), 1.4);
        for (let s = 1.5; s < 3.9; s += 0.3) t.add(() => leg(toPage, 'cyan', 0.25, 3), s);
        t.add(() => tick(2), 1.9);
        t.add(() => tick(3), 2.3);
        t.add(() => leg(rev(toApi), 'amber', 0.5), 3.4);
        t.add(() => (setPage('start'), tick(4)), 3.9);
        t.add(() => (leg(toPage, 'green', 0.3), m.burst(browser.x, browser.y, browser.H + 40, 'green', 14)), 4);
        t.add(() => k.readout('THE CLICK', 'CLICKED AT 2.5 S', 'THE MOMENT ALL FOUR CHECKS PASSED · NO SLEEP', 'green'), 4.3);
        noteAt(k, m, t, 4.5, [bot.x + 30, bot.y, bot.H + 20], [60, 150], ['no time limit of its own:', 'the 30 s test timeout stops it'], 'cyan');
      },
    },
    {
      mark: 'Web-first',
      title: 'Web-first assertions keep looking',
      body: '<p><code>await expect(locator).toHaveText(…)</code> checks again and again until it passes or its <b>5 s</b> run out.</p><p>Page needs 2 s: it passes at 2 s. Page needs 7 s: it fails at 5 s. Give that one check more time: <code>{ timeout: 10_000 }</code>.</p>',
      enter: () => setPage('start'),
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const end = race(t, 1.2, 2, 'web');
        t.add(() => setPage('start'), end + 0.8);
        race(t, end + 1.2, 7, 'web');
      },
    },
    {
      mark: 'Your race',
      title: 'Your turn: race the page',
      body: '<p>Set how long the page needs, pick how the test checks, then <b>run</b> it.</p><p>Find a setting where the hard wait passes but wastes time, and one where only the web-first check passes.</p>',
      enter: () => {
        Object.assign(you, { need: 2, mode: 'web', hard: 1, timeout: 5 });
        setPage('start');
      },
      try: () =>
        slider('need', 'Page needs', 0, 80, you.need * 10, '') +
        seg('mode', 'How the test checks', [['once', 'Read once'], ['hard', 'Hard wait'], ['web', 'Web-first expect']], you.mode) +
        slider('hard', 'Hard wait', 0, 50, you.hard * 10, '') +
        slider('to', 'Expect timeout', 1, 10, you.timeout, '') +
        button('go', 'Run the test', 'primary'),
      onTry() {
        const sec = (v: number) => `${(v / 10).toFixed(1)} s`;
        k.ui.bind('need', '', (v) => (you.need = v / 10), sec);
        k.ui.bind('hard', '', (v) => (you.hard = v / 10), sec);
        k.ui.bind('to', '', (v) => (you.timeout = v), (v) => `${v} s`);
        k.ui.seg('mode', (v) => (you.mode = v as Mode));
        k.ui.click('go', () => {
          k.finishBuild();
          k.readout();
          k.rerun('race', (t) => {
            t.add(() => setPage('start'), 0);
            race(t, 0.2, you.need, you.mode, you.hard, you.timeout);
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
      setPage('blank');
      tick(0);
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of a Playwright test racing a slow page: reading once fails, a hard wait is slow or flaky, click() auto-waits through its checks, and a web-first expect keeps looking until its timeout.',
  titleBlock: { title: 'WAIT FOR THE PAGE, NOT THE CLOCK', drawing: 'QA-PG-02 · AUTO-WAITING', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
