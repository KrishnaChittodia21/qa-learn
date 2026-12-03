// AI basics playground, "How an LLM writes" as a model. The prompt is split into token blocks that sit in a fixed-size
// context tray (back left). The model block (centre back) lists its next-token guesses as three probability bars; one
// is picked and flies down into an answer row. Two runs of the same prompt pick differently at one step and end in
// different answers; a long chat overfills the tray and the oldest tokens (a rule you gave) fall out; a confident
// made-up Playwright method is stopped by a verify gate; a structured prompt shifts the bars towards the real method.
// The last chapter samples 5 runs at a chosen temperature with a vague or structured prompt, all computed for real.
import { button, seg } from '../engine/controls';
import type { Pose, Prism, Tone } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { noteAt } from '../kit/iso-found';

const HOME: Pose = { az: -0.18, el: 0.8, zoom: 0.92, fx: 0, fy: 10 };
const ES = ' '; // the display font collapses normal spaces

/* ---------- the lesson's numbers ---------- */
type Cand = [string, number];
type Step = { cands: [Cand, Cand, Cand]; pick: 0 | 1 | 2 };
const st = (a: Cand, b: Cand, c: Cand, pick: 0 | 1 | 2 = 0): Step => ({ cands: [a, b, c], pick });
const PROMPT = ['List', 'negative', 'tests', 'for', 'check', 'out'];
// the lesson's two runs of one prompt: run 1 takes the top token every time, run 2 takes the second one once
const RUN1: Step[] = [
  st(['1.', 41], ['Test', 22], ['Here', 18]),
  st(['Leave', 38], ['Submit', 30], ['Enter', 14]),
  st(['Postal', 35], ['First', 33], ['Last', 20]),
  st(['Code', 88], ['Zip', 6], ['field', 3]),
  st(['empty', 72], ['blank', 15], ['as', 6]),
];
const RUN2: Step[] = [
  RUN1[0],
  st(['Leave', 38], ['Submit', 30], ['Enter', 14], 1),
  st(['with', 52], ['the', 28], ['all', 12]),
  st(['all', 61], ['every', 22], ['no', 9]),
  st(['fields', 80], ['inputs', 11], ['boxes', 4]),
  st(['empty', 70], ['blank', 18], ['cleared', 5]),
];
const said = (r: Step[]) => r.map((s) => s.cands[s.pick][0]).join(' ');
console.assert(said(RUN1) === '1. Leave Postal Code empty' && said(RUN2) === '1. Submit with all fields empty', 'the lesson’s two runs');
// a long chat: the rule given first falls out of a 6-token tray as the pasted spec comes in
const CHAT = ['Use', 'data-test', 'locators', 'List', 'negative', 'tests', 'spec p.1', 'p.2', 'p.3'];
const WIN = 6;
console.assert(CHAT.slice(CHAT.length - WIN).every((w) => !['Use', 'data-test', 'locators'].includes(w)), 'the rule is gone');

/* ---------- "check the cart badge": real and made-up methods ---------- */
type Meth = 'toHaveText' | 'toBeVisible' | 'toBeDisplayed';
const REAL: Record<Meth, boolean> = { toHaveText: true, toBeVisible: true, toBeDisplayed: false }; // toBeDisplayed is WebdriverIO's
type Prompt = 'vague' | 'structured';
const ASK: Record<Prompt, string[]> = {
  vague: ['Check', 'the', 'cart', 'badge', 'is', 'shown'],
  structured: ['Role', 'Context', 'Task', 'Constraints', 'Format', 'Example'],
};
const GUESS: Record<Prompt, [Meth, number][]> = {
  vague: [['toBeDisplayed', 34], ['toHaveText', 31], ['toBeVisible', 20]],
  structured: [['toHaveText', 80], ['toBeVisible', 15], ['toBeDisplayed', 3]],
};
type Temp = 'low' | 'med' | 'high';
const T: Record<Temp, number> = { low: 0.2, med: 0.7, high: 1.5 };
/** temperature reshapes the guesses: p^(1/T), renormalised (low T sharpens, high T flattens) */
const temper = (g: [Meth, number][], temp: number): [Meth, number][] => {
  const w = g.map(([, p]) => Math.pow(p, 1 / temp));
  const sum = w.reduce((a, b) => a + b, 0);
  return g.map(([m], i) => [m, (w[i] / sum) * 100]);
};
/** a small seeded random (mulberry32), so a run can be replayed */
const rng = (seed: number) => () => {
  let x = (seed = (seed + 0x6d2b79f5) | 0);
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
function sample(prompt: Prompt, temp: Temp, seed: number, runs = 5): Meth[] {
  const ps = temper(GUESS[prompt], T[temp]);
  const r = rng(seed);
  return [...Array(runs)].map(() => {
    let u = r() * 100;
    for (const [m, p] of ps) if ((u -= p) <= 0) return m;
    return ps[0][0];
  });
}
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
console.assert(SEEDS.every((s) => sample('structured', 'low', s).every((x) => REAL[x])), 'structured + low: no made-up method');
console.assert(SEEDS.some((s) => new Set(sample('vague', 'high', s)).size > 1), 'vague + high: answers vary');
console.assert(Math.abs(temper(GUESS.vague, 1).reduce((a, [, p]) => a + p, 0) - 100) < 1e-9, 'tempered guesses add up to 100%');

/* ---------- the layout, in world units ---------- */
const BACK = -140;
const TOK = (i: number) => -460 + i * 84;
const BAR_X = [245, 360, 470];
const BAR_H = 130;
const ROW_Y = [0, 140];
const SLOT = (i: number) => -440 + i * 110;
const GATE = { x: 360, y: 95 };
const CARD = (i: number) => -440 + i * 150;

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: 0, y: 0, w: 1000, d: 470, label: 'HOW AN LLM WRITES · ONE TOKEN AT A TIME' });
  const tray = m.box({ x: -250, y: BACK, w: 500, d: 84, h: 6, ground: true, glass: 0.3, look: 'none', spec: 'THE CONTEXT WINDOW: prompt, pasted files, chat so far and the answer must all fit. When it is full, the oldest tokens drop out.' });
  const toks = PROMPT.map((_, i) => m.prism({ x: TOK(i), y: BACK, base: [[-32, -24], [32, -24], [32, 24], [-32, 24]], h: 18, tone: 'blue', look: 'none', z0: 6, spec: 'A TOKEN: a word piece. About 4 characters of English each; code and JSON cost more.' }));
  const model = m.box({ x: 60, y: BACK, w: 110, d: 90, h: 70, look: 'none', label: 'MODEL', sub: 'cut-off date', spec: 'THE MODEL: learned which text tends to follow which. No live lookup of your app or the docs unless a tool is used.' });
  const bars = BAR_X.map((x, i) => m.box({ x, y: BACK, w: 44, d: 44, h: BAR_H, look: 'none', labelAt: i === 2 ? 'front' : 'top', spec: 'A NEXT-TOKEN GUESS: its height is how likely the model thinks it is.' }));
  const rows = ROW_Y.map((y) => [...Array(6)].map((_, i) => m.box({ x: SLOT(i), y, w: 92, d: 44, h: 10, look: 'none', spec: 'THE ANSWER: one token appended at a time.' })));
  const gate = m.box({ x: GATE.x, y: GATE.y, w: 120, d: 80, h: 30, look: 'none', labelAt: 'front', label: 'VERIFY', sub: 'docs · run it', spec: 'VERIFY: check names, fields and requirements against a source of truth: playwright.dev, the spec, the running app.' });
  const cards = [...Array(5)].map((_, i) => m.box({ x: CARD(i), y: GATE.y, w: 110, d: 56, h: 16, look: 'none', labelAt: i % 2 ? 'front' : 'top', spec: 'ONE RUN: the same prompt asked again.' }));
  const ALL: Prism[] = [tray, ...toks, model, ...bars, ...rows.flat(), gate, ...cards];

  /* ---------- helpers ---------- */
  const top = (o: Prism, dz = 30): [number, number, number] => [o.x, o.y, o.z0 + o.H + dz];
  function tag(text: string, at: [number, number, number], c: Color, life = 2) {
    const tg = m.tag(...at, text, c);
    clock.call(life, () => m.untag(tg));
  }
  function scene(t: gsap.core.Timeline, ...on: Prism[]) {
    if (plinth.alpha < 0.99) m.raise(t, 0, plinth);
    m.lower(t, 0, ...ALL.filter((o) => !on.includes(o) && o.alpha > 0.01));
    m.raise(t, 0.2, ...on.filter((o) => o.alpha < 0.99));
  }
  const words = (t: gsap.core.Timeline, at: number, ws: string[], c: Tone = 'blue') =>
    t.add(() => toks.forEach((o, i) => {
      m.setLabel(o, ws[i] ?? '');
      m.tone(o, c);
    }), at);
  /** the bars show three guesses: height is the probability */
  function guess(t: gsap.core.Timeline, at: number, cs: [string, number][]) {
    bars.forEach((b, i) => {
      const h = Math.max(6, (cs[i][1] / 100) * BAR_H);
      t.add(() => {
        m.setLabel(b, cs[i][0], `${Math.round(cs[i][1])}%`);
        m.tone(b, '');
        b.H = h;
      }, at);
      t.to(b, { alpha: 1, fill: 1, h, duration: 0.45, ease: 'power2.out' }, at);
    });
    t.add(() => m.tone(model, 'cyan'), at);
  }
  /** one guess is picked (green when it is the top one, amber when sampling took a lower one) and lands at `to` */
  function pick(t: gsap.core.Timeline, at: number, i: number, to: Prism, label: string, c?: Color) {
    const col: Color = c ?? (i === 0 ? 'green' : 'amber');
    t.add(() => {
      m.tone(bars[i], col);
      m.send([m.roof(bars[i]), [to.x, to.y, 40, 1]], col, { speed: 520 });
    }, at);
    t.add(() => {
      m.setLabel(to, label);
      m.tone(to, col === 'green' ? '' : col);
    }, at + 0.45);
    m.raise(t, at + 0.4, to);
  }
  /** play a run into answer row `r`, one step per `dt` seconds; returns when it is done */
  function play(t: gsap.core.Timeline, t0: number, run: Step[], r: number, dt = 1.1) {
    run.forEach((s, j) => {
      const at = t0 + j * dt;
      guess(t, at, s.cands);
      pick(t, at + 0.55, s.pick, rows[r][j], s.cands[s.pick][0]);
      if (s.pick) t.add(() => tag('sampled the 2nd guess', top(bars[s.pick], 40), 'amber', 3), at + 0.55);
    });
    const end = t0 + run.length * dt;
    t.add(() => m.tone(model, ''), end);
    return end;
  }
  const clearRows = (t: gsap.core.Timeline, at: number) => m.lower(t, at, ...rows.flat().filter((o) => o.alpha > 0.01));
  function gateSay(t: gsap.core.Timeline, at: number, label: string, sub: string, c: Tone) {
    t.add(() => {
      m.setLabel(gate, label, sub);
      m.tone(gate, c);
    }, at);
  }

  /* ---------- your turn ---------- */
  const you: { temp: Temp; prompt: Prompt } = { temp: 'med', prompt: 'vague' };
  let presses = 0;
  function runFive(t: gsap.core.Timeline, seed: number) {
    const { temp, prompt } = you;
    const g = temper(GUESS[prompt], T[temp]);
    const got = sample(prompt, temp, seed);
    words(t, 0, ASK[prompt], prompt === 'structured' ? 'cyan' : 'blue');
    guess(t, 0.1, g);
    gateSay(t, 0.1, 'VERIFY', 'docs · run it', '');
    m.lower(t, 0, ...cards.filter((o) => o.alpha > 0.01));
    got.forEach((meth, i) => {
      const at = 0.9 + i * 0.9;
      const bi = g.findIndex(([x]) => x === meth);
      pick(t, at, bi, cards[i], meth, 'blue');
      t.add(() => m.send([m.roof(cards[i]), [GATE.x, GATE.y, 40, 1]], REAL[meth] ? 'green' : 'rose', { speed: 600 }), at + 0.5);
      t.add(() => {
        m.tone(cards[i], REAL[meth] ? 'green' : 'rose');
        if (!REAL[meth]) {
          m.burst(GATE.x, GATE.y, 40, 'rose', 10);
          tag('✗ not in docs', top(cards[i], 26), 'rose', 4);
        }
      }, at + 0.85);
    });
    const end = 0.9 + got.length * 0.9 + 0.2;
    const diff = new Set(got).size;
    const caught = got.filter((x) => !REAL[x]).length;
    t.add(() => {
      m.tone(model, '');
      m.setLabel(gate, 'VERIFY', `${caught} caught`);
      m.tone(gate, caught ? 'rose' : 'green');
      k.readout(`${got.length} RUNS`, [`${diff}`, `DIFFERENT`, `ANSWER${diff === 1 ? '' : 'S'}`].join(ES), `${caught} MADE-UP API${caught === 1 ? '' : 'S'} CAUGHT AT VERIFY`, caught ? 'rose' : 'green');
    }, end);
  }

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Tokens',
      title: 'Your prompt is split into tokens',
      body: '<p>A model does not read words. It reads <b>tokens</b>: small pieces of text. A rule of thumb for English is about <b>4 characters per token</b>, so "checkout" can be two.</p><p>Everything goes into one <b>context window</b>, the tray: your prompt, pasted files, the chat so far and the answer it writes.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        words(t, 0, PROMPT);
        scene(t, tray, model);
        toks.forEach((o, i) => m.raise(t, 1.6 + i * 0.3, o));
        t.add(() => tag('"List negative tests for checkout"', [-250, BACK, 120], 'blue', 3), 1.2);
        t.add(() => k.readout('PROMPT', `${PROMPT.length}${ES}TOKENS`, 'WORD PIECES, NOT WORDS · ABOUT 4 CHARACTERS EACH', 'blue'), 3.8);
        noteAt(k, m, t, 4.2, top(toks[4], 10), { x: 330, y: 420 }, ['"checkout" became two tokens:', 'check + out'], 'blue');
      },
    },
    {
      mark: 'Next token',
      title: 'It picks the next token, again and again',
      body: '<p>The model looks at every token so far and lists likely <b>next tokens</b> with probabilities: "1." 41%, "Test" 22%, "Here" 18%. One is picked and appended, and the loop repeats.</p><p>It writes what is <b>plausible</b>, not what is checked. Without a tool it cannot look at your app or the docs.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        words(t, 0, PROMPT);
        scene(t, tray, ...toks, model);
        const e = play(t, 1.2, RUN1, 0);
        t.add(() => k.readout('NEXT TOKEN', `${RUN1.length}${ES}PICKS`, 'EACH ONE THE TOP GUESS · PLAUSIBLE, NOT VERIFIED', 'green'), e);
        noteAt(k, m, t, e + 0.3, [SLOT(4), ROW_Y[0], 10], { x: 600, y: 470 }, ['an answer is a chain', 'of likely guesses'], 'green');
      },
    },
    {
      mark: 'Two runs',
      title: 'Same prompt, two runs, two answers',
      body: '<p>Products usually <b>sample</b> among the likely tokens instead of always taking the top one. Run 2 took "Submit" (30%) where run 1 took "Leave" (38%), and the rest of the answer followed from there.</p><p><b>Temperature</b> sets how adventurous the sampling is. Brainstorm twice and merge; save output you need to repeat. When testing an AI feature, check rules, not one exact string.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        words(t, 0, PROMPT);
        scene(t, tray, ...toks, model);
        clearRows(t, 0);
        const e1 = play(t, 1, RUN1, 0, 0.7);
        const e2 = play(t, e1 + 0.6, RUN2, 1, 1);
        t.add(() => k.readout('SAME PROMPT', `2${ES}ANSWERS`, 'SAMPLING PICKS AMONG LIKELY TOKENS · TEMPERATURE SETS HOW BOLD', 'amber'), e2);
        noteAt(k, m, t, e2 + 0.3, [SLOT(1), ROW_Y[1], 10], { x: 560, y: 480 }, ['one different pick,', 'a different answer'], 'amber');
      },
    },
    {
      mark: 'Context',
      title: 'A full context window drops the oldest tokens',
      body: '<p>The tray has a fixed size. In a long chat you gave a rule first: "Use data-test locators". Then the prompt, then a pasted spec. When the tray is full, the <b>oldest tokens fall out</b>, and the answer ignores your rule.</p><p>Split work by feature, paste only what matters, <b>restate key rules near the end</b>, and start a fresh chat for a new task.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        words(t, 0, CHAT.slice(0, WIN));
        t.add(() => [0, 1, 2].forEach((i) => m.tone(toks[i], 'mag')), 0.01);
        scene(t, tray, ...toks, model);
        for (let s = 1; s <= CHAT.length - WIN; s++) {
          const at = 1.6 + (s - 1) * 1.3;
          t.add(() => m.send([[TOK(WIN - 1) + 120, BACK, 60, 1], m.roof(toks[WIN - 1])], 'amber', { speed: 400 }), at);
          t.add(() => {
            tag(`${CHAT[s - 1]} ✗`, [TOK(0) - 30, BACK + 60, 30], 'rose', 2.4);
            m.burst(TOK(0), BACK, 20, 'rose', 8);
            toks.forEach((o, i) => {
              const w = CHAT[s + i];
              m.setLabel(o, w);
              m.tone(o, ['Use', 'data-test', 'locators'].includes(w) ? 'mag' : i + s >= WIN ? 'amber' : 'blue');
            });
          }, at + 0.5);
        }
        const e = 1.6 + (CHAT.length - WIN) * 1.3;
        t.add(() => k.readout('CONTEXT WINDOW', 'FULL', '"USE DATA-TEST LOCATORS" FELL OUT · RESTATE KEY RULES', 'rose'), e);
        noteAt(k, m, t, e + 0.3, [TOK(0), BACK, 20], { x: 330, y: 470 }, ['the rule you gave first', 'is no longer on the desk'], 'rose');
      },
    },
    {
      mark: 'Hallucination',
      title: 'A made-up method, said with confidence',
      body: '<p>Asked to check the cart badge, the top guess is <code>toBeDisplayed()</code>: it looks right, but it is WebdriverIO\'s name. Playwright has <code>toBeVisible()</code> and <code>toHaveText()</code>.</p><p>A <b>hallucination</b> is fluent and confident, and confidence is not evidence. Check method names, fields and requirements against a source of truth: playwright.dev, the spec, or just run it.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        words(t, 0, ASK.vague);
        gateSay(t, 0, 'VERIFY', 'docs · run it', '');
        scene(t, tray, ...toks, model, gate);
        guess(t, 1.4, GUESS.vague);
        t.add(() => {
          m.tone(bars[0], 'amber');
          m.send([m.roof(bars[0]), [GATE.x, GATE.y, 50, 1]], 'amber', { speed: 420 });
        }, 2.4);
        gateSay(t, 3.4, 'toBeDisplayed()', '✗ not in playwright.dev', 'rose');
        t.add(() => m.burst(GATE.x, GATE.y, 40, 'rose', 16), 3.4);
        t.add(() => k.readout('HALLUCINATION', `NO${ES}SUCH${ES}METHOD`, 'FLUENT IS NOT TRUE · CHECK THE DOCS OR RUN IT', 'rose'), 3.6);
        noteAt(k, m, t, 4, [GATE.x, GATE.y, 30], { x: 560, y: 480 }, ['WebdriverIO\'s name;', 'Playwright: toBeVisible()'], 'rose');
      },
    },
    {
      mark: 'Prompt',
      title: 'A structured prompt leaves less to guess',
      body: '<p>Brief it like a contractor: <b>R-C-T-C-O-E</b>. Role, Context (the story, the real schema), Task, Constraints ("Playwright only, web-first assertions, mark assumptions"), Output format, and an Example.</p><p>With the facts in the window, the real method becomes the likely one. Nothing clever, just complete.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        words(t, 0, ASK.vague);
        gateSay(t, 0, 'VERIFY', 'docs · run it', '');
        scene(t, tray, ...toks, model, gate);
        toks.forEach((o, i) => t.add(() => {
          m.setLabel(o, ASK.structured[i]);
          m.tone(o, 'cyan');
        }, 1.2 + i * 0.3));
        guess(t, 3.2, GUESS.structured);
        t.add(() => {
          m.tone(bars[0], 'green');
          m.send([m.roof(bars[0]), [GATE.x, GATE.y, 50, 1]], 'green', { speed: 420 });
        }, 4.2);
        gateSay(t, 5.2, 'toHaveText()', '✓ in playwright.dev', 'green');
        t.add(() => k.readout('STRUCTURED PROMPT', `toHaveText${ES}·${ES}80%`, 'CONTEXT AND CONSTRAINTS LEAVE LESS TO GUESS', 'green'), 5.4);
        noteAt(k, m, t, 5.8, top(toks[3], 10), { x: 330, y: 470 }, ['Role · Context · Task', 'Constraints · Format · Example'], 'cyan');
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: run it 5 times',
      body: '<p>Pick a <b>temperature</b> and a <b>prompt</b>, then press <b>Run 5 times</b>. Guess first: how many different answers, and how many made-up methods reach the verify gate?</p><p>Try low temperature with the structured prompt, then high with the vague one.</p>',
      enter: () => Object.assign(you, { temp: 'med', prompt: 'vague' }),
      try: () =>
        seg('temp', 'Temperature', [['low', 'Low'], ['med', 'Medium'], ['high', 'High']], you.temp) +
        seg('prompt', 'Prompt', [['vague', 'Vague'], ['structured', 'Structured']], you.prompt) +
        button('run', 'Run 5 times', 'primary'),
      onTry() {
        k.ui.seg('temp', (v) => {
          k.finishBuild();
          you.temp = v as Temp;
        });
        k.ui.seg('prompt', (v) => {
          k.finishBuild();
          you.prompt = v as Prompt;
        });
        k.ui.click('run', () => {
          k.finishBuild();
          k.readout();
          k.fadeNotes();
          const seed = ++presses;
          k.rerun('runs', (t) => runFive(t, seed));
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        words(t, 0, ASK.vague);
        gateSay(t, 0, 'VERIFY', 'docs · run it', '');
        scene(t, tray, ...toks, model, gate);
        t.add(() => k.readout('YOUR TURN', `GUESS${ES}FIRST`, 'THEN PRESS RUN 5 TIMES', 'blue'), 1.2);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      m.setLabel(gate, 'VERIFY', 'docs · run it');
      m.tone(gate, '');
      m.tone(model, '');
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of how an LLM writes: a prompt split into tokens in a fixed-size context tray, a model listing next-token guesses as probability bars, two runs of one prompt sampling differently, the oldest tokens falling out of a full window, a made-up Playwright method stopped at a verify gate, and a structured prompt shifting the guesses to the real method.',
  titleBlock: { title: 'ONE TOKEN AT A TIME', drawing: 'QA-PG-27 · HOW AN LLM WRITES', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
