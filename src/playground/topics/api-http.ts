// HTTP and REST API playground, "Request, response, and what your test checks" as a model. An API test (robot, left)
// sends requests to an API server (centre) that reads and writes a database (right). A card above the test shows the
// request (method + path, headers, body); a card above the server shows the response (status code, a header, the JSON
// body, the time it took) with a ✓ / ✗ beside each part the test checks. The chapters take a request and a response
// apart, sort status codes into families, then show a status-only test letting a broken body through.
import { button, seg, toggle } from '../engine/controls';
import { cyl, type Plane, type Pose, type Prism, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, paint, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: 0.5, el: 0.6, zoom: 0.9, fx: 20, fy: 0, cx: 575, cy: 385 };

type Req = { line: string; h1: string; h2: string; b1: string; b2: string };
type Res = { code: number; reason: string; ct: string; b1: string; b2: string; ms: number; db?: boolean };
type Check = 'status' | 'body' | 'time';
/** a check's result: pass, fail, or not checked */
type Mark = 'ok' | 'bad' | '';
const FAM: Record<number, [Color, string]> = { 2: ['green', 'IT WORKED'], 3: ['blue', 'LOOK ELSEWHERE'], 4: ['amber', 'CLIENT’S FAULT'], 5: ['rose', 'SERVER’S FAULT'] };
const fam = (code: number) => FAM[Math.floor(code / 100)];

/* ---------- the exchanges ---------- */
const CREATE: Req = { line: 'POST /booking', h1: 'Content-Type: json', h2: 'Accept: json', b1: '{ "firstname": "Sally",', b2: '  "totalprice": 111 }' };
const CREATED: Res = { code: 200, reason: 'OK', ct: 'Content-Type: json', b1: '{ "bookingid": 1093,', b2: '  "booking": { … } }', ms: 180, db: true };
const READ: Req = { line: 'GET /booking/1093', h1: 'Accept: json', h2: '', b1: '(no body)', b2: '' };
const BROKEN: Res = { code: 200, reason: 'OK', ct: 'Content-Type: json', b1: '{ "firstname": "Sally",', b2: '  "lastname": null }', ms: 160, db: true };

/** the try-it scenarios: what is sent, what comes back, and how each check comes out (a fail means a bug) */
type Case = { req: Req; res: Res; want: number; fails: Check[]; bug: string };
const CASES: Record<string, Case> = {
  get: { req: READ, res: { code: 200, reason: 'OK', ct: 'Content-Type: json', b1: '{ "firstname": "Sally",', b2: '  "lastname": "Brown" }', ms: 140, db: true }, want: 200, fails: [], bug: '' },
  post: {
    req: { line: 'POST /users', h1: 'Content-Type: json', h2: 'Authorization: Bearer …', b1: '{ "email": "sam@ex.io" }', b2: '' },
    res: { code: 201, reason: 'Created', ct: 'Location: /users/7', b1: '{ "id": 7,', b2: '  "email": null }', ms: 210, db: true },
    want: 201,
    fails: ['body'],
    bug: 'THE EMAIL WAS LOST',
  },
  auth: { req: { line: 'GET /users/7', h1: 'Accept: json', h2: '(no Authorization)', b1: '(no body)', b2: '' }, res: { code: 401, reason: 'Unauthorized', ct: 'Content-Type: json', b1: '{ "error":', b2: '  "missing token" }', ms: 90 }, want: 401, fails: [], bug: '' },
  id: { req: { line: 'GET /booking/999999', h1: 'Accept: json', h2: '', b1: '(no body)', b2: '' }, res: { code: 404, reason: 'Not Found', ct: 'Content-Type: json', b1: '{ "error":', b2: '  "booking not found" }', ms: 110, db: true }, want: 404, fails: [], bug: '' },
  bad: {
    req: { line: 'POST /booking', h1: 'Content-Type: json', h2: 'Accept: json', b1: '{ "totalprice": "abc" }', b2: '' },
    res: { code: 500, reason: 'Server Error', ct: 'Content-Type: json', b1: '{ "error": "stack', b2: '  trace at db.save" }', ms: 130, db: true },
    want: 400,
    fails: ['status', 'body'],
    bug: 'A 500 FOR BAD INPUT',
  },
  slow: {
    req: { line: 'GET /booking?firstname=Sally', h1: 'Accept: json', h2: '', b1: '(no body)', b2: '' },
    res: { code: 200, reason: 'OK', ct: 'Content-Type: json', b1: '[ { "bookingid": 1093 },', b2: '  { "bookingid": 1094 } ]', ms: 3400, db: true },
    want: 200,
    fails: ['time'],
    bug: '3.4 S, OVER THE 800 MS TARGET',
  },
};
const CHECK_NAME: Record<Check, string> = { status: 'STATUS', body: 'BODY FIELD', time: 'RESPONSE TIME' };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = m.roof;

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: 20, y: 0, w: 940, d: 400, label: 'AN API TEST TALKING TO AN API' });
  const bot = m.box({ x: -250, y: 40, w: 60, d: 40, h: 70, look: 'robot', labelAt: 'side', label: 'API TEST', sub: 'NO BROWSER', tone: 'cyan', spec: 'API TEST: sends a request straight to the API, no browser, then checks the response.' });
  const api = m.box({ x: 90, y: 40, w: 80, d: 70, h: 100, labelAt: 'side', label: 'API SERVER', sub: 'AUTH · VALIDATION · LOGIC', spec: 'API SERVER: checks who you are, checks the request, runs the logic, and answers with a status, headers and a body.' });
  const db = m.prism({ x: 420, y: -40, base: cyl(46), h: 70, label: 'DATABASE', sub: 'BOOKINGS', spec: 'DATABASE: where bookings are saved. A good test reads the data back to check the change really happened.' });
  const TR = { ta: m.trace([[-215, 40], [44, 40]]), ad: m.trace([[136, 40], [420, 40], [420, 8]]) };
  const toApi: Way[] = [R(bot), ...m.run(TR.ta), R(api)];
  const toDb: Way[] = [R(api), ...m.run(TR.ad), R(db)];
  const rev = (w: Way[]) => [...w].reverse();

  /* ---------- the request card, above the test ---------- */
  const rq = card(k, m, { x: -330, y: 40, z: bot.H + 110, w: 300, h: 150, face: 'full', centred: true });
  txt(k, rq.g, 12, 20, 'THE REQUEST', 'tpg-lbl-s');
  const rqT = [txt(k, rq.g, 12, 48, '', 'tpg-lbl', 'cyan'), ...[72, 92, 116, 136].map((y) => txt(k, rq.g, 12, y, '', 'tpg-lbl-s'))];
  function setReq(r?: Req) {
    const s = r ? [r.line, r.h1, r.h2, r.b1, r.b2] : ['', '', '', '', ''];
    rqT.forEach((e, i) => (e.textContent = s[i]));
  }

  /* ---------- the response card, above the server ---------- */
  const rs = card(k, m, { x: api.x, y: api.y, z: api.H + 120, w: 280, h: 178, face: 'full', centred: true });
  txt(k, rs.g, 12, 20, 'THE RESPONSE', 'tpg-lbl-s');
  const codeT = txt(k, rs.g, 12, 62, '');
  codeT.style.font = '700 34px var(--f-display)';
  const reasonT = txt(k, rs.g, 100, 60, '', 'tpg-lbl');
  const ctT = txt(k, rs.g, 12, 88, '', 'tpg-lbl-s');
  const b1T = txt(k, rs.g, 12, 112, '', 'tpg-lbl-s');
  const b2T = txt(k, rs.g, 12, 132, '', 'tpg-lbl-s');
  const msT = txt(k, rs.g, 12, 162, '', 'tpg-lbl');
  const markT: Record<Check, SVGTextElement> = { status: txt(k, rs.g, 266, 60, '', 'tpg-lbl', 'end'), body: txt(k, rs.g, 266, 112, '', 'tpg-lbl', 'end'), time: txt(k, rs.g, 266, 162, '', 'tpg-lbl', 'end') };
  function setRes(r?: Res, waiting = false) {
    codeT.textContent = r ? String(r.code) : waiting ? '…' : '';
    paint(codeT, r ? fam(r.code)[0] : '');
    reasonT.textContent = r ? r.reason.toUpperCase() : '';
    ctT.textContent = r?.ct ?? '';
    b1T.textContent = r?.b1 ?? '';
    b2T.textContent = r?.b2 ?? '';
    msT.textContent = r ? `TIME ${r.ms} MS` : '';
    setMarks({});
  }
  function setMarks(mk: Partial<Record<Check, Mark>>) {
    (Object.keys(markT) as Check[]).forEach((c) => {
      const v = mk[c] ?? '';
      markT[c].textContent = v === 'ok' ? '✓' : v === 'bad' ? '✗' : mk[c] === undefined && Object.keys(mk).length ? '–' : '';
      paint(markT[c], v === 'ok' ? 'green' : v === 'bad' ? 'rose' : '');
    });
  }
  const CARDS: Plane[] = [rq, rs];
  CARDS.forEach((c) => readable(c, 13));

  /* ---------- helpers ---------- */
  function tag(text: string, at: [number, number, number], c: Color, life = 1.6) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  const ABOVE_API: [number, number, number] = [api.x + 60, api.y + 80, 20];
  const routeLen = (r: Way[]) => r.slice(1).reduce((d, p, i) => d + Math.hypot(p[0] - r[i][0], p[1] - r[i][1], p[2] - r[i][2]), 0);
  const leg = (route: Way[], c: Color, dur: number) => m.send(route, c, { speed: routeLen(route) / dur });

  /** one exchange on `t` from `at`: the request card fills, a packet goes test → server (→ database and back), and the
   *  response comes back coloured by its family. Returns when the response has landed. */
  function exchange(t: gsap.core.Timeline, at: number, req: Req, res: Res, slow = false) {
    t.add(() => (setReq(req), setRes(undefined, true), leg(toApi, 'cyan', 0.5)), at);
    let back = at + 0.5;
    if (res.db) {
      t.add(() => leg(toDb, 'blue', 0.35), back);
      t.add(() => leg(rev(toDb), 'blue', 0.35), back + 0.35);
      back += 0.7;
    }
    if (slow) back += 1.2; // a slow answer: the server sits on it
    const [col] = fam(res.code);
    t.add(() => (setRes(res), m.burst(api.x, api.y, api.H + 20, col, 10), leg(rev(toApi), col, 0.5)), back);
    t.add(() => m.burst(bot.x, bot.y, bot.H, col, 8), back + 0.5);
    return back + 0.6;
  }

  /* ---------- what each chapter shows ---------- */
  function scene(t: gsap.core.Timeline) {
    const show = (on: boolean, ...ps: Prism[]) => (on ? m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, 0, ...ps.filter((o) => o.alpha > 0.01)));
    show(true, plinth, bot, api, db);
    m.drawTrace(t, 0.6, true, TR.ta, TR.ad);
    m.fade(t, 0.5, true, ...CARDS.filter((p) => p.alpha < 0.99));
    t.add(() => (setReq(), setRes()), 0);
  }

  /* ---------- your turn ---------- */
  const you = { kase: 'get', on: { status: true, body: true, time: false } as Record<Check, boolean> };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Request',
      title: 'Anatomy of a request',
      body: '<p>A request has four parts: the <b>method</b> (what to do), the <b>URL</b> (which resource), <b>headers</b> (how to handle it) and an optional <b>body</b> (the data).</p><p>Here the test sends <code>POST /booking</code> with <code>Content-Type: application/json</code> and a JSON body. A GET normally has no body.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        scene(t);
        t.add(() => (setReq(CREATE), leg(toApi, 'cyan', 0.6)), 2.4);
        t.add(() => (leg(toDb, 'blue', 0.4), tag('SAVE THE BOOKING', [db.x, db.y, db.H + 50], 'blue', 1.4)), 3);
        noteAt(k, m, t, 3.4, [bot.x - 40, bot.y + 30, 20], [30, 150], ['method + URL: where, and what to do', 'headers + body: how, and the data'], 'cyan');
      },
    },
    {
      mark: 'Response',
      title: 'Anatomy of a response',
      body: '<p>A response has three parts: the <b>status line</b> (a code and a reason, like <code>200 OK</code>), <b>headers</b>, and an optional <b>body</b>, usually JSON.</p><p>Restful Booker answers a create with <b>200</b>. Most REST APIs send <b>201 Created</b> and a <code>Location</code> header. Spotting quirks like this is part of the job.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const end = exchange(t, 1.2, CREATE, CREATED);
        t.add(() => k.readout('THE ANSWER', '200 OK', 'IN 180 MS · A JSON BODY WITH THE NEW BOOKING ID', 'green'), end);
        noteAt(k, m, t, end + 0.2, () => m.planePt(rs, 272, 120), [60, -70], ['status · headers · body:', 'a test checks all three'], 'green');
      },
    },
    {
      mark: 'Status codes',
      title: 'The first digit says whose fault it is',
      body: '<p><b>2xx</b> it worked. <b>3xx</b> look elsewhere (a redirect). <b>4xx</b> the <b>client</b> sent something wrong: no token, a bad id, a bad body. <b>5xx</b> the <b>server</b> broke.</p><p>A <code>500</code> for bad input from the user is always a bug: the server should answer with a 4xx that says what was wrong.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const steps: [Req, Res][] = [
          [READ, CASES.get.res],
          [{ line: 'GET /old-page', h1: 'Accept: json', h2: '', b1: '(no body)', b2: '' }, { code: 301, reason: 'Moved Permanently', ct: 'Location: /new-page', b1: '(no body)', b2: '', ms: 40 }],
          [CASES.id.req, CASES.id.res],
          [CASES.bad.req, CASES.bad.res],
        ];
        let at = 1.2;
        for (const [rq0, rs0] of steps) {
          const end = exchange(t, at, rq0, rs0);
          const [col, line] = fam(rs0.code);
          t.add(() => {
            tag(`${Math.floor(rs0.code / 100)}XX · ${line}`, ABOVE_API, col, 1.4);
            k.readout('STATUS FAMILY', `${Math.floor(rs0.code / 100)}XX`, `${rs0.code} ${rs0.reason.toUpperCase()} · ${line}`, col);
          }, end - 0.6);
          at = end + 0.6;
        }
        noteAt(k, m, t, at, [bot.x - 40, bot.y + 30, 20], [30, 150], ['4xx: fix the request', '5xx: fix the server'], 'amber');
      },
    },
    {
      mark: 'Status only',
      title: 'A weak test: it only checks the status',
      body: '<p>The test asks for booking 1093 and checks one thing: <code>expect(res.status()).toBe(200)</code>. The server says <b>200 OK</b>, so the test passes.</p><p>But the body says <code>"lastname": null</code>. The data is broken and nobody noticed. A 200 can still carry wrong data.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const end = exchange(t, 1.2, READ, BROKEN);
        t.add(() => (setMarks({ status: 'ok' }), tag('expect(status).toBe(200) ✓', [bot.x, bot.y, bot.H + 40], 'green', 2)), end);
        t.add(() => k.readout('STATUS-ONLY TEST', 'PASSED', 'BUT "lastname" IS NULL · BUG LET THROUGH', 'rose'), end + 0.3);
        noteAt(k, m, t, end + 0.5, () => m.planePt(rs, 272, 130), [60, -70], ['nobody looked here:', 'lastname should be "Brown"'], 'rose');
      },
    },
    {
      mark: 'Full check',
      title: 'A good test checks status, body, shape and time',
      body: '<p>Same call, better test: check the <b>status</b>, the <b>body values</b> (<code>lastname</code> is <code>"Brown"</code>), the <b>shape</b> with a JSON Schema (<code>lastname</code> must be a string) and the <b>response time</b> against an agreed target.</p><p>Now the broken body turns the test <b>red</b>. A failing test that finds a bug is a test doing its job.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const end = exchange(t, 1.2, READ, BROKEN);
        t.add(() => setMarks({ status: 'ok' }), end);
        t.add(() => (setMarks({ status: 'ok', body: 'bad' }), tag('expect(body.lastname).toBe("Brown") ✗', [bot.x, bot.y, bot.H + 40], 'rose', 2.4)), end + 0.4);
        t.add(() => setMarks({ status: 'ok', body: 'bad', time: 'ok' }), end + 0.8);
        t.add(() => (m.burst(bot.x, bot.y, bot.H, 'rose', 20), k.readout('FULL TEST', 'FAILED · BUG CAUGHT', 'STATUS ✓ · BODY ✗ (lastname IS NULL) · TIME ✓', 'green')), end + 1);
        noteAt(k, m, t, end + 1.2, () => m.planePt(rs, 272, 112), [60, -70], ['a schema check fails too:', 'null is not a string'], 'rose');
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: does your test catch the bug?',
      body: '<p>Pick a request and which checks your test makes, then <b>run</b> it. Some of these APIs have a bug; some answer exactly as they should.</p><p>Find a bug that a status-only test lets through, and one only the time check catches.</p>',
      enter: () => Object.assign(you, { kase: 'get', on: { status: true, body: true, time: false } }),
      try: () =>
        seg('case', 'Request', [['get', 'Valid GET'], ['post', 'POST created'], ['auth', 'No token'], ['id', 'Wrong id'], ['bad', 'Bad body'], ['slow', 'Slow list']], you.kase) +
        toggle('cs', 'Check the status code', you.on.status) +
        toggle('cb', 'Check a body field', you.on.body) +
        toggle('ct', 'Check time under 800 ms', you.on.time) +
        button('go', 'Run the test', 'primary'),
      onTry() {
        k.ui.seg('case', (v) => (you.kase = v));
        k.ui.toggle('cs', (on) => (you.on.status = on));
        k.ui.toggle('cb', (on) => (you.on.body = on));
        k.ui.toggle('ct', (on) => (you.on.time = on));
        k.ui.click('go', () => {
          k.finishBuild();
          k.readout();
          const c = CASES[you.kase];
          const on = (Object.keys(you.on) as Check[]).filter((x) => you.on[x]);
          k.rerun('call', (t) => {
            const end = exchange(t, 0.2, c.req, c.res, c.res.ms > 800);
            on.forEach((_, i) => t.add(() => setMarks(Object.fromEntries(on.slice(0, i + 1).map((y) => [y, c.fails.includes(y) ? 'bad' : 'ok'])) as Record<Check, Mark>), end + i * 0.3));
            t.add(() => {
              const hit = on.filter((x) => c.fails.includes(x));
              const missed = c.fails.filter((x) => !on.includes(x));
              const names = (xs: Check[]) => xs.map((x) => CHECK_NAME[x]).join(' + ');
              m.burst(bot.x, bot.y, bot.H, hit.length ? 'rose' : 'green', 14);
              if (!c.fails.length) k.readout('THE TEST', on.length ? 'PASSED · NO BUG' : 'PASSED · CHECKED NOTHING', on.length ? `EXPECTED ${c.want}, GOT ${c.res.code} · THE API KEPT ITS CONTRACT` : 'TURN ON AT LEAST ONE CHECK', on.length ? 'green' : 'amber');
              else if (hit.length) k.readout('THE TEST', 'FAILED · BUG CAUGHT', `${c.bug} · RED ON ${names(hit)}`, 'green');
              else k.readout('THE TEST', 'PASSED · BUG LET THROUGH', `${c.bug} · ONLY ${names(missed)} WOULD SEE IT`, 'rose');
            }, end + on.length * 0.3 + 0.1);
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
      setReq();
      setRes();
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of an API test sending HTTP requests to an API server and its database, with cards showing each request (method, URL, headers, body) and response (status code, headers, body, time), and which parts the test checks.',
  titleBlock: { title: 'WHAT YOUR API TEST CHECKS', drawing: 'QA-PG-03 · HTTP & REST', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
