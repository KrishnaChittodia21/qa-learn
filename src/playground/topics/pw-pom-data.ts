// Page objects and test data playground, "Fix it once" as a model. A column of spec files (left) tests the SauceDemo
// app (right). Without page objects every spec carries its own copy of the selectors, so when the app renames one
// data-test value, every spec that copied it breaks. With page objects (LoginPage, InventoryPage, CartPage, centre)
// specs call intent methods and only the page object knows the locator: the same rename breaks one file. Fixtures
// (fixtures/pages.ts) hand each test its page objects ready-made, and the test-data chapter shows shared data colliding
// across parallel workers on a shared Restful Booker server, then unique data found by id and deleted in teardown.
// The last chapter hands over the spec count, the style and the renamed locator.
import { button, seg, slider } from '../engine/controls';
import type { Pose, Prism, Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, readable, shower, txt } from '../kit/iso-found';

const HOME: Pose = { az: 0.45, el: 0.62, zoom: 0.82, fx: 0, fy: 10 };

/* ---------- the suite and its locators (the lesson's names) ---------- */
type Style = 'raw' | 'pom';
type PageId = 'login' | 'inv' | 'cart';
type Loc = 'username' | 'title' | 'item';
const PAGE_IDS: PageId[] = ['login', 'inv', 'cart'];
const PAGE_NAMES = ['LoginPage', 'InventoryPage', 'CartPage'];
const LOC: Record<Loc, { page: PageId; from: string; to: string }> = {
  username: { page: 'login', from: 'username', to: 'user-name' },
  title: { page: 'inv', from: 'title', to: 'page-title' },
  item: { page: 'cart', from: 'inventory-item-name', to: 'item-name' },
};
// every spec logs in first; the rest also use the products page and some the cart
const SPECS: { name: string; uses: PageId[] }[] = [
  { name: 'LOGIN.SPEC', uses: ['login'] },
  { name: 'LOCKED-OUT.SPEC', uses: ['login'] },
  { name: 'SORT.SPEC', uses: ['login', 'inv'] },
  { name: 'ADD-TO-CART.SPEC', uses: ['login', 'inv', 'cart'] },
  { name: 'BADGE.SPEC', uses: ['login', 'inv'] },
  { name: 'REMOVE.SPEC', uses: ['login', 'inv', 'cart'] },
  { name: 'CHECKOUT.SPEC', uses: ['login', 'inv', 'cart'] },
  { name: 'LOGOUT.SPEC', uses: ['login', 'inv'] },
];
/** indices of the first `n` specs that touch the renamed locator */
const users = (n: number, loc: Loc) => SPECS.slice(0, n).flatMap((s, i) => (s.uses.includes(LOC[loc].page) ? [i] : []));
/** copies in every spec: one file per user; page objects: the one page that owns it (none if no spec uses it) */
const filesToFix = (n: number, style: Style, loc: Loc) => (style === 'raw' ? users(n, loc).length : Math.min(1, users(n, loc).length));
console.assert(filesToFix(8, 'raw', 'username') === 8 && filesToFix(8, 'raw', 'title') === 6 && filesToFix(8, 'raw', 'item') === 3, 'raw: one file per spec that copied it');
console.assert((Object.keys(LOC) as Loc[]).every((l) => filesToFix(8, 'pom', l) === 1) && filesToFix(2, 'pom', 'title') === 0, 'pom: one file, or none if unused');

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = m.roof;
  const show = shower(m);

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: 0, y: 0, w: 1000, d: 560, label: 'A SUITE TESTING SAUCEDEMO' });
  const SP: Prism[] = SPECS.map((s, i) =>
    m.box({ x: -390, y: -210 + i * 60, w: 64, d: 34, h: 22, label: s.name, labelAt: 'side', ...(i === 0 ? { spec: 'A SPEC FILE: one test file. It drives the app and checks what it shows.' } : {}) }),
  );
  const PG: Prism[] = PAGE_IDS.map((_, i) =>
    m.box({
      x: -30,
      y: -140 + i * 140,
      w: 90,
      d: 60,
      h: 46,
      label: PAGE_NAMES[i].toUpperCase(),
      sub: ['PAGES/LOGINPAGE.TS', 'PAGES/INVENTORYPAGE.TS', 'PAGES/CARTPAGE.TS'][i],
      tone: 'cyan',
      ...(i === 0 ? { spec: 'A PAGE OBJECT: a plain class that holds one page’s locators and intent methods like login(user, pass). Specs never see a selector.' } : {}),
    }),
  );
  const app = m.box({ x: 330, y: -60, w: 110, d: 90, h: 80, look: 'pc', label: 'SAUCEDEMO', sub: 'THE APP UNDER TEST', tone: 'blue', spec: 'SAUCEDEMO: the shop under test. Every element has a data-test attribute, like data-test="username".' });
  const fixt = m.box({ x: -210, y: 0, w: 50, d: 200, h: 26, labelAt: 'front', label: 'FIXTURES/PAGES.TS', tone: 'amber', spec: 'FIXTURES: test.extend() builds each page object, logs in if asked, and hands it to the test that asks for it.' });
  const booker = m.box({ x: 330, y: 170, w: 90, d: 70, h: 50, label: 'RESTFUL BOOKER', sub: 'SHARED API SERVER', spec: 'RESTFUL BOOKER: one booking API that every parallel worker shares. Tests that reuse the same data trip over each other.' });

  /* ---------- a code card above the app ---------- */
  const cd = card(k, m, { x: app.x, y: app.y, z: app.H + 120, w: 380, h: 104, face: 'full', centred: true, spec: 'THE CODE: what changed, and what the specs or page objects say.' });
  const head = txt(k, cd.g, 14, 22, '', 'tpg-lbl-s');
  const rows = [0, 1, 2].map((i) => txt(k, cd.g, 14, 46 + i * 22, '', 'tpg-lbl'));
  readable(cd, 13);
  function setCard(h: string, rs: [string, Color | ''][]) {
    head.textContent = h;
    rows.forEach((r, i) => {
      r.textContent = rs[i]?.[0] ?? '';
      r.style.fill = rs[i]?.[1] ? `var(--${rs[i][1]})` : '';
    });
  }

  /* ---------- helpers ---------- */
  function tag(text: string, at: [number, number, number], c: Color, life = 1.6) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  const leg = (route: Way[], c: Color, size?: number) => m.send(route, c, { speed: 520, size });
  /** every part back to its own colour */
  function calm() {
    SP.forEach((s) => m.tone(s, ''));
    PG.forEach((p) => m.tone(p, 'cyan'));
    m.tone(app, 'blue');
    m.tone(booker, '');
  }
  const pageOf = (s: number) => PG[PAGE_IDS.indexOf(SPECS[s].uses[SPECS[s].uses.length - 1])];
  /** one pass of the first `n` specs: straight to the app (copies) or through their page object */
  function runSpecs(t: gsap.core.Timeline, at: number, n: number, style: Style, c: Color = style === 'raw' ? 'amber' : 'cyan') {
    for (let i = 0; i < n; i++) t.add(() => leg(style === 'raw' ? [R(SP[i]), R(app)] : [R(SP[i]), R(pageOf(i))], c, 3.6), at + i * 0.08);
    if (style === 'pom') t.add(() => PG.forEach((p) => leg([R(p), R(app)], 'blue')), at + 0.5);
  }

  /**
   * One rename on timeline `t` from `at`: the suite runs green, the app renames locator `loc`, the suite runs again and
   * every spec that hits it fails, then the fix: one file per copy (raw) or the one page object (pom). Returns the end.
   */
  function rename(t: gsap.core.Timeline, at: number, n: number, style: Style, loc: Loc) {
    const L = LOC[loc];
    const owner = PG[PAGE_IDS.indexOf(L.page)];
    const hit = users(n, loc);
    const files = filesToFix(n, style, loc);
    t.add(() => setCard('SAUCEDEMO RENAMES A LOCATOR', [[`data-test="${L.from}"`, ''], [`→ data-test="${L.to}"`, 'amber'], [style === 'raw' ? `copied into ${hit.length} spec files` : `known only to ${PAGE_NAMES[PAGE_IDS.indexOf(L.page)]}`, style === 'raw' ? 'rose' : 'cyan']]), at);
    t.add(() => m.burst(app.x, app.y, app.H + 30, 'amber', 14), at + 0.2);
    runSpecs(t, at + 0.6, n, style);
    const fail = at + 1.5;
    t.add(() => {
      hit.forEach((i) => m.tone(SP[i], 'rose'));
      if (style === 'pom' && hit.length) m.tone(owner, 'rose');
      tag(`${hit.length} OF ${n} TESTS FAIL`, [app.x, app.y, app.H + 30], hit.length ? 'rose' : 'green', 1.8);
    }, fail);
    const fixed = style === 'raw' ? hit.map((i) => SP[i]) : hit.length ? [owner] : [];
    fixed.forEach((p, j) => t.add(() => m.tone(p, 'amber'), fail + 0.8 + j * 0.25));
    const done = fail + 0.9 + fixed.length * 0.25;
    t.add(() => {
      hit.forEach((i) => m.tone(SP[i], ''));
      if (style === 'pom') m.tone(owner, 'cyan');
      fixed.forEach((p) => m.burst(p.x, p.y, p.H, 'green', 8));
      const big = style === 'raw' && files > 1;
      const sub = !hit.length ? 'NO SPEC USES IT' : style === 'raw' ? `${hit.length} SPECS COPIED data-test="${L.from}"` : `${hit.length} SPECS CALL ONE PAGE OBJECT`;
      k.readout('FILES TO FIX', String(files), sub, big ? 'rose' : 'green');
    }, done);
    runSpecs(t, done + 0.3, n, style, 'green');
    return done + 1.2;
  }

  /* ---------- what each chapter shows ---------- */
  function scene(t: gsap.core.Timeline, o: { n?: number; pages?: boolean; fixtures?: boolean; data?: boolean } = {}) {
    const n = o.n ?? SPECS.length;
    show(t, true, plinth, app, ...SP.slice(0, n));
    show(t, false, ...SP.slice(n));
    show(t, !!o.pages, ...PG);
    show(t, !!o.fixtures, fixt);
    show(t, !!o.data, booker);
    m.fade(t, 0.5, true, cd);
    t.add(calm, 0);
  }
  function enter() {
    calm();
    setCard('', []);
  }

  /* ---------- your turn ---------- */
  const you = { n: 8, style: 'raw' as Style, loc: 'username' as Loc };
  const place = () => {
    m.toggle(true, ...SP.slice(0, you.n));
    m.toggle(false, ...SP.slice(you.n));
    m.toggle(you.style === 'pom', ...PG);
  };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Copies',
      title: 'Without page objects, every spec has its own selectors',
      body: '<p>Eight spec files test <b>SauceDemo</b>. Each one logs in, and each one types the selectors itself: <code>page.locator(\'[data-test="username"]\')</code>.</p><p>It works. But the same selector now lives in eight files.</p>',
      enter,
      build(t) {
        m.fold(t, 0, HOME);
        scene(t);
        t.add(() => setCard('IN EVERY SPEC FILE', [['[data-test="username"]', 'amber'], ['[data-test="password"]', 'amber'], ['copied 8 times', '']]), 1.6);
        runSpecs(t, 2.2, 8, 'raw');
        noteAt(k, m, t, 3.2, [SP[0].x, SP[0].y, 30], [160, -20], ['each spec talks to the app', 'with its own copy'], 'amber');
      },
    },
    {
      mark: 'Rename',
      title: 'The app renames one locator',
      body: '<p>A developer renames <code>data-test="username"</code> to <code>"user-name"</code>. The app still works for people.</p><p>Every spec logs in, so <b>every</b> spec fails, and you fix the same line in <b>8 files</b>.</p>',
      enter,
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        rename(t, 1.2, 8, 'raw', 'username');
      },
    },
    {
      mark: 'Page objects',
      title: 'Page objects: fix it once',
      body: '<p>Now specs call intent methods: <code>loginPage.login(user, pass)</code>. Only <b>LoginPage</b> knows the locators.</p><p>The same rename breaks the same 8 tests, but the fix is <b>1 file</b>. All 8 go green again.</p>',
      enter,
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, { pages: true });
        t.add(() => setCard('TESTS/LOGIN.SPEC.TS', [["await loginPage.login('standard_user',", 'cyan'], ["  'secret_sauce');", 'cyan'], ['no selector in the spec', '']]), 1);
        runSpecs(t, 1.4, 8, 'pom');
        rename(t, 3, 8, 'pom', 'username');
      },
    },
    {
      mark: 'Fixtures',
      title: 'Fixtures hand each test its page objects',
      body: '<p>Writing <code>new LoginPage(page)</code> in every test is repetitive. <code>fixtures/pages.ts</code> extends <code>test</code> with one fixture per page object.</p><p>A test just asks: <code>async ({ inventoryPage, cartPage })</code>. <code>inventoryPage</code> even logs in first.</p>',
      enter,
      build(t) {
        m.pose(t, 0, { ...HOME, fx: -80 });
        scene(t, { pages: true, fixtures: true });
        t.add(() => setCard('TESTS/CART/ADD-TO-CART.SPEC.TS', [["import { test } from '../../fixtures/pages';", 'amber'], ['async ({ inventoryPage, cartPage }) =>', 'cyan'], ['no new …Page(page) here', '']]), 1);
        t.add(() => PG.forEach((p) => leg([R(p), R(fixt)], 'cyan', 3.6)), 1.6);
        for (let i = 0; i < 8; i++) t.add(() => leg([R(fixt), R(SP[i])], 'amber', 3.6), 2.3 + i * 0.1);
        t.add(() => k.readout('new LoginPage(page)', 'IN 0 SPECS', 'FIXTURES/PAGES.TS BUILDS EVERY PAGE OBJECT', 'green'), 3.4);
        noteAt(k, m, t, 3.6, [fixt.x, fixt.y + 100, 26], [-60, 110], ['one place to change', 'how pages are prepared'], 'amber');
      },
    },
    {
      mark: 'Test data',
      title: 'Shared data collides, unique data does not',
      body: '<p>Two workers run in parallel against one <b>Restful Booker</b> server. Both create “Jim Brown” from the same JSON file, then look up “the first booking”: one sees the other’s change. <b>Expected Jim, got Sally.</b></p><p>Fix: a factory makes unique data per test (<code>qa-x8K2pQ1z</code>), the test finds it <b>by id</b>, and fixture teardown deletes it, even on failure.</p>',
      enter,
      build(t) {
        m.pose(t, 0, { ...HOME, fy: 60 });
        scene(t, { data: true });
        const [a, b] = [SP[3], SP[6]];
        const shared = (s: Prism, c: Color, when: number) => t.add(() => leg([R(s), R(booker)], c), when);
        t.add(() => setCard('SHARED BOOKING.JSON', [['#101  JIM BROWN', ''], ['#102  JIM BROWN', ''], ['', '']]), 1.2);
        shared(a, 'amber', 1.2);
        shared(b, 'amber', 1.3);
        t.add(() => setCard('WORKER 1 RENAMES ITS BOOKING', [['#101  SALLY BROWN', 'amber'], ['#102  JIM BROWN', ''], ['worker 2 reads “the first”…', '']]), 2.2);
        shared(b, 'cyan', 2.8);
        t.add(() => {
          m.tone(b, 'rose');
          tag('EXPECTED JIM, GOT SALLY', [b.x, b.y, 50], 'rose', 2);
        }, 3.4);
        t.add(() => {
          m.tone(b, '');
          setCard('UNIQUE DATA PER TEST · FACTORY', [['#103  qa-x8K2pQ1z', 'green'], ['#104  qa-R4mT7wLc', 'green'], ['each test reads its own id', '']]);
        }, 5);
        shared(a, 'green', 5);
        shared(b, 'green', 5.1);
        t.add(() => setCard('FIXTURE TEARDOWN · DELETE /booking/:id', [['#103  deleted · 201', ''], ['#104  deleted · 201', ''], ['nothing left behind', 'green']]), 6.4);
        t.add(() => k.readout('LEFTOVER BOOKINGS', '0', 'UNIQUE DATA · FOUND BY ID · DELETED IN TEARDOWN', 'green'), 6.6);
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: rename a locator',
      body: '<p>Pick how many specs, how they are written, and which locator the app renames. Then <b>run</b> it.</p><p>Find a locator only some specs use, and a suite size where no spec uses it at all.</p>',
      enter: () => {
        Object.assign(you, { n: 8, style: 'raw', loc: 'username' });
        enter();
      },
      try: () =>
        slider('n', 'Spec files', 2, 8, you.n, '') +
        seg('style', 'How specs find elements', [['raw', 'Selectors in every spec'], ['pom', 'Page objects']], you.style) +
        seg('loc', 'Locator the app renames', [['username', 'username'], ['title', 'title'], ['item', 'item-name']], you.loc) +
        button('go', 'Rename it', 'primary'),
      onTry() {
        k.ui.bind('n', '', (v) => {
          you.n = v;
          k.finishBuild();
          place();
        });
        k.ui.seg('style', (v) => {
          you.style = v as Style;
          k.finishBuild();
          place();
        });
        k.ui.seg('loc', (v) => (you.loc = v as Loc));
        k.ui.click('go', () => {
          k.finishBuild();
          k.readout();
          place();
          k.rerun('rename', (t) => {
            t.add(calm, 0);
            rename(t, 0.3, you.n, you.style, you.loc);
          });
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        t.add(() => setCard('YOUR SUITE', [['8 spec files · selectors in each', ''], ['press Rename it', ''], ['', '']]), 0.6);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      enter();
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of a Playwright suite testing SauceDemo: when the app renames a locator, copied selectors break every spec, while page objects and fixtures make it a one-file fix, and unique test data stops parallel tests colliding.',
  titleBlock: { title: 'FIX IT ONCE', drawing: 'QA-PG-14 · PAGE OBJECTS', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
