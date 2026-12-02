// Postman and Newman playground, "A collection that tests itself" as a model. The Restful Booker collection (a
// document, far left) is played by the Collection Runner (robot), which sends its six requests top to bottom to the API
// server and its database. A card above the runner lists the requests with each status and how many pm.test checks
// passed; a card above the server holds the variables, one row per scope from global to local, narrowest winning.
// The chapters run the collection, resolve {{baseUrl}}, add tests, chain a token and an id (then break the chain),
// and hand the run to Newman with a data file. The last chapter hands over the environment, the save and the rows.
import { button, seg, slider, toggle } from '../engine/controls';
import type { Plane, Pose, Prism, Way } from '../engine/iso';
import { cyl } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, paint, pin, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: 0.5, el: 0.6, zoom: 0.9, fx: 20, fy: 0, cx: 575, cy: 385 };

/* ---------- the collection: Restful Booker CRUD, as in the lesson's walkthrough ---------- */
type Rq = { line: string; want: number; tests: number; saves: '' | 'token' | 'id'; needsToken: boolean; db: boolean };
const REQS: Rq[] = [
  { line: 'GET /ping', want: 201, tests: 1, saves: '', needsToken: false, db: false },
  { line: 'POST /auth', want: 200, tests: 2, saves: 'token', needsToken: false, db: false },
  { line: 'POST /booking', want: 200, tests: 3, saves: 'id', needsToken: false, db: true },
  { line: 'GET /booking/{{bookingId}}', want: 200, tests: 2, saves: '', needsToken: false, db: true },
  { line: 'PUT /booking/{{bookingId}}', want: 200, tests: 2, saves: '', needsToken: true, db: true },
  { line: 'DELETE /booking/{{bookingId}}', want: 201, tests: 2, saves: '', needsToken: true, db: true },
];
/** the valid rows of booking-data.csv: one row = one iteration */
const DATA = ['Sally', 'Ravi', 'Zoë'];
type Env = 'public' | 'template';
type Opt = { env: Env; save: boolean; iters: number; tests: boolean; count?: number; data?: boolean };

/** what the API answers and how many of the request's tests pass */
function outcome(r: Rq, o: Opt) {
  // Restful Booker answers bad credentials with 200 and { "reason": "Bad credentials" }: no token in the body
  if (r.saves === 'token' && o.env === 'template') return { code: 200, pass: r.tests - 1 };
  if (r.needsToken && (o.env === 'template' || !o.save)) return { code: 403, pass: 0 }; // RB: 403 for a missing token
  return { code: r.want, pass: r.tests };
}
function tally(o: Opt) {
  const reqs = REQS.slice(0, o.count ?? REQS.length);
  const pass = reqs.reduce((n, r) => n + outcome(r, o).pass, 0) * o.iters;
  const total = reqs.reduce((n, r) => n + r.tests, 0) * o.iters;
  return { pass, fail: total - pass, total };
}
console.assert(tally({ env: 'public', save: true, iters: 1, tests: true }).total === 12, 'six requests carry twelve tests');
console.assert(tally({ env: 'public', save: true, iters: 3, tests: true }).fail === 0, 'a good run is all green');
console.assert(tally({ env: 'public', save: false, iters: 1, tests: true }).fail === 4, 'no saved token: PUT and DELETE fail');
console.assert(tally({ env: 'template', save: true, iters: 2, tests: true }).fail === 10, 'no password: the token test fails too');

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = m.roof;

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: 20, y: 0, w: 940, d: 400, label: 'A POSTMAN COLLECTION RUN AGAINST AN API' });
  const coll = m.box({ x: -400, y: 100, w: 50, d: 40, h: 60, look: 'doc', label: 'COLLECTION', sub: 'RESTFUL BOOKER', spec: 'COLLECTION: the API’s requests, grouped in folders, with shared auth, variables and scripts. Exported as collection.json for Newman.' });
  const bot = m.box({ x: -250, y: 100, w: 60, d: 40, h: 70, look: 'robot', labelAt: 'side', label: 'COLLECTION RUNNER', sub: 'NEWMAN IN CI', tone: 'cyan', spec: 'COLLECTION RUNNER: sends every request in order and runs its tests. Newman is the same runner on the command line.' });
  const api = m.box({ x: 80, y: 100, w: 80, d: 70, h: 100, labelAt: 'side', label: 'API SERVER', sub: 'RESTFUL BOOKER', spec: 'API SERVER: restful-booker.herokuapp.com, a shared public sandbox. Create your own data; never assume an id exists.' });
  const db = m.prism({ x: 380, y: 20, base: cyl(46), h: 70, label: 'DATABASE', sub: 'BOOKINGS', spec: 'DATABASE: where the bookings live. The run creates one, reads it, updates it and deletes it again.' });
  const TR = { ta: m.trace([[-215, 100], [34, 100]]), ad: m.trace([[126, 100], [380, 100], [380, 66]]) };
  const toApi: Way[] = [R(bot), ...m.run(TR.ta), R(api)];
  const toDb: Way[] = [R(api), ...m.run(TR.ad), R(db)];
  const rev = (w: Way[]) => [...w].reverse();

  /* ---------- the collection card, above the runner: request · status · tests ---------- */
  const cc = card(k, m, { x: 0, y: 0, z: 70, w: 410, h: 186, face: 'full', centred: true });
  txt(k, cc.g, 12, 20, 'COLLECTION · BOOKING CRUD', 'tpg-lbl-s');
  txt(k, cc.g, 282, 20, 'STATUS', 'tpg-lbl-s');
  txt(k, cc.g, 398, 20, 'TESTS', 'tpg-lbl-s', 'end');
  const rows = REQS.map((r, i) => ({ line: txt(k, cc.g, 12, 48 + i * 24, r.line, 'tpg-lbl-s'), code: txt(k, cc.g, 282, 48 + i * 24, '', 'tpg-lbl'), res: txt(k, cc.g, 398, 48 + i * 24, '', 'tpg-lbl', 'end') }));
  function setRow(i: number, code = '', res = '', c: Color | '' = '') {
    const w = rows[i];
    w.code.textContent = code;
    w.res.textContent = res;
    paint(w.code, c);
    paint(w.res, c);
    paint(w.line, code === '…' ? 'cyan' : '');
  }
  const clearRows = () => REQS.forEach((_, i) => setRow(i));

  /* ---------- the variables card, above the server: one row per scope, broadest first ---------- */
  const vc = card(k, m, { x: 0, y: 0, z: 70, w: 480, h: 166, face: 'full', centred: true });
  txt(k, vc.g, 12, 20, 'VARIABLES · NARROWEST SCOPE WINS', 'tpg-lbl-s');
  const SCOPES = ['GLOBAL', 'COLLECTION', 'ENVIRONMENT', 'DATA', 'LOCAL'];
  const sc = SCOPES.map((s, i) => ({ k: txt(k, vc.g, 12, 44 + i * 20, s, 'tpg-lbl-s'), v: txt(k, vc.g, 122, 44 + i * 20, '', 'tpg-lbl-s') }));
  const resolved = txt(k, vc.g, 12, 152, '', 'tpg-lbl', 'cyan');
  const V = { token: '', id: '', row: -1, rows: 1, win: false, env: 'public' as Env };
  function setVars(p: Partial<typeof V>) {
    Object.assign(V, p);
    sc[0].v.textContent = 'baseUrl = prod.example.com';
    sc[1].v.textContent = `token = ${V.token || '—'} · bookingId = ${V.id || '—'}`;
    sc[2].v.textContent = V.env === 'public' ? 'baseUrl = restful-booker.herokuapp.com' : 'baseUrl = restful-booker… · password = —';
    sc[3].v.textContent = V.row < 0 ? '— (no data file)' : `firstname = ${DATA[V.row]} · row ${V.row + 1} of ${V.rows}`;
    sc[4].v.textContent = '—';
    paint(sc[1].v, V.token ? 'green' : '');
    [sc[0].k, sc[0].v].forEach((e) => (e.style.opacity = V.win ? '0.45' : '1'));
    [sc[2].k, sc[2].v].forEach((e) => paint(e, V.win ? (V.env === 'public' ? 'green' : 'amber') : ''));
    paint(sc[3].v, V.row >= 0 ? 'blue' : '');
    resolved.textContent = V.win ? '{{baseUrl}} → restful-booker.herokuapp.com' : '';
  }
  const CARDS: Plane[] = [cc, vc];
  // both cards hang over the back of the plinth, in the empty band above the parts (as seen from HOME)
  pin(m, cc, 611, 113, HOME);
  pin(m, vc, 896, 284, HOME);
  CARDS.forEach((c) => readable(c, 13));

  /* ---------- helpers ---------- */
  function tag(text: string, at: [number, number, number], c: Color, life = 1.6) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  const ABOVE_BOT: [number, number, number] = [bot.x, bot.y, bot.H + 40];
  const ABOVE_API: [number, number, number] = [api.x + 60, api.y + 80, 20];
  const routeLen = (r: Way[]) => r.slice(1).reduce((d, p, i) => d + Math.hypot(p[0] - r[i][0], p[1] - r[i][1], p[2] - r[i][2]), 0);
  const leg = (route: Way[], c: Color, dur: number) => m.send(route, c, { speed: routeLen(route) / dur });

  /** the collection run on `t` from `at`: each iteration sends the requests top to bottom, `d` seconds each, filling
   *  the rows (and the test counts when `o.tests`) and saving the token and id when allowed. Returns its end time. */
  function run(t: gsap.core.Timeline, at: number, o: Opt, d = 0.8) {
    const n = o.count ?? REQS.length;
    const talk = d >= 0.5; // slow runs explain themselves with tags
    let s = at;
    for (let it = 0; it < o.iters; it++) {
      t.add(() => (clearRows(), setVars({ token: '', id: '', row: o.data ? it : -1, rows: o.iters })), s);
      REQS.slice(0, n).forEach((r, i) => {
        const { code, pass } = outcome(r, o);
        const ok = pass === r.tests;
        const col: Color = code >= 400 ? 'rose' : ok ? 'green' : 'amber';
        t.add(() => (setRow(i, '…'), leg(toApi, 'cyan', d * 0.35)), s);
        if (r.db && code < 400) {
          t.add(() => leg(toDb, 'blue', d * 0.15), s + d * 0.35);
          t.add(() => leg(rev(toDb), 'blue', d * 0.15), s + d * 0.5);
        }
        const back = s + d * (r.db && code < 400 ? 0.65 : 0.35);
        t.add(() => {
          setRow(i, String(code), o.tests ? `${ok ? '✓' : '✗'} ${pass}/${r.tests}` : '', o.tests ? col : code >= 400 ? 'rose' : 'green');
          leg(rev(toApi), col, d * 0.3);
          if (r.saves === 'token' && o.save && o.env === 'public') setVars({ token: 'abc123' });
          if (r.saves === 'id') setVars({ id: String(1093 + it) });
          if (talk && r.saves === 'token') tag(o.env === 'template' ? '"Bad credentials" · no token ✗' : o.save ? "pm.collectionVariables.set('token', …)" : 'token not saved', ABOVE_BOT, o.env === 'public' && o.save ? 'green' : 'rose', 1.4);
          if (talk && code === 403) tag('Cookie: token={{token}} → 403 FORBIDDEN', ABOVE_API, 'rose', 1.2);
        }, back);
        s += d;
      });
    }
    return s;
  }
  /** the run's result in the readout, as Newman's exit code would put it */
  function report(o: Opt) {
    const { fail, total } = tally(o);
    const rowsTxt = `${o.iters} ITERATION${o.iters > 1 ? 'S' : ''}`;
    if (!fail) return k.readout('THE RUN', `${total}/${total} TESTS PASSED`, `EXIT CODE 0 · ${rowsTxt} · CI GREEN`, 'green');
    const why = o.env === 'template' ? 'NO PASSWORD, NO TOKEN' : 'TOKEN NEVER SAVED';
    k.readout('THE RUN', `${fail} FAILED · 403 FORBIDDEN`, `${why} · EXIT CODE 1`, 'rose');
  }

  /* ---------- what each chapter shows ---------- */
  function scene(t: gsap.core.Timeline, vars: boolean, win: boolean) {
    const show = (...ps: Prism[]) => m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99));
    show(plinth, coll, bot, api, db);
    m.drawTrace(t, 0.6, true, TR.ta, TR.ad);
    const on = vars ? CARDS : [cc];
    m.fade(t, 0, false, ...CARDS.filter((p) => !on.includes(p) && p.alpha > 0.01));
    m.fade(t, 0.5, true, ...on.filter((p) => p.alpha < 0.99));
    t.add(() => (clearRows(), setVars({ token: '', id: '', row: -1, rows: 1, win, env: 'public' })), 0);
  }

  /* ---------- your turn ---------- */
  const you = { env: 'public' as Env, save: true, iters: 2 };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Collection',
      title: 'A collection is a list of requests',
      body: '<p>A <b>collection</b> holds an API’s requests, grouped in <b>folders</b> such as “Booking CRUD”. Auth, variables and scripts can sit on the collection once and be inherited.</p><p>The <b>Collection Runner</b> sends the requests top to bottom: ping, log in, create, read, update, delete.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        scene(t, false, false);
        const end = run(t, 2.4, { env: 'public', save: true, iters: 1, tests: false }, 0.7);
        t.add(() => k.readout('THE RUN', '6 REQUESTS SENT', 'IN ORDER · NO TESTS YET, SO NOTHING IS CHECKED', 'amber'), end);
        noteAt(k, m, t, end + 0.2, [coll.x, coll.y, coll.H], { x: 400, y: 520 }, ['one request after another,', 'in the order of the list'], 'cyan');
      },
    },
    {
      mark: 'Variables',
      title: 'Which {{baseUrl}}? The narrowest scope wins',
      body: '<p>Requests say <code>{{baseUrl}}/booking</code>, not a fixed host. Postman looks the name up in five scopes: <b>global → collection → environment → data → local</b>.</p><p>When a name is in more than one, the <b>narrowest wins</b>. The <i>RB - public</i> environment beats the global, so <code>{{baseUrl}}</code> is Restful Booker, not prod.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, true, false);
        t.add(() => (paint(sc[0].k, 'amber'), paint(sc[0].v, 'amber'), tag('{{baseUrl}} = ? · GLOBAL HAS ONE', ABOVE_API, 'amber', 1.2)), 1.6);
        t.add(() => (paint(sc[0].k, ''), paint(sc[0].v, ''), setVars({ win: true }), tag('ENVIRONMENT IS NARROWER · IT WINS', ABOVE_API, 'green', 1.4)), 3);
        const end = run(t, 4.2, { env: 'public', save: true, iters: 1, tests: false, count: 1 }, 0.8);
        t.add(() => k.readout('{{baseUrl}}', 'ENVIRONMENT WINS', 'LOCAL > DATA > ENVIRONMENT > COLLECTION > GLOBAL', 'green'), end);
        noteAt(k, m, t, end + 0.2, () => m.planePt(vc, 12, 152), [-60, -40], ['pm.variables.get(name) returns', 'the value {{name}} resolves to'], 'cyan');
      },
    },
    {
      mark: 'Tests',
      title: 'Tests run after every response',
      body: '<p>After each response, the request’s post-response script runs its <code>pm.test</code> blocks. Each one is a labelled checkbox in the results; <code>pm.expect</code> is the check inside it.</p><p>A failing check turns only its own test red, and the others still run. Six requests, twelve tests.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, true, true);
        const o: Opt = { env: 'public', save: true, iters: 1, tests: true };
        t.add(() => tag("pm.test('status is 200', …)", ABOVE_BOT, 'cyan', 1.6), 1.2);
        const end = run(t, 1.6, o, 0.7);
        t.add(() => report(o), end);
        noteAt(k, m, t, end + 0.2, () => m.planePt(cc, 398, 64), [70, -20], ['passed / tests in that request:', 'status, body, schema, time'], 'green');
      },
    },
    {
      mark: 'Chaining',
      title: 'Save the token, use {{token}}: and break it',
      body: '<p><code>POST /auth</code> checks it got a token, then saves it: <code>pm.collectionVariables.set(\'token\', body.token)</code>. <code>POST /booking</code> saves <code>bookingId</code> the same way. Later requests send <code>{{token}}</code> and <code>{{bookingId}}</code>.</p><p>Drop the save and the chain breaks: PUT and DELETE go out with no token, and Restful Booker answers <b>403 Forbidden</b>.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, true, true);
        const good: Opt = { env: 'public', save: true, iters: 1, tests: true };
        const bad: Opt = { ...good, save: false };
        const mid = run(t, 1.2, good, 0.5);
        t.add(() => report(good), mid);
        t.add(() => k.readout(), mid + 1.2);
        const end = run(t, mid + 1.4, bad, 0.5);
        t.add(() => report(bad), end);
        noteAt(k, m, t, end + 0.2, () => m.planePt(cc, 282, 160), [-95, 55], ['one missing save,', 'four red tests downstream'], 'rose');
      },
    },
    {
      mark: 'Newman',
      title: 'Newman runs it in CI, once per data row',
      body: '<p>In CI, <b>Newman</b> runs the exported collection: <code>newman run collection.json -e env.json -d booking-data.csv -r cli,junit,htmlextra</code>.</p><p>Each row of the data file is one <b>iteration</b> of the whole collection, and its columns become variables like <code>{{firstname}}</code>. If any test fails, Newman exits with code 1 and the build goes red.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, true, true);
        const o: Opt = { env: 'public', save: true, iters: 3, tests: true, data: true };
        t.add(() => tag('newman run … -d booking-data.csv', ABOVE_BOT, 'cyan', 1.8), 1.2);
        const end = run(t, 1.6, o, 0.35);
        t.add(() => report(o), end);
        noteAt(k, m, t, end + 0.2, () => m.planePt(vc, 122, 104), [-160, -60], ['each CSV row is one iteration:', 'Sally, then Ravi, then Zoë'], 'blue');
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: run the collection',
      body: '<p>Pick an environment, choose whether the login test saves the token, set how many data rows to run, then <b>run</b> it.</p><p>Find two different ways to turn the build red.</p>',
      enter: () => Object.assign(you, { env: 'public', save: true, iters: 2 }),
      try: () =>
        seg('env', 'Environment', [['public', 'RB - public'], ['template', 'Template (no password)']], you.env) +
        toggle('save', 'Save the token in the auth test', you.save) +
        slider('rows', 'Data rows', 1, 3, you.iters, '') +
        button('go', 'Run the collection', 'primary'),
      onTry() {
        k.ui.seg('env', (v) => (you.env = v as Env));
        k.ui.toggle('save', (on) => (you.save = on));
        k.ui.bind('rows', '', (v) => (you.iters = v), (v) => `${v} of ${DATA.length}`);
        k.ui.click('go', () => {
          k.finishBuild();
          k.readout();
          const o: Opt = { env: you.env, save: you.save, iters: you.iters, tests: true, data: true };
          k.rerun('run', (t) => {
            t.add(() => setVars({ env: o.env }), 0);
            const end = run(t, 0.2, o, Math.min(0.6, 6 / (REQS.length * o.iters)));
            t.add(() => (m.burst(bot.x, bot.y, bot.H, tally(o).fail ? 'rose' : 'green', 14), report(o)), end);
          });
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, true, true);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      clearRows();
      setVars({ token: '', id: '', row: -1, rows: 1, win: false, env: 'public' });
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of a Postman collection run: the runner sends Restful Booker requests in order, tests check each response, a saved token chains into later requests, variables resolve by scope, and Newman repeats the run per data row.',
  titleBlock: { title: 'A COLLECTION THAT TESTS ITSELF', drawing: 'QA-PG-18 · POSTMAN', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
