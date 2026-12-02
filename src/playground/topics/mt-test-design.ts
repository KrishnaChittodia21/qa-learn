// Test design playground, "Fewer tests, more bugs found" as a model. The lesson's age field (REG-04: whole numbers
// 18–60 inclusive) lies on the floor as a number line, one tile per age 0–99, coloured into its three partitions.
// Tests are pins dropped onto tiles; each pin sends its value to the code-under-test block at the back and lights
// green (as specified) or rose (the code disagrees with the spec). The code hides an off-by-one: `age > 18`.
// One value per partition passes and misses it; boundary values find it. The last chapter hands over the bug and
// the technique.
import { button, seg } from '../engine/controls';
import type { Pose, Prism, Tag } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: -0.1, el: 0.66, zoom: 0.96, fx: 0, fy: -70 };

/* ---------- the rule, the bugs and the test sets (the lesson's numbers) ---------- */
const spec = (a: number) => a >= 18 && a <= 60;
type Bug = 'gt18' | 'ge17' | 'lt60' | 'le61';
const BUG: Record<Bug, { code: string; rule: (a: number) => boolean }> = {
  gt18: { code: 'age > 18 && age <= 60', rule: (a) => a > 18 && a <= 60 },
  ge17: { code: 'age >= 17 && age <= 60', rule: (a) => a >= 17 && a <= 60 },
  lt60: { code: 'age >= 18 && age < 60', rule: (a) => a >= 18 && a < 60 },
  le61: { code: 'age >= 18 && age <= 61', rule: (a) => a >= 18 && a <= 61 },
};
type Tech = 'random' | 'ep' | 'bva2' | 'bva3' | 'both';
const SETS: Record<Exclude<Tech, 'random'>, number[]> = {
  ep: [10, 35, 75],
  bva2: [17, 18, 60, 61],
  bva3: [16, 17, 18, 19, 59, 60, 61, 62],
  both: [10, 17, 18, 35, 60, 61, 75],
};
const TECH_NAME: Record<Tech, string> = { random: '3 RANDOM VALUES', ep: 'ONE PER PARTITION', bva2: '2-VALUE BVA', bva3: '3-VALUE BVA', both: 'EP + 2-VALUE BVA' };
/** the values whose result differs from the spec: the tests that find the bug */
const fails = (vals: number[], bug: Bug) => vals.filter((v) => BUG[bug].rule(v) !== spec(v));
const randomSet = () => {
  const s = new Set<number>();
  while (s.size < 3) s.add(Math.floor(Math.random() * 100));
  return [...s].sort((a, b) => a - b);
};
// the story's claim: one per partition misses every off-by-one; 2-value boundaries find each one
console.assert(fails(SETS.ep, 'gt18').length === 0 && fails(SETS.bva2, 'gt18').join() === '18', 'EP must miss and BVA must find the default bug');
console.assert((Object.keys(BUG) as Bug[]).every((b) => !fails(SETS.ep, b).length && fails(SETS.bva2, b).length === 1), 'every off-by-one: EP misses, 2-value BVA finds');

/* ---------- the line, in world units ---------- */
const STEP = 10;
const X = (v: number) => -495 + v * STEP;
const LY = 70; // the line's centre
const TILE = { w: 8.5, d: 56, h: 8 };
const pinH = (v: number) => 26 + (v % 4) * 30; // neighbours stand at different heights so their tags never touch
const partTone = (v: number): Color => (spec(v) ? 'cyan' : 'amber');
const TYPES = ['"abc"', '25.5', 'BLANK'];

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: 0, y: -30, w: 1060, d: 460, label: 'AGE FIELD · ONE TILE PER VALUE' });
  const TILES: Prism[] = [...Array(100)].map((_, v) =>
    m.box({ x: X(v), y: LY, ...TILE, shadow: false, ...(v === 39 ? { spec: 'THE INPUT SPACE: one tile per age from 0 to 99. Every tile is a value someone could type.' } : {}) }),
  );
  const code = m.box({ x: 20, y: -200, w: 150, d: 90, h: 64, label: 'CODE UNDER TEST', sub: 'ACCEPT(AGE)', tone: 'blue', spec: 'CODE UNDER TEST: the function behind the age field. It should accept 18 to 60 and reject the rest.' });
  const PINS: Prism[] = [...Array(8)].map((_, i) =>
    m.box({ x: 0, y: LY, z0: TILE.h, w: 7, d: 7, h: 40, tone: 'blue', shadow: false, depthBias: 2, ...(i === 0 ? { spec: 'A TEST: a pin on the value it types into the field. Green: the code did what the spec says. Rose: it did not, a bug.' } : {}) }),
  );
  const TYPE_BOX: Prism[] = TYPES.map((s, i) =>
    m.box({ x: -40 + i * 120, y: 172, w: 60, d: 34, h: 20, label: s, labelAt: 'front', tone: 'amber', ...(i === 0 ? { spec: 'INVALID TYPES: text, a decimal and a blank field are partitions too. One test each, so one error cannot hide another.' } : {}) }),
  );

  // the spec and the code, on a card at the back left
  const cd = card(k, m, { x: 370, y: -220, z: 70, w: 360, h: 112, face: 'full', centred: true, spec: 'THE RULE: what the spec asks for, and the line of code that is meant to do it.' });
  txt(k, cd.g, 16, 22, 'SPEC REG-04', 'tpg-lbl-s');
  txt(k, cd.g, 16, 44, 'AGE: WHOLE NUMBER, 18–60 INCLUSIVE', 'tpg-lbl');
  txt(k, cd.g, 16, 72, 'THE CODE', 'tpg-lbl-s');
  const codeLine = txt(k, cd.g, 16, 94, '', 'tpg-lbl');
  readable(cd, 13);
  const HIDDEN = 'if ( ? ? ? )   // a bug hides here';
  const setCode = (s: string, c: Color | '' = '') => {
    codeLine.textContent = s;
    codeLine.style.fill = c ? `var(--${c})` : '';
  };
  setCode(HIDDEN);

  /* ---------- helpers ---------- */
  const show = (t: gsap.core.Timeline, on: boolean, ...ps: Prism[]) => (on ? m.raise(t, 0.15, ...ps.filter((o) => o.alpha < 0.99)) : m.lower(t, 0, ...ps.filter((o) => o.alpha > 0.01)));
  const toneTiles = (on: boolean) => TILES.forEach((o, v) => m.tone(o, on ? partTone(v) : ''));
  const pinTags = new Map<number, Tag>();
  const clearPinTags = () => (pinTags.forEach((tg) => m.untag(tg)), pinTags.clear());
  const pinTag = (v: number, c?: Color) => {
    const old = pinTags.get(v);
    if (old) m.untag(old);
    pinTags.set(v, m.tag(X(v), LY, TILE.h + pinH(v) + 14, String(v), c));
  };
  function partTags() {
    m.tag(X(8.5), LY + 60, 0, 'TOO YOUNG · 0–17', 'amber');
    m.tag(X(39), LY + 60, 0, 'VALID · 18–60', 'cyan');
    m.tag(X(80), LY + 60, 0, 'TOO OLD · 61+', 'amber');
  }
  const R = m.roof;

  /** drop pins on `vals` from `at`, then run them one by one against `bug`; returns when the last result is in */
  function runSet(t: gsap.core.Timeline, at: number, vals: number[], bug: Bug, types = false) {
    const used = PINS.slice(0, vals.length);
    vals.forEach((v, i) => (used[i].H = pinH(v))); // read by raise below, at build time
    t.add(() => {
      clearPinTags();
      vals.forEach((v, i) => ((used[i].x = X(v)), m.tone(used[i], 'blue')));
    }, at);
    m.raise(t, at + 0.05, ...used);
    vals.forEach((v, i) => t.add(() => pinTag(v), at + 0.5 + i * 0.08));
    if (types) {
      t.add(() => TYPE_BOX.forEach((o) => m.tone(o, 'amber')), at);
      m.raise(t, at + 0.1, ...TYPE_BOX.filter((o) => o.alpha < 0.99));
    }
    let s = at + 1.1;
    const run = (o: Prism, ok: boolean, done: () => void) => {
      t.add(() => m.send([R(o), R(code)], 'blue', { speed: 1100, onDone: () => m.send([R(code), R(o)], ok ? 'green' : 'rose', { speed: 1100 }) }), s);
      t.add(done, s + 0.95);
      s += 0.32;
    };
    vals.forEach((v, i) => {
      const ok = BUG[bug].rule(v) === spec(v);
      run(used[i], ok, () => {
        m.tone(used[i], ok ? 'green' : 'rose');
        pinTag(v, ok ? 'green' : 'rose');
        if (!ok) m.burst(X(v), LY, TILE.h + pinH(v), 'rose', 18);
      });
    });
    if (types) TYPE_BOX.forEach((o) => run(o, true, () => m.tone(o, 'green')));
    return s + 0.8;
  }
  const result = (vals: number[], bug: Bug): [string, Color] => {
    const f = fails(vals, bug);
    return f.length ? [`BUG FOUND BY ${f.join(', ')} · ${vals.length} TESTS`, 'rose'] : [`BUG MISSED · ${vals.length} TESTS`, 'amber'];
  };

  /* ---------- what each chapter starts from ---------- */
  function scene(t: gsap.core.Timeline, w: { parts?: boolean; types?: boolean; code?: string; codeTone?: Color }) {
    t.add(() => {
      clearPinTags();
      setCode(w.code ?? HIDDEN, w.codeTone ?? '');
    }, 0);
    show(t, false, ...PINS, ...(w.types ? [] : TYPE_BOX));
    show(t, true, plinth, code);
    TILES.forEach((o, v) => o.alpha < 0.99 && m.raise(t, 0.3 + v * 0.012, o));
    if (cd.alpha < 0.99) m.fade(t, 0.8, true, cd);
    t.add(() => toneTiles(!!w.parts), 0.2);
    if (w.parts) t.add(partTags, 1);
  }

  /* ---------- your turn ---------- */
  const you: { bug: Bug; tech: Tech } = { bug: 'gt18', tech: 'ep' };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Every value',
      title: 'You cannot test every value',
      body: '<p>The spec says: <b>age must be a whole number from 18 to 60</b>. Each tile is one age someone could type. Here are just 0 to 99.</p><p>A field that takes up to 999 has 1,000 inputs. Add a 200-country dropdown and it is <b>200,000</b> combinations. Exhaustive testing is impossible, so we choose.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        scene(t, {});
        t.add(() => {
          m.tag(X(0), LY + 60, 0, '0');
          m.tag(X(99), LY + 60, 0, '99');
        }, 2);
        t.add(() => k.readout('THE AGE FIELD', '100 VALUES SHOWN', 'UP TO 999 × 200 COUNTRIES = 200,000 TESTS', 'blue'), 2.2);
        noteAt(k, m, t, 2.6, [20, -245, 64], [-260, -30], ['a bug hides in here:', 'which values will find it?'], 'blue');
      },
      ambient: () => clock.loop(() => m.burst(X(Math.floor(Math.random() * 100)), LY, TILE.h, 'blue', 5), 0.25),
    },
    {
      mark: 'Partitions',
      title: 'Equivalence partitioning: one value per class',
      body: '<p>The code treats every age in a group the same way. These groups are <b>partitions</b>: too young (0–17), valid (18–60) and too old (61+).</p><p>So one value per partition is enough: <b>10, 35 and 75</b>. Three tests, 100% coverage. All pass. But the bug is still there.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, { parts: true });
        const e = runSet(t, 1.4, SETS.ep, 'gt18');
        t.add(() => k.readout('ONE PER PARTITION', '3 TESTS · ALL PASS', '100% EP COVERAGE · THE BUG IS STILL HIDDEN', 'amber'), e);
        noteAt(k, m, t, e + 0.2, [X(35), LY, TILE.h + pinH(35)], [-150, -90], ['35 stands for all of 18–60:', '20, 30, 40 would add nothing'], 'cyan');
      },
    },
    {
      mark: 'Boundaries',
      title: 'Boundary values: bugs live at the edges',
      body: '<p>Developers rarely get the middle wrong. They type <code>&gt;</code> where they meant <code>&gt;=</code>. <b>Boundary value analysis</b> tests the edges of each partition.</p><p>2-value BVA takes each edge and its neighbour across the border: <b>17, 18, 60, 61</b>. Test 18 is rejected. Bug found: the code says <code>age &gt; 18</code>.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, az: -0.05 });
        scene(t, { parts: true });
        const e = runSet(t, 1.4, SETS.bva2, 'gt18');
        t.add(() => setCode(`if (${BUG.gt18.code})`, 'rose'), e - 0.6);
        t.add(() => k.readout('2-VALUE BVA', 'BUG FOUND BY 18', '4 TESTS · 18 IS VALID BUT THE CODE REJECTS IT', 'rose'), e);
        noteAt(k, m, t, e + 0.2, [X(18), LY, TILE.h + pinH(18)], [-30, -120], ['18 rejected:', '> should be >='], 'rose');
      },
    },
    {
      mark: '3-value',
      title: '3-value BVA: both neighbours',
      body: '<p><b>3-value BVA</b> takes each boundary value and <b>both</b> its neighbours. 17 and 18 are both boundary values, so one border gives four: 16, 17, 18, 19.</p><p>Eight tests instead of four. It is stronger: if <code>x &lt;= 10</code> was typed as <code>x == 10</code>, only 3-value tests 9 and sees it.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, az: -0.05 });
        scene(t, { parts: true, code: `if (${BUG.gt18.code})`, codeTone: 'rose' });
        const e = runSet(t, 1.4, SETS.bva3, 'gt18');
        t.add(() => k.readout('3-VALUE BVA', 'BUG FOUND BY 18', '8 TESTS · 16–19 AND 59–62', 'rose'), e);
        noteAt(k, m, t, e + 0.2, [X(62), LY, TILE.h + pinH(62)], [150, -20], ['four values per border', 'two borders: 8 tests'], 'cyan');
      },
    },
    {
      mark: 'Combine',
      title: 'Combine them: a small, strong set',
      body: '<p>The four boundary values already hit every number partition: 17 is too young, 18 and 60 are valid, 61 is too old.</p><p>Add one test for each <b>invalid type</b>: text, a decimal, a blank. Each runs on its own, so one error cannot hide another. <b>Seven tests</b>, every partition and every boundary.</p>',
      build(t) {
        m.pose(t, 0, { ...HOME, az: -0.08 });
        scene(t, { parts: true, types: true, code: `if (${BUG.gt18.code})`, codeTone: 'rose' });
        const e = runSet(t, 1.4, SETS.bva2, 'gt18', true);
        t.add(() => k.readout('EP + BVA', '7 TESTS · BUG FOUND BY 18', 'EVERY PARTITION AND EVERY BOUNDARY COVERED', 'rose'), e);
        noteAt(k, m, t, e + 0.2, [200, 189, 0], [-110, 60], ['invalid types: one per test', 'so errors cannot mask each other'], 'amber');
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: hide a bug, pick the tests',
      body: '<p>Choose where the off-by-one hides, and which values to test. Then <b>run the tests</b>.</p><p>Random values and one-per-partition almost always miss it. Boundary values find every one, with only four tests.</p>',
      enter: () => Object.assign(you, { bug: 'gt18', tech: 'ep' }),
      try: () =>
        seg('bug', 'Hidden bug', [['gt18', 'age > 18'], ['ge17', 'age >= 17'], ['lt60', 'age < 60'], ['le61', 'age <= 61']], you.bug) +
        seg('tech', 'Test values', [['random', '3 random'], ['ep', 'One per partition'], ['bva2', '2-value BVA'], ['bva3', '3-value BVA'], ['both', 'EP + BVA']], you.tech) +
        button('run', 'Run the tests', 'primary'),
      onTry() {
        const showBug = () => setCode(`if (${BUG[you.bug].code})`, 'rose');
        k.ui.seg('bug', (v) => {
          k.finishBuild();
          you.bug = v as Bug;
          showBug();
        });
        k.ui.seg('tech', (v) => {
          k.finishBuild();
          you.tech = v as Tech;
        });
        k.ui.click('run', () => {
          k.finishBuild();
          k.readout();
          k.fadeNotes();
          const vals = you.tech === 'random' ? randomSet() : SETS[you.tech];
          const { bug, tech } = you;
          k.rerun('tests', (t) => {
            m.lower(t, 0, ...PINS.filter((o) => o.alpha > 0.01));
            t.add(clearPinTags, 0);
            const e = runSet(t, 0.6, vals, bug);
            t.add(() => {
              const [v, c] = result(vals, bug);
              k.readout(TECH_NAME[tech], v, `VALUES ${vals.join(', ')}`, c);
            }, e);
          });
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t, { parts: true, code: `if (${BUG[you.bug].code})`, codeTone: 'rose' });
        t.add(() => k.readout('YOUR TESTS', 'PICK A BUG AND A TECHNIQUE', 'THEN PRESS RUN THE TESTS', 'blue'), 1.6);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      pinTags.clear();
      toneTiles(false);
      PINS.forEach((o) => m.tone(o, 'blue'));
      TYPE_BOX.forEach((o) => m.tone(o, 'amber'));
      setCode(HIDDEN);
    },
  };
}

const script: TopicScript = {
  label: 'A 3D number line of ages 0 to 99 coloured into three partitions, with test pins dropped on chosen values and run against code that hides an off-by-one bug at 18: one value per partition misses it, boundary values find it.',
  titleBlock: { title: 'FEWER TESTS, MORE BUGS', drawing: 'QA-PG-11 · TEST DESIGN', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
