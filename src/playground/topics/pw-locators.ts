// Locators playground, "Find the right element" as a model. A shop page lies flat on the plinth as a mock-up: a
// header, a login form (two text boxes and a Log in button), two product cards with an "Add to cart" button each, and a
// footer. Plain divs are drawn on the floor; elements with a role stand up, labelled with role and accessible name. A
// card floats beside the page with the locator code. Running a locator shoots beams at what it matches: exactly one
// lights green, two or more amber (strict mode violation), none rose. Later chapters scope with filter(), move the
// layout under a CSS nth-child path, and walk the priority list. The last chapter hands over the locator.
import { gsap } from 'gsap';
import { button, seg, toggle } from '../engine/controls';
import type { Plane, Pose, Prism, Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, paint, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: 0.12, el: 0.95, zoom: 0.95, fx: 130, fy: -90, cx: 600, cy: 350 };
/** how far the rows below the header slide forward when the designer adds the promo banner */
const SHIFT = 90;

type Id = 'email' | 'password' | 'login' | 'add1' | 'add2' | 'help' | 'shop' | 'card1' | 'card2';
type Row = 'top' | 'promo' | 'form' | 'prod' | 'foot';
type El = { id: Id; role: string; name: string; x: number; y: number; row: Row; spec: string };

// the elements a locator can find; cards are drawn on the floor (a div with a test id), the rest stand up
const ELS: El[] = [
  { id: 'email', role: 'textbox', name: 'Email', x: -100, y: -175, row: 'form', spec: 'TEXTBOX "Email": an input with a <label>Email</label> and the placeholder you@shop.com.' },
  { id: 'password', role: 'textbox', name: 'Password', x: 70, y: -175, row: 'form', spec: 'TEXTBOX "Password": a password input labelled Password.' },
  { id: 'login', role: 'button', name: 'Log in', x: 250, y: -175, row: 'form', spec: 'BUTTON "Log in": its accessible name is its text. It also has data-testid="login".' },
  { id: 'add1', role: 'button', name: 'Add to cart', x: -100, y: -55, row: 'prod', spec: 'BUTTON "Add to cart" inside the Backpack card.' },
  { id: 'add2', role: 'button', name: 'Add to cart', x: 270, y: -55, row: 'prod', spec: 'BUTTON "Add to cart" inside the Bike Light card: same role, same name.' },
  { id: 'help', role: 'link', name: 'Help', x: 250, y: 32, row: 'foot', spec: 'LINK "Help" in the footer.' },
  { id: 'shop', role: 'button', name: 'Shop now', x: 250, y: -195, row: 'promo', spec: 'BUTTON "Shop now": part of the promo banner the designer adds.' },
  { id: 'card1', role: 'div', name: 'Backpack', x: -185, y: -55, row: 'prod', spec: '' },
  { id: 'card2', role: 'div', name: 'Bike Light', x: 185, y: -55, row: 'prod', spec: '' },
];
const EL = Object.fromEntries(ELS.map((e) => [e.id, e])) as Record<Id, El>;
const SHIFTS: Row[] = ['form', 'prod', 'foot'];

/* ---------- the locators ---------- */
type LocId = 'role' | 'typo' | 'bare' | 'filter' | 'testid' | 'css';
type Loc = { code: string[]; hits: (moved: boolean) => Id[]; want: Id | null };
const LOCS: Record<LocId, Loc> = {
  role: { code: ["await page.getByRole('button',", "    { name: 'Log in' })", '  .click()'], hits: () => ['login'], want: 'login' },
  typo: { code: ["await page.getByRole('button',", "    { name: 'Sign in' })", '  .click()'], hits: () => [], want: null },
  bare: { code: ["await page.getByRole('button')", '  .click()'], hits: (mv) => (mv ? ['shop', 'login', 'add1', 'add2'] : ['login', 'add1', 'add2']), want: 'login' },
  filter: {
    code: ["await page.getByTestId('product')", "  .filter({ hasText: 'Backpack' })", "  .getByRole('button',", "    { name: 'Add to cart' })", '  .click()'],
   
    hits: () => ['add1'],
    want: 'add1',
  },
  testid: { code: ["await page.getByTestId('login')", '  .click()'], hits: () => ['login'], want: 'login' },
  css: { code: ["await page.locator('#root >", "    div:nth-child(2) button')", '  .click()'], hits: (mv) => [mv ? 'shop' : 'login'], want: 'login' },
};
const ADD_CART = ["await page.getByRole('button',", "    { name: 'Add to cart' })", '  .click()'];
console.assert(LOCS.bare.hits(false).length === 3 && LOCS.css.hits(true)[0] === 'shop', 'locator matches must match the model');

const LADDER = ['1  getByRole', '2  getByLabel', '3  getByPlaceholder', '4  getByText', '5  getByAltText · getByTitle', '6  getByTestId', '7  CSS · XPath  (last resort)'];

function setup(k: Kit) {
  const { mk } = k;
  const m = k.iso(HOME);

  /* ---------- the page ---------- */
  const plinth = m.floor({ x: 0, y: -80, w: 760, d: 480, label: 'THE PAGE UNDER TEST · AS PLAYWRIGHT SEES IT' });

  // plain blocks (no role) are outlines on the floor, with their HTML written in them
  type Decal = { pl: Plane; y0: number; row: Row; rect: SVGRectElement };
  const decals: Decal[] = [];
  function decal(x: number, y: number, w: number, h: number, row: Row, lines: [string, string][]) {
    const pl = card(k, m, { x, y, w, h, kind: 'floor', edge: false });
    const rect = mk('rect', { class: 'tpg-ink', x: 0, y: 0, width: w, height: h, rx: 6 }, pl.g);
    rect.style.strokeDasharray = '6 5';
    lines.forEach(([s, cls], i) => txt(k, pl.g, 12, 22 + i * 17, s, cls));
    readable(pl, 13);
    const d = { pl, y0: y, row, rect };
    decals.push(d);
    return d;
  }
  decal(-360, -300, 720, 50, 'top', [['<header>  role banner', 'tpg-lbl'], ['heading “Shop”', 'tpg-lbl-s']]);
  const promo = decal(-360, -235, 720, 80, 'promo', [['<div class="promo">', 'tpg-lbl'], ['no role · new this sprint', 'tpg-lbl-s']]);
  const form = decal(-360, -235, 720, 90, 'form', [['<div> login form', 'tpg-lbl'], ['no role: getByRole', 'tpg-lbl-s'], ['looks inside it', 'tpg-lbl-s']]);
  const card1 = decal(-360, -130, 350, 115, 'prod', [['Backpack', 'tpg-lbl'], ['data-testid=', 'tpg-lbl-s'], ['"product"', 'tpg-lbl-s']]);
  const card2 = decal(10, -130, 350, 115, 'prod', [['Bike Light', 'tpg-lbl'], ['data-testid=', 'tpg-lbl-s'], ['"product"', 'tpg-lbl-s']]);
  decal(-360, 0, 720, 50, 'foot', [['<footer>  role contentinfo', 'tpg-lbl']]);
  const PAGE = decals.filter((d) => d !== promo);

  // elements with a role stand up: label = role, sub-line = accessible name
  const prism = new Map<Id, Prism>();
  ELS.filter((e) => e.role !== 'div').forEach((e) => {
    const box = e.role === 'textbox' ? { w: 150, d: 30, h: 8 } : e.role === 'link' ? { w: 80, d: 26, h: 6 } : { w: 120, d: 34, h: 16 };
    prism.set(e.id, m.box({ x: e.x, y: e.y, ...box, look: 'none', label: e.role.toUpperCase(), sub: `“${e.name}”`, spec: e.spec }));
  });
  const P = (id: Id) => prism.get(id)!;
  const ROLE_PARTS = ELS.filter((e) => prism.has(e.id) && e.id !== 'shop').map((e) => P(e.id));
  const CARD_DECAL: Partial<Record<Id, Decal>> = { card1, card2 };

  /* ---------- the locator card, beside the page ---------- */
  const cc = card(k, m, { x: 560, y: -260, z: 110, w: 300, h: 208, face: 'full', centred: true, spec: 'THE LOCATOR: the code under test. A locator is only a description; it searches the page when an action or check uses it.' });
  const head = txt(k, cc.g, 14, 22, '', 'tpg-lbl-s');
  const rows = [...Array(8)].map((_, i) => txt(k, cc.g, 14, 48 + i * 21, '', 'tpg-lbl'));
  readable(cc, 13);
  rows.forEach((e) => (e.style.letterSpacing = '0'));
  function setCard(title: string, lines: string[], color: (Color | '')[] = []) {
    head.textContent = title;
    rows.forEach((e, i) => {
      e.textContent = (lines[i] ?? '').replace(/^ +/, (sp) => '\u00a0'.repeat(sp.length)); // SVG drops leading spaces
      paint(e, color[i] ?? '');
    });
  }
  const setCode = (code: string[], result = '', c: Color | '' = '') => setCard('THE LOCATOR', [...code, '', result].slice(0, 8), [...code.map(() => '' as const), '', c]);

  /* ---------- the scanner: one beam from the card to each element ---------- */
  const pos = (id: Id): [number, number, number] => {
    const e = EL[id];
    const p = prism.get(id);
    return p ? [p.x, p.y, p.H + 2] : [e.x, CARD_DECAL[id]!.pl.origin[1] + 58, 1];
  };
  const beams = new Map(ELS.map((e) => [e.id, m.beam(() => m.planePt(cc, 0, 104), () => pos(e.id), 'cyan')]));
  const ALL_BEAMS = [...beams.values()];

  function light(id: Id, c: Color | '') {
    const p = prism.get(id);
    if (p) m.tone(p, c);
    const d = CARD_DECAL[id];
    if (d) {
      d.rect.style.stroke = c ? `var(--${c})` : '';
      d.rect.style.strokeWidth = c ? '2.5' : '';
      d.rect.style.strokeDasharray = c ? 'none' : '6 5';
    }
  }
  const unlightAll = () => ELS.forEach((e) => light(e.id, ''));

  /** run a search on `t` at `at`: beams to every hit, hits lit in `c` with sparks; 0 hits sends a probe that fizzles */
  function scan(t: gsap.core.Timeline, at: number, hits: Id[], c: Color) {
    t.add(unlightAll, at);
    m.beamOn(t, at, false, ...ALL_BEAMS);
    if (!hits.length) {
      t.add(() => {
        const from = m.planePt(cc, 0, 104);
        const to: [number, number, number] = [0, -60, 30];
        m.send([[...from, 0], [...to, 1]] as Way[], 'rose', { speed: 600, onDone: () => m.burst(...to, 'rose', 8) });
      }, at + 0.1);
      return at + 1.2;
    }
    t.add(() => hits.forEach((id) => m.beamStyle(beams.get(id)!, { color: c })), at + 0.2);
    m.beamOn(t, at + 0.2, true, ...hits.map((id) => beams.get(id)!));
    t.add(() => hits.forEach((id) => (light(id, c), m.burst(...pos(id), c, 10))), at + 0.55);
    return at + 1;
  }

  /** a locator run with its verdict on the card and the readout */
  function verdict(t: gsap.core.Timeline, at: number, loc: Loc, moved: boolean, key = 'THE LOCATOR') {
    const hits = loc.hits(moved);
    const n = hits.length;
    const wrong = n === 1 && hits[0] !== loc.want;
    const c: Color = n === 0 || wrong ? 'rose' : n > 1 ? 'amber' : 'green';
    t.add(() => setCode(loc.code, 'searching the page…', ''), at);
    const end = scan(t, at + 0.2, hits, c);
    const got = n === 1 ? EL[hits[0]] : null;
    const [value, sub, line] =
      n === 0
        ? ['0 MATCHES · TIMEOUT', 'NOTHING HAS THAT NAME · IT RETRIES UNTIL THE TIMEOUT', '✗ 0 matches: retry until timeout']
        : n > 1
          ? [`${n} MATCHES · STRICT MODE ERROR`, `STRICT MODE VIOLATION: RESOLVED TO ${n} ELEMENTS`, `✗ strict mode violation: ${n} elements`]
          : wrong
            ? ['1 MATCH · WRONG ELEMENT', `CLICKED “${got!.name.toUpperCase()}”, NOT “${EL[loc.want!].name.toUpperCase()}”`, `✗ clicked “${got!.name}”`]
            : ['1 MATCH · CLICKED', `${got!.role.toUpperCase()} “${got!.name.toUpperCase()}” · EXACTLY ONE, THEN ACT`, `✓ 1 match: ${got!.role} “${got!.name}”`];
    t.add(() => {
      setCode(loc.code, line, c);
      k.readout(key, value, sub, c);
    }, end);
    return end + 0.3;
  }

  /* ---------- the layout: the designer's promo banner pushes the rows below it forward ---------- */
  const moved = { now: false };
  function layout(t: gsap.core.Timeline, at: number, on: boolean) {
    const dy = on ? SHIFT : 0;
    t.add(() => (moved.now = on), at);
    ELS.filter((e) => SHIFTS.includes(e.row) && prism.has(e.id)).forEach((e) => t.to(P(e.id), { y: e.y + dy, duration: 0.8, ease: 'power2.inOut' }, at));
    decals.filter((d) => SHIFTS.includes(d.row)).forEach((d) => t.to(d.pl.origin, { 1: d.y0 + dy, duration: 0.8, ease: 'power2.inOut' }, at));
    if (on) {
      m.fade(t, at + 0.5, true, promo.pl);
      m.raise(t, at + 0.6, P('shop'));
    } else {
      m.fade(t, at, false, promo.pl);
      m.lower(t, at, P('shop'));
    }
  }
  function placeNow(on: boolean) {
    ELS.forEach((e) => prism.has(e.id) && (P(e.id).y = e.y + (on && SHIFTS.includes(e.row) ? SHIFT : 0)));
    decals.forEach((d) => (d.pl.origin[1] = d.y0 + (on && SHIFTS.includes(d.row) ? SHIFT : 0)));
    moved.now = on;
  }

  /* ---------- what each chapter starts from ---------- */
  function scene(t: gsap.core.Timeline) {
    t.add(unlightAll, 0);
    m.beamOn(t, 0, false, ...ALL_BEAMS);
    if (moved.now) layout(t, 0, false); // read at build time: the chapter before left the promo in
    m.raise(t, 0.15, ...[plinth, ...ROLE_PARTS].filter((o) => o.alpha < 0.99));
    m.fade(t, 0.5, true, ...[...PAGE.map((d) => d.pl), cc].filter((p) => p.alpha < 0.99));
  }

  /* ---------- your turn ---------- */
  const you = { loc: 'role' as LocId, moved: false };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'The page',
      title: 'The page is a tree of roles and names',
      body: '<p>Playwright reads the page like a screen reader does. Each element has a <b>role</b> (button, textbox, link) and an <b>accessible name</b> (its text or label). Plain divs have no role.</p><p>A locator is a description, like <code>getByRole(\'button\', { name: \'Log in\' })</code>. Creating it does nothing. It searches the page only when you use it, and again every time.</p>',
      enter: () => setCard('THE LOCATOR', ['const login =', "  page.getByRole('button',", "    { name: 'Log in' })", '', '// nothing searched yet:', '// it runs on each use']),
      build(t) {
        m.fold(t, 0, HOME);
        scene(t);
        t.add(() => k.readout('THE PAGE', 'ROLES + NAMES', 'BUTTON “LOG IN” · TEXTBOX “EMAIL” · LINK “HELP”', 'blue'), 3);
        noteAt(k, m, t, 3.2, () => [EL.login.x, P('login').y, 18], { x: 900, y: 420 }, ['role button,', 'name “Log in”'], 'cyan');
        noteAt(k, m, t, 3.8, () => m.planePt(form.pl, 40, 75), { x: 230, y: 470 }, ['a plain div: no role,', 'getByRole looks inside it'], 'amber');
      },
    },
    {
      mark: 'By role',
      title: 'getByRole finds exactly one',
      body: '<p>On <code>click()</code>, Playwright searches the page <b>now</b>: find the matches, check there is <b>exactly one</b>, wait until it is ready, then click.</p><p>One button has the role <b>button</b> and the name <b>Log in</b>. One match: green, clicked.</p>',
      enter: () => setCode(LOCS.role.code),
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const e = verdict(t, 1.4, LOCS.role, false);
        noteAt(k, m, t, e, () => [EL.login.x, P('login').y, 18], { x: 900, y: 420 }, ['find → exactly one?', '→ ready? → act'], 'green');
      },
    },
    {
      mark: 'Strict mode',
      title: 'Two matches: strict mode stops the click',
      body: '<p>Both product cards have an <b>Add to cart</b> button. The locator matches 2 elements, and a click needs exactly one. Playwright does not guess: it throws a <b>strict mode violation</b>.</p><p>Fix it by scoping: find the cards by test id, <code>filter({ hasText: \'Backpack\' })</code>, then the button inside. Don\'t hide it with <code>.first()</code>: the order can change.</p>',
      enter: () => setCode(ADD_CART),
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        verdict(t, 1.4, { code: ADD_CART, hits: () => ['add1', 'add2'], want: null }, false);
        // the fix, one step at a time: the cards, the Backpack card, the button inside it
        const f = LOCS.filter.code;
        t.add(() => setCode(f.slice(0, 1), '→ 2 product cards (scope)', 'cyan'), 4.6);
        scan(t, 4.6, ['card1', 'card2'], 'cyan');
        t.add(() => setCode(f.slice(0, 2), '→ only the Backpack card', 'cyan'), 6);
        scan(t, 6, ['card1'], 'cyan');
        const e = verdict(t, 7.4, LOCS.filter, false);
        noteAt(k, m, t, e, () => [EL.add1.x, P('add1').y, 18], { x: 420, y: 605 }, ['scoped to one card:', 'exactly one button'], 'green');
      },
    },
    {
      mark: 'Brittle CSS',
      title: 'A CSS path breaks when the layout moves',
      body: '<p><code>#root &gt; div:nth-child(2) button</code> means "a button in the second block". Today that block is the login form, so it works.</p><p>Then the designer adds a promo banner. The second block is now the promo, and the test clicks <b>Shop now</b> with no error. The role locator still finds <b>Log in</b>, wherever it sits.</p>',
      enter: () => setCode(LOCS.css.code),
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const e = verdict(t, 1.4, LOCS.css, false);
        t.add(() => (unlightAll(), setCode(LOCS.css.code, 'the designer adds a promo…', 'amber')), e + 1);
        m.beamOn(t, e + 1, false, ...ALL_BEAMS);
        layout(t, e + 1.2, true);
        const e2 = verdict(t, e + 3, LOCS.css, true);
        const e3 = verdict(t, e2 + 2, LOCS.role, true, 'THE ROLE LOCATOR');
        noteAt(k, m, t, e2, () => [EL.shop.x, P('shop').y, 18], { x: 900, y: 420 }, ['the wrong button,', 'and no error'], 'rose');
        noteAt(k, m, t, e3, () => [EL.login.x, P('login').y, 18], { x: 900, y: 500 }, ['role + name:', 'still “Log in”'], 'green');
      },
    },
    {
      mark: 'Priority',
      title: 'Which locator to try first',
      body: '<p>Find elements the way a user would describe them. Start with <b>getByRole</b>, then label, placeholder and text. Use a <b>test id</b> when the text is missing or changes often.</p><p><b>CSS and XPath</b> come last. They follow the page structure, so a redesign breaks them.</p>',
      enter: () => setCard('THE PRIORITY LIST', LADDER),
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const steps: [number, Id, Color][] = [
          [0, 'login', 'green'],
          [1, 'password', 'green'],
          [2, 'email', 'green'],
          [5, 'login', 'cyan'],
          [6, 'login', 'amber'],
        ];
        const say = ["getByRole('button', { name: 'Log in' })", "getByLabel('Password')", "getByPlaceholder('you@shop.com')", '', '', "getByTestId('login')", "locator('#root > div:nth-child(2) button')"];
        steps.forEach(([i, id, c], j) => {
          const at = 1.6 + j * 1.5;
          t.add(() => setCard('THE PRIORITY LIST', LADDER, LADDER.map((_, r) => (r === i ? c : ''))), at);
          scan(t, at, [id], c);
          t.add(() => k.readout(`RUNG ${i + 1}`, say[i], i === 6 ? 'WORKS TODAY · BREAKS ON A REDESIGN' : i === 5 ? 'STABLE, BUT USERS NEVER SEE IT' : 'WHAT A USER WOULD SAY', c), at + 0.5);
        });
        noteAt(k, m, t, 9.6, () => m.planePt(cc, 20, 208), { x: 930, y: 400 }, ['user-facing first,', 'page structure last'], 'cyan');
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: find the right element',
      body: '<p>Pick a locator, decide whether the designer has added the promo banner, then <b>run the locator</b>.</p><p>Predict first: how many elements match, and does the click land on the element you meant?</p>',
      enter: () => {
        Object.assign(you, { loc: 'role', moved: false });
        setCode(LOCS.role.code);
      },
      try: () =>
        seg(
          'loc',
          'Locator',
          [
            ['role', 'Role + name'],
            ['typo', 'Wrong name'],
            ['bare', 'Role, no name'],
            ['filter', 'Filter a card'],
            ['testid', 'Test id'],
            ['css', 'CSS nth-child'],
          ],
          you.loc,
        ) +
        toggle('moved', 'The designer added a promo banner', you.moved) +
        button('go', 'Run the locator', 'primary'),
      onTry() {
        k.ui.seg('loc', (v) => {
          k.finishBuild();
          you.loc = v as LocId;
          k.rerun('scan', () => {});
          unlightAll();
          ALL_BEAMS.forEach((b) => (b.on = 0));
          setCode(LOCS[you.loc].code);
        });
        k.ui.toggle('moved', (on) => {
          k.finishBuild();
          you.moved = on;
          k.rerun('scan', () => {}); // a running scan would light the old layout
          unlightAll();
          ALL_BEAMS.forEach((b) => (b.on = 0));
          k.rerun('layout', (t) => layout(t, 0, on));
        });
        k.ui.click('go', () => {
          k.finishBuild();
          k.readout();
          k.rerun('scan', (t) => verdict(t, 0, LOCS[you.loc], you.moved, 'YOUR LOCATOR'));
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        t.add(() => k.readout('YOUR LOCATOR', "getByRole('button', …)", 'PRESS RUN THE LOCATOR', 'blue'), 1.6);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      decals.forEach((d) => gsap.killTweensOf(d.pl.origin));
      placeNow(false);
      unlightAll();
      ALL_BEAMS.forEach((b) => m.beamStyle(b, { color: 'cyan' }));
      setCard('', []);
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of a web page laid flat as elements with roles and names. Locators shoot beams at what they match: one match is clicked, two throw a strict mode violation until filter() scopes them, a CSS nth-child path clicks the wrong button after a layout change while getByRole still works, then the priority list.',
  titleBlock: { title: 'FIND THE RIGHT ELEMENT', drawing: 'QA-PG-07 · LOCATORS', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
