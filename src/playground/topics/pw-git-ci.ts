// Git & CI playground, "From push to green check" as a model. A laptop (left) pushes a branch to GitHub, the pull
// request starts a GitHub Actions workflow, and the job runs on fresh CI machines (centre): its steps tick on a card,
// workers (small cubes on a machine's roof) run tests side by side, and shards (more machines) split the suite. Each
// shard's blob report goes to a merge job, which makes one HTML report (right). The chapters go push → steps → workers
// → shards → a flaky test retried, then hand over the pipeline.
import { button, slider, toggle } from '../engine/controls';
import type { Pose, Prism, Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, paint, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: 0.5, el: 0.6, zoom: 0.8, fx: 20, fy: 0 };
const STEPS = ['checkout', 'setup-node', 'npm ci', 'playwright install --with-deps', 'playwright test', 'upload report'];
// rough, illustrative minutes: the lesson's 40-minute suite on one worker, setup per job, the merge job, one retry
const SUITE = 40;
const SETUP = 2;
const MERGE = 1;
const RETRY = 0.5;
const MX = [-170, -70, 30, 130]; // the machines: 4 across, 2 deep
const MY = [-60, 90];

type Run = { shards: number; workers: number; retries: number; flaky: boolean };
const minutes = (r: Run) => SUITE / (r.shards * r.workers) + SETUP + (r.shards > 1 ? MERGE : 0) + (r.flaky && r.retries > 0 ? RETRY : 0);
const fmtMin = (v: number) => (v < 10 ? `${v.toFixed(1)} MIN` : `${Math.round(v)} MIN`);

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = m.roof;

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: 0, y: 10, w: 1120, d: 440, label: 'ONE PUSH, ONE PIPELINE' });
  const laptop = m.box({ x: -490, y: 0, w: 60, d: 40, h: 60, label: 'LAPTOP', sub: 'GIT PUSH', tone: 'cyan', spec: 'LAPTOP: you commit your tests on a branch and push it to GitHub.' });
  const gh = m.box({ x: -340, y: 0, w: 80, d: 70, h: 60, look: 'server', label: 'GITHUB', sub: 'PULL REQUEST', tone: 'mag', spec: 'GITHUB: holds the repo. A pull request (or a push) starts the GitHub Actions workflow.' });
  const MACH: Prism[] = [];
  const WORK: Prism[][] = [];
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 4; i++) {
      const n = j * 4 + i;
      const o = m.box({ x: MX[i], y: MY[j], w: 76, d: 64, h: 44, look: 'server', tone: 'blue', labelAt: j ? 'front' : 'top', ...(n === 0 ? { spec: 'CI MACHINE: a fresh Linux machine. It starts empty, so the job installs everything, browsers included.' } : {}) });
      MACH.push(o);
      // up to 4 workers: test processes on the roof of this one machine
      WORK.push([0, 1, 2, 3].map((w) => m.box({ x: o.x + (w % 2 ? 15 : -15), y: o.y + (w < 2 ? -13 : 13), z0: o.H, w: 20, d: 18, h: 14, tone: 'cyan', shadow: false, ...(n === 0 && w === 0 ? { spec: 'WORKER: a test process with its own browser. Workers run test files at the same time on one machine.' } : {}) })));
    }
  const merge = m.box({ x: 300, y: 10, w: 76, d: 64, h: 44, look: 'server', label: 'MERGE JOB', sub: 'MERGE-REPORTS', spec: 'MERGE JOB: downloads every shard’s blob report and runs npx playwright merge-reports to make one HTML report.' });
  const report = m.box({ x: 470, y: 10, w: 60, d: 40, h: 60, look: 'doc', label: 'HTML REPORT', sub: 'ARTIFACT', tone: 'green', spec: 'HTML REPORT: uploaded as an artifact before the machine is deleted. It holds the screenshots, videos and traces.' });
  const TR = { lg: m.trace([[-460, 0], [-380, 0]]), gm: m.trace([[-300, 0], [-250, 0], [-250, -60], [-208, -60]]), mr: m.trace([[338, 10], [440, 10]]) };
  const toGh: Way[] = [R(laptop), ...m.run(TR.lg), R(gh)];
  const toMach = (o: Prism): Way[] => [R(gh), R(o)];

  /* ---------- the workflow's steps, on a card above GitHub ---------- */
  const wf = card(k, m, { x: -280, y: 320, z: 10, w: 236, h: 160, face: 'full', centred: true });
  txt(k, wf.g, 12, 20, 'THE JOB’S STEPS', 'tpg-lbl-s');
  const rows = STEPS.map((s, i) => txt(k, wf.g, 12, 44 + i * 20, `○  ${s}`, 'tpg-lbl'));
  const tick = (n: number) =>
    rows.forEach((r, i) => {
      r.textContent = `${i < n ? '✓' : '○'}  ${STEPS[i]}`;
      paint(r, i < n ? 'green' : '');
    });

  /* ---------- the report's summary, on a card above it ---------- */
  const rc = card(k, m, { x: report.x + 40, y: report.y, z: report.H + 195, w: 190, h: 92, face: 'full', centred: true });
  txt(k, rc.g, 12, 20, 'PLAYWRIGHT REPORT', 'tpg-lbl-s');
  const rcA = txt(k, rc.g, 12, 46, '', 'tpg-lbl');
  const rcB = txt(k, rc.g, 12, 70, '', 'tpg-lbl');
  function setReport(s: 'blank' | 'passed' | 'flaky' | 'failed') {
    rcA.textContent = s === 'blank' ? '· · ·' : s === 'failed' ? '199 PASSED · 1 FAILED' : s === 'flaky' ? '199 PASSED · 1 FLAKY' : '200 PASSED';
    rcB.textContent = s === 'flaky' || s === 'failed' ? '+ TRACE OF THE RETRY' : '';
    paint(rcA, s === 'failed' ? 'rose' : s === 'flaky' ? 'amber' : s === 'passed' ? 'green' : '');
    if (s === 'failed') rcB.textContent = 'NO RETRY, SO NO TRACE';
  }
  [wf, rc].forEach((c) => readable(c));

  /* ---------- helpers ---------- */
  function tag(text: string, at: [number, number, number], c: Color, life = 1.6) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  const FLAKE_AT: [number, number, number] = [MX[1], 200, 0]; // open floor in front of the machines
  const above = (o: Prism, dz = 40): [number, number, number] => [o.x, o.y, o.z0 + o.H + dz];
  const routeLen = (r: Way[]) => r.slice(1).reduce((d, p, i) => d + Math.hypot(p[0] - r[i][0], p[1] - r[i][1], p[2] - r[i][2]), 0);
  const leg = (route: Way[], c: Color, dur: number, size?: number) => m.send(route, c, { speed: routeLen(route) / dur, size });
  function label(n: number) {
    MACH.forEach((o, i) => m.setLabel(o, n === 1 && i === 0 ? 'CI MACHINE' : `SHARD ${i + 1}/${n}`, n === 1 && i === 0 ? 'FRESH LINUX VM' : ''));
  }
  const lit = (n: number, w: number) => MACH.slice(0, n).flatMap((_, i) => WORK[i].slice(0, w));
  const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  const now = { shards: 1, workers: 1 };
  const spark = () => {
    const o = pick(lit(now.shards, now.workers));
    if (o && o.alpha > 0.5) m.burst(o.x, o.y, o.z0 + o.H, 'cyan', 4);
  };

  /* ---------- what each chapter shows ---------- */
  type Want = { shards?: number; workers?: number; merge?: boolean; report?: boolean; steps?: boolean; summary?: boolean };
  function scene(t: gsap.core.Timeline, w: Want) {
    const show = (on: boolean, ...ps: Prism[]) => (on ? m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, 0, ...ps.filter((o) => o.alpha > 0.01)));
    const n = w.shards ?? 0;
    const wk = w.workers ?? 0;
    show(true, plinth, laptop, gh);
    m.drawTrace(t, 0.6, true, TR.lg);
    m.drawTrace(t, 0.6, n > 0, TR.gm);
    show(n > 0, ...MACH.slice(0, n));
    show(false, ...MACH.slice(n));
    WORK.forEach((ws, i) => {
      show(i < n, ...ws.slice(0, wk));
      show(false, ...ws.slice(i < n ? wk : 0));
    });
    show(!!w.merge, merge);
    show(!!w.report, report);
    m.drawTrace(t, 0.6, !!w.merge && !!w.report, TR.mr);
    m.fade(t, 0, !!w.steps, wf);
    m.fade(t, 0, !!w.summary, rc);
    t.add(() => {
      label(Math.max(1, n));
      now.shards = n;
      now.workers = wk;
    }, 0);
  }

  /** the tests' part of a run on `t` from `at`, lasting `dur` s: workers spark; a flaky test on the last shard fails,
   *  then (with retries) passes on retry #1 with a trace. Returns whether the run ends red. */
  function testPhase(t: gsap.core.Timeline, at: number, dur: number, r: Run) {
    const n = Math.round(dur / 0.08);
    for (let i = 0; i < n; i++) t.add(spark, at + i * 0.08);
    if (!r.flaky) return false;
    const o = MACH[r.shards - 1];
    const mid = at + dur * 0.4;
    t.add(() => (m.burst(o.x, o.y, o.z0 + o.H + 14, 'rose', 18), tag(`SHARD ${r.shards}/${r.shards} · checkout.spec FAILED`, FLAKE_AT, 'rose', r.retries ? 1.2 : 2.4)), mid);
    if (!r.retries) return true;
    t.add(() => tag('RETRY #1 · RECORDING A TRACE', FLAKE_AT, 'amber', 1.2), mid + 1.3);
    t.add(() => (m.burst(o.x, o.y, o.z0 + o.H + 14, 'green', 14), tag('PASSED ON RETRY · MARKED FLAKY', FLAKE_AT, 'amber', 2)), mid + 2.6);
    return false;
  }

  /** a whole pipeline on `t` from `at`: push, start the job on every shard, steps, tests, reports. Returns the end time. */
  function pipeline(t: gsap.core.Timeline, at: number, r: Run) {
    const ms = MACH.slice(0, r.shards);
    t.add(() => (tick(0), setReport('blank'), tag('git push', above(laptop), 'cyan', 1), leg(toGh, 'cyan', 0.5)), at);
    t.add(() => (tag('workflow started', above(gh), 'mag', 1.2), ms.forEach((o) => leg(toMach(o), 'mag', 0.5))), at + 0.6);
    [1, 2, 3, 4].forEach((s, i) => t.add(() => tick(s), at + 1.2 + i * 0.3));
    const test = at + 2.4;
    const dur = Math.max(0.8, Math.min(4.5, 4.5 * (SUITE / (r.shards * r.workers)) / SUITE)) + (r.flaky ? 2.6 : 0);
    const red = testPhase(t, test, dur, r);
    const end = test + dur;
    t.add(() => tick(5), end);
    if (r.shards > 1) {
      t.add(() => ms.forEach((o) => leg([R(o), R(merge)], 'blue', 0.6, 3)), end + 0.1);
      t.add(() => (tag('blob reports → one HTML', [merge.x, merge.y + 80, 0], 'blue', 1.4), leg([R(merge), ...m.run(TR.mr), R(report)], 'green', 0.4)), end + 0.8);
    } else t.add(() => leg([R(MACH[0]), R(report)], 'green', 0.8), end + 0.1);
    const done = end + 1.3;
    t.add(() => {
      tick(6);
      setReport(red ? 'failed' : r.flaky ? 'flaky' : 'passed');
      m.burst(report.x, report.y, report.H + 20, red ? 'rose' : r.flaky ? 'amber' : 'green', 16);
      const how = `${r.shards} SHARD${r.shards > 1 ? 'S' : ''} × ${r.workers} WORKER${r.workers > 1 ? 'S' : ''}`;
      k.readout('THE PIPELINE', red ? 'RED ✗' : r.flaky ? 'GREEN · 1 FLAKY' : 'GREEN ✓', `${fmtMin(minutes(r))} WALL TIME · ${how}`, red ? 'rose' : r.flaky ? 'amber' : 'green');
    }, done);
    return done;
  }

  /* ---------- your turn ---------- */
  const you: Run = { shards: 4, workers: 1, retries: 2, flaky: false };
  function applyYou() {
    m.toggle(true, ...MACH.slice(0, you.shards));
    m.toggle(false, ...MACH.slice(you.shards));
    WORK.forEach((ws, i) => {
      m.toggle(true, ...(i < you.shards ? ws.slice(0, you.workers) : []));
      m.toggle(false, ...ws.slice(i < you.shards ? you.workers : 0));
    });
    m.toggle(you.shards > 1, merge);
    label(you.shards);
    now.shards = you.shards;
    now.workers = you.workers;
    k.readout('THE PIPELINE', 'READY', `ABOUT ${fmtMin(minutes(you))} · PRESS RUN`, 'cyan');
  }

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Push',
      title: 'A push opens a pull request',
      body: '<p>You commit your new test on a branch and run <code>git push</code>. On GitHub you open a <b>pull request</b>: please check these commits and merge them into <code>main</code>.</p><p>The PR starts a <b>GitHub Actions workflow</b>. Your tests run on a CI machine, and the result shows as a check on the PR.</p>',
      enter: () => (tick(0), setReport('blank')),
      build(t) {
        m.fold(t, 0, HOME);
        scene(t, { shards: 1 });
        t.add(() => (tag('git push -u origin test/cart', above(laptop), 'cyan', 1.6), leg(toGh, 'cyan', 0.6)), 2.4);
        t.add(() => (tag('PULL REQUEST', above(gh), 'mag', 1.6), leg(toMach(MACH[0]), 'mag', 0.6)), 3.2);
        t.add(() => m.burst(MACH[0].x, MACH[0].y, MACH[0].H + 10, 'mag', 12), 3.8);
        noteAt(k, m, t, 4.2, [gh.x, gh.y + 35, 30], [-40, 130], ['every push or PR', 'starts your CI tests'], 'mag');
      },
    },
    {
      mark: 'Steps',
      title: 'A fresh machine, step by step',
      body: '<p>The CI machine starts <b>empty</b>. So the job installs everything: get the code, install Node, <code>npm ci</code>, then <code>npx playwright install --with-deps</code> for the browsers.</p><p>Then <code>npx playwright test</code>. Last, it uploads <code>playwright-report/</code> with <code>if: ${{ !cancelled() }}</code>, so a failed run keeps its report.</p>',
      enter: () => (tick(0), setReport('blank')),
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, { shards: 1, workers: 1, report: true, steps: true });
        STEPS.forEach((_, i) => t.add(() => tick(i + 1), 1.4 + i * 0.5));
        t.add(() => leg([R(MACH[0]), R(report)], 'green', 0.8), 4);
        noteAt(k, m, t, 4.4, [report.x, report.y + 25, 30], [-60, 120], ['the machine is deleted after the job:', 'no upload, no report'], 'green');
      },
    },
    {
      mark: 'Workers',
      title: 'Workers: more tests at once on one machine',
      body: '<p>A <b>worker</b> is a test process with its own browser. Workers run test files at the same time on <b>one</b> machine. The default is 50% of the CPU cores.</p><p>The generated config sets <code>workers: 1</code> on CI for stability. Raise it once the suite is stable: 2 workers roughly halve the test time. Too many overload the CPU.</p>',
      enter: () => (tick(0), setReport('blank')),
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, { shards: 1, workers: 1, report: true });
        t.add(() => k.readout('ONE MACHINE · 1 WORKER', fmtMin(minutes({ shards: 1, workers: 1, retries: 0, flaky: false })), '40 MIN OF TESTS + SETUP', 'rose'), 1.4);
        m.raise(t, 3.2, WORK[0][1]);
        t.add(() => (now.workers = 2), 3.2);
        t.add(() => k.readout('ONE MACHINE · 2 WORKERS', fmtMin(minutes({ shards: 1, workers: 2, retries: 0, flaky: false })), 'THE TESTS SPLIT BETWEEN TWO PROCESSES', 'amber'), 3.6);
        noteAt(k, m, t, 3.8, [MACH[0].x, MACH[0].y + 30, 50], [-150, 150], ['workers = cashiers', 'in ONE shop'], 'cyan');
      },
      ambient: () => clock.loop(spark, 0.12),
    },
    {
      mark: 'Shards',
      title: 'Shards: split the suite across machines',
      body: '<p><b>Sharding</b> starts more machines. A matrix runs 4 jobs, and each runs <code>npx playwright test --shard=i/4</code>: a quarter of the tests. The 40 minutes of tests become about 10.</p><p>Each shard only knows its own tests. It uploads a <b>blob report</b>. A last job runs <code>merge-reports</code> to make <b>one</b> HTML report.</p>',
      enter: () => (tick(0), setReport('blank')),
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, { shards: 4, workers: 1, merge: true, report: true, summary: true });
        t.add(() => MACH.slice(0, 4).forEach((o) => leg(toMach(o), 'mag', 0.6)), 1.4);
        t.add(() => tag('--shard=1/4', above(MACH[0], 50), 'mag', 2), 2);
        t.add(() => MACH.slice(0, 4).forEach((o) => leg([R(o), R(merge)], 'blue', 0.7, 3)), 3.4);
        t.add(() => (leg([R(merge), ...m.run(TR.mr), R(report)], 'green', 0.5), setReport('passed')), 4.2);
        t.add(() => k.readout('4 SHARDS × 1 WORKER', fmtMin(minutes({ shards: 4, workers: 1, retries: 0, flaky: false })), '10 MIN OF TESTS + SETUP + THE MERGE JOB', 'green'), 4.6);
        noteAt(k, m, t, 4.8, [MACH[3].x, MACH[3].y + 30, 50], [-60, 170], ['shards = more shops', 'each with its own cashiers'], 'blue');
      },
      ambient: () => clock.loop(spark, 0.1),
    },
    {
      mark: 'Retries',
      title: 'A flaky test: retry, trace, report',
      body: '<p>With <code>retries: process.env.CI ? 2 : 0</code>, a failed test gets more tries on CI. Fails first, then passes: Playwright marks it <b>flaky</b>, and the run stays green.</p><p><code>trace: \'on-first-retry\'</code> records a trace on that retry. It lands in the uploaded report, so you can see what went wrong.</p>',
      enter: () => (tick(0), setReport('blank')),
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, { shards: 4, workers: 1, merge: true, report: true, summary: true });
        pipeline(t, 1.2, { shards: 4, workers: 1, retries: 2, flaky: true });
        noteAt(k, m, t, 9.6, [report.x, report.y + 25, 30], [-80, 130], ['flaky is a warning, not a pass:', 'open the trace and fix it'], 'amber');
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: run the pipeline',
      body: '<p>Pick the shards, workers and retries, switch on a flaky test, then <b>run the pipeline</b>. Watch the wall time and the result.</p><p>Find the setting that finishes fastest. Then turn retries off with a flaky test and see the run go red.</p>',
      enter: () => {
        Object.assign(you, { shards: 4, workers: 1, retries: 2, flaky: false });
        tick(0);
        setReport('blank');
      },
      try: () =>
        slider('sh', 'Shards (machines)', 1, 8, you.shards, '') +
        slider('wk', 'Workers per machine', 1, 4, you.workers, '') +
        slider('re', 'Retries on CI', 0, 2, you.retries, '') +
        toggle('fl', 'A flaky test in the suite', you.flaky) +
        button('go', 'Run the pipeline', 'primary'),
      onTry() {
        const bind = (id: string, key: 'shards' | 'workers' | 'retries') =>
          k.ui.bind(id, '', (v) => {
            k.finishBuild();
            you[key] = v;
            applyYou();
          });
        bind('sh', 'shards');
        bind('wk', 'workers');
        bind('re', 'retries');
        k.ui.toggle('fl', (on) => {
          k.finishBuild();
          you.flaky = on;
          applyYou();
        });
        k.ui.click('go', () => {
          k.finishBuild();
          applyYou();
          k.rerun('pipeline', (t) => pipeline(t, 0.1, { ...you }));
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, { shards: 4, workers: 1, merge: true, report: true, steps: true, summary: true });
        t.add(() => k.readout('THE PIPELINE', 'READY', `ABOUT ${fmtMin(minutes(you))} · PRESS RUN`, 'cyan'), 1.4);
      },
      ambient: () => clock.loop(spark, 0.2),
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      tick(0);
      setReport('blank');
      label(1);
      now.shards = 1;
      now.workers = 1;
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of a Playwright CI pipeline: a git push opens a pull request, GitHub Actions runs the job’s steps on fresh machines, workers and shards split the tests, a flaky test is retried with a trace, and the shards’ reports merge into one HTML report.',
  titleBlock: { title: 'FROM PUSH TO GREEN CHECK', drawing: 'QA-PG-05 · GIT & CI', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
