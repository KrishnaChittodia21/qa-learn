// JavaScript arrays playground, "One row, many passes" as a model. The lesson's cart prices stand on the plinth as a
// row of value blocks (height = price, a tag with index and value). Each method runs as a pass along the row: map
// raises a new row in front and leaves the original standing, filter copies the row and sinks the items that fail,
// reduce folds the items one by one into an accumulator block, find stops at the first match (later blocks are never
// read), sort slides the original's own blocks (the text-sort trap first), and splice cuts blocks out of the original
// where slice only copies. The call and what it returns float on a card at the right; every value is computed with the
// real array methods, not typed in.
import { button, seg, slider } from '../engine/controls';
import type { Pose, Prism, Tag } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, noteAt, readable, txt } from '../kit/iso-found';

const HOME: Pose = { az: -0.18, el: 0.8, zoom: 0.95, fx: 0, fy: 10 };

// the lesson's cart: SauceDemo prices in page order (all different, so a value names its block)
const NAMES = ['Backpack', 'Bike Light', 'Bolt T-Shirt', 'Fleece Jacket', 'Onesie'];
const PRICES = [29.99, 9.99, 15.99, 49.99, 7.99];

type Method = 'map' | 'filter' | 'find' | 'some' | 'reduce' | 'sort' | 'sortnum' | 'slice' | 'splice';
const f2 = (v: number) => v.toFixed(2);
const list = (a: number[]) => `[${a.map(f2).join(', ')}]`;
const CALL: Record<Method, (x: number) => string> = {
  map: () => 'prices.map(p => p * 2)',
  filter: (x) => `prices.filter(p => p > ${x})`,
  find: (x) => `prices.find(p => p > ${x})`,
  some: (x) => `prices.some(p => p > ${x})`,
  reduce: () => 'prices.reduce((sum, p) => sum + p, 0)',
  sort: () => 'prices.sort()',
  sortnum: () => 'prices.sort((a, b) => a - b)',
  slice: () => 'prices.slice(1, 3)',
  splice: () => 'prices.splice(1, 2)',
};

/** what the call returns, and what `prices` holds afterwards: the real methods on a fresh copy */
function run(me: Method, x: number): { out: string; after: number[] } {
  const a = [...PRICES];
  const res: Record<Method, () => string> = {
    map: () => list(a.map((p) => p * 2)),
    filter: () => list(a.filter((p) => p > x)),
    find: () => {
      const v = a.find((p) => p > x);
      return v === undefined ? 'undefined' : f2(v);
    },
    some: () => String(a.some((p) => p > x)),
    reduce: () => f2(a.reduce((sum, p) => sum + p, 0)),
    // the lesson's trap on purpose: no comparator compares as text
    sort: () => list(a.sort()),
    sortnum: () => list(a.sort((p, q) => p - q)),
    slice: () => list(a.slice(1, 3)),
    splice: () => list(a.splice(1, 2)),
  };
  const out = res[me]();
  return { out, after: a };
}
// the lesson's claims, checked against the real methods
console.assert(run('map', 0).out === '[59.98, 19.98, 31.98, 99.98, 15.98]', 'map doubles every price, same length');
console.assert(run('filter', 10).out === '[29.99, 15.99, 49.99]', 'filter p > 10 keeps 3 of 5');
console.assert(run('reduce', 0).out === '113.95' && f2(PRICES.slice(0, 3).reduce((s, p) => s + p, 0)) === '55.97', 'sum 113.95; the lesson’s three prices 55.97');
console.assert(run('find', 40).out === '49.99' && PRICES.findIndex((p) => p > 40) === 3 && run('find', 60).out === 'undefined', 'find > 40 is 49.99 at index 3; > 60 is undefined');
console.assert(run('sort', 0).out === '[15.99, 29.99, 49.99, 7.99, 9.99]' && [10, 9, 1].sort().join() === '1,10,9', 'default sort is text order');
console.assert(run('sortnum', 0).out === '[7.99, 9.99, 15.99, 29.99, 49.99]', 'a - b sorts numbers');
console.assert(run('slice', 0).out === run('splice', 0).out && run('slice', 0).after.length === 5 && run('splice', 0).after.length === 3, 'slice and splice return the same two; only splice cuts');

// the bench, in world units: the original row at the back, the result row in front, the card at the right
const X = (i: number) => -340 + i * 115;
const ACC_H = (v: number) => 12 + v * 0.6;
const SRC_Y = -80;
const OUT_Y = 80;
const H = (v: number) => 12 + v * 1.2;
const BLK = { w: 64, d: 44 };

function setup(k: Kit) {
  const m = k.iso(HOME);

  /* ---------- the parts ---------- */
  const plinth = m.floor({ x: 0, y: 0, w: 1000, d: 460, label: 'ONE ROW, MANY PASSES · prices = [29.99, 9.99, 15.99, 49.99, 7.99]' });
  const SRC = PRICES.map((p, i) => m.box({ x: X(i), y: SRC_Y, ...BLK, h: H(p), spec: `prices[${i}]: ${NAMES[i]}, ${p}. Height = price.` }));
  const OUT = PRICES.map((_, i) => m.box({ x: X(i), y: OUT_Y, ...BLK, h: 20, ...(i === 0 ? { spec: 'THE RESULT ROW: a new array the method returns.' } : {}) }));
  const ACC = m.box({ x: X(2), y: OUT_Y, w: 84, d: 60, h: 12, tone: 'amber', spec: 'THE ACCUMULATOR: reduce carries one value from step to step.' });

  const cCard = card(k, m, { x: 380, y: 0, z: 250, w: 360, h: 150, face: 'full', centred: true, spec: 'THE CALL: the method running on prices, and what it returns.' });
  txt(k, cCard.g, 16, 24, 'THE CALL', 'tpg-lbl-s');
  const cCall = txt(k, cCard.g, 16, 50, '', 'tpg-lbl');
  const cOut = txt(k, cCard.g, 16, 74, '', 'tpg-lbl', 'cyan');
  txt(k, cCard.g, 16, 108, 'PRICES NOW', 'tpg-lbl-s');
  const cNow = txt(k, cCard.g, 16, 132, '', 'tpg-lbl');
  readable(cCard, 12);
  const setCard = (call: string, out: string, now: number[]) => {
    cCall.textContent = call;
    cOut.textContent = out && `→ ${out}`;
    cNow.textContent = list(now);
  };

  /* ---------- tags: one per block, written where the block stands at the time ---------- */
  const tags = new Map<Prism, Tag>();
  function label(o: Prism, text = '', color?: Color) {
    const old = tags.get(o);
    if (old) m.untag(old);
    tags.delete(o);
    if (text) tags.set(o, m.tag(o.x, o.y, o.H + 3, text, color));
  }
  const clearTags = () => [...tags.keys()].forEach((o) => label(o));
  const place = (o: Prism, slot: number, v: number) => Object.assign(o, { x: X(slot), H: H(v) });

  /** prices back as stored: the row standing in page order, no tones, the result row and accumulator down */
  function restore(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      clearTags();
      SRC.forEach((o, i) => {
        m.tone(o, '');
        o.H = H(PRICES[i]);
      });
      setCard('', '', PRICES);
    }, at);
    SRC.forEach((o, i) => t.to(o, { x: X(i), y: SRC_Y, duration: 0.4 }, at));
    m.raise(t, at, ...SRC);
    m.lower(t, at, ...OUT, ACC);
    t.add(() => SRC.forEach((o, i) => label(o, `[${i}] ${f2(PRICES[i])}`)), at + 0.9);
  }

  /** one pass on timeline `t` from `t0` over a standing row; ends on the readout and returns when it is done */
  function play(t: gsap.core.Timeline, t0: number, me: Method, x: number, key: string) {
    const { out, after } = run(me, x);
    const call = CALL[me](x);
    let at = t0;
    let sub = '';
    let c: Color = 'cyan';
    t.add(() => setCard(call, '', PRICES), at);
    if (me === 'map') {
      // every item visited once; each makes one new block in front
      PRICES.forEach((p, i) => {
        const w = at + 0.3 + i * 0.35;
        t.add(() => {
          m.tone(SRC[i], 'cyan');
          m.tone(OUT[i], 'cyan');
          place(OUT[i], i, p * 2);
        }, w);
        m.raise(t, w, OUT[i]);
        t.add(() => {
          m.tone(SRC[i], '');
          label(OUT[i], f2(p * 2), 'cyan');
        }, w + 0.7);
      });
      at += 2.6;
      sub = 'NEW ARRAY · SAME LENGTH · PRICES UNTOUCHED';
    } else if (me === 'filter') {
      // copy the row, sink the items whose test is false, close the gaps
      const kept = PRICES.filter((p) => p > x);
      t.add(() => PRICES.forEach((p, i) => {
        place(OUT[i], i, p);
        m.tone(OUT[i], kept.includes(p) ? 'green' : 'rose');
      }), at);
      m.raise(t, at + 0.1, ...OUT);
      t.add(() => PRICES.forEach((p, i) => label(OUT[i], `${f2(p)} > ${x}?`, kept.includes(p) ? 'green' : 'rose')), at + 1);
      at += 2.2;
      t.add(() => OUT.forEach((o) => label(o)), at);
      PRICES.forEach((p, i) => {
        if (!kept.includes(p)) m.lower(t, at, OUT[i]);
        else t.to(OUT[i], { x: X(kept.indexOf(p)), duration: 0.6, ease: 'power2.inOut' }, at + 0.5);
      });
      t.add(() => kept.forEach((p) => label(OUT[PRICES.indexOf(p)], f2(p), 'green')), at + 1.2);
      at += 1.5;
      sub = `${kept.length} OF 5 KEPT · PRICES UNTOUCHED`;
      c = kept.length ? 'green' : 'rose';
    } else if (me === 'reduce') {
      // the accumulator starts at 0 and takes one item per step
      const steps: number[] = [];
      PRICES.reduce((sum, p) => {
        steps.push(sum + p);
        return sum + p;
      }, 0);
      t.add(() => {
        ACC.H = ACC_H(0);
        label(ACC, 'sum = 0', 'amber');
      }, at);
      m.raise(t, at, ACC);
      steps.forEach((s, i) => {
        const w = at + 0.9 + i * 0.85;
        t.add(() => {
          label(ACC);
          m.tone(SRC[i], 'amber');
          m.send([m.roof(SRC[i]), m.roof(ACC, 40)], 'amber', { speed: 380 });
          ACC.H = ACC_H(s);
        }, w);
        t.to(ACC, { h: ACC_H(s), duration: 0.4, ease: 'power2.out' }, w + 0.4);
        t.add(() => {
          m.tone(SRC[i], '');
          label(ACC, `sum = ${f2(s)}`, 'amber');
        }, w + 0.75);
      });
      at += 0.9 + steps.length * 0.85 + 0.3;
      sub = `ONE VALUE · ${steps.length} STEPS FROM 0`;
      c = 'amber';
    } else if (me === 'find' || me === 'some') {
      // read in order; stop at the first match, the rest are never read
      const seen: number[] = [];
      const test = (p: number) => {
        seen.push(p);
        return p > x;
      };
      if (me === 'find') PRICES.find(test);
      else PRICES.some(test);
      seen.forEach((p, i) => {
        const w = at + 0.3 + i * 0.6;
        t.add(() => m.tone(SRC[i], 'amber'), w);
        t.add(() => m.tone(SRC[i], p > x ? 'green' : 'rose'), w + 0.35);
      });
      at += 0.3 + seen.length * 0.6;
      t.add(() => SRC.slice(seen.length).forEach((o, j) => {
        m.tone(o, 'grey');
        label(o, `[${seen.length + j}] never read`);
      }), at);
      const idx = PRICES.findIndex((p) => p > x);
      sub = idx < 0 ? 'NO MATCH · READ ALL 5' : `INDEX ${idx} · READ ${seen.length} OF 5 · STOPPED`;
      c = idx < 0 ? 'rose' : 'green';
      at += 0.4;
    } else if (me === 'sort' || me === 'sortnum') {
      // the original's own blocks move: sort changes prices itself
      t.add(clearTags, at);
      after.forEach((p, j) => t.to(SRC[PRICES.indexOf(p)], { x: X(j), duration: 0.8, ease: 'power2.inOut' }, at + 0.2));
      t.add(() => after.forEach((p, j) => {
        const o = SRC[PRICES.indexOf(p)];
        m.tone(o, me === 'sort' ? 'rose' : 'green');
        label(o, `[${j}] ${f2(p)}`);
      }), at + 1.1);
      at += 1.5;
      sub = me === 'sort' ? 'TEXT ORDER · PRICES ITSELF CHANGED' : 'NUMBER ORDER · PRICES ITSELF CHANGED';
      c = me === 'sort' ? 'rose' : 'green';
    } else {
      // slice: copies of items 1 and 2 rise in front. splice: those two blocks leave the row and the rest close up
      const cut = [1, 2];
      if (me === 'slice') {
        t.add(() => cut.forEach((i, j) => {
          place(OUT[j], i, PRICES[i]);
          m.tone(OUT[j], 'cyan');
        }), at);
        m.raise(t, at + 0.1, OUT[0], OUT[1]);
        t.add(() => cut.forEach((i, j) => label(OUT[j], `copy ${f2(PRICES[i])}`, 'cyan')), at + 1);
        sub = 'A COPY · PRICES STILL 5 ITEMS';
      } else {
        t.add(() => {
          clearTags();
          cut.forEach((i) => m.tone(SRC[i], 'amber'));
        }, at);
        cut.forEach((i) => t.to(SRC[i], { y: OUT_Y, duration: 0.7, ease: 'power2.inOut' }, at + 0.2));
        after.forEach((p, j) => t.to(SRC[PRICES.indexOf(p)], { x: X(j), duration: 0.6, ease: 'power2.inOut' }, at + 0.9));
        t.add(() => {
          cut.forEach((i) => label(SRC[i], `cut ${f2(PRICES[i])}`, 'amber'));
          after.forEach((p, j) => label(SRC[PRICES.indexOf(p)], `[${j}] ${f2(p)}`));
        }, at + 1.6);
        sub = `CUT OUT · PRICES NOW ${after.length} ITEMS`;
        c = 'amber';
      }
      at += 1.8;
    }
    t.add(() => {
      setCard(call, out, after);
      k.readout(key, out, sub, c);
    }, at);
    return at + 0.4;
  }

  /* ---------- what each chapter starts from ---------- */
  function scene(t: gsap.core.Timeline) {
    if (cCard.alpha < 0.99) m.fade(t, 0.6, true, cCard);
    if (plinth.alpha < 0.99) m.raise(t, 0, plinth);
    restore(t, 0.2);
  }
  const top = (i: number): [number, number, number] => [X(i), SRC_Y, H(PRICES[i])];

  /* ---------- your turn ---------- */
  const you: { me: Method; x: number } = { me: 'filter', x: 20 };

  /* ---------- chapters ---------- */
  const chapters: Chapter[] = [
    {
      mark: 'Array',
      title: 'An array: one row, numbered from 0',
      body: '<p><code>prices</code> holds the five cart prices in page order. Each block is one item: its height is the price, its tag shows the <b>index</b> and the value.</p><p>Indexes start at <b>0</b>: <code>prices[0]</code> is 29.99 and the last is <code>prices[4]</code>. <code>prices[10]</code> gives <code>undefined</code>, with no error.</p>',
      build(t) {
        m.fold(t, 0, HOME);
        scene(t);
        t.add(() => k.readout('prices', '5 ITEMS', 'INDEX 0 TO 4 · LENGTH 5', 'blue'), 2);
        noteAt(k, m, t, 2.2, top(0), [10, -100], ['[0]: the first item', 'not [1]'], 'blue');
        noteAt(k, m, t, 2.8, top(4), [40, 150], ['prices[10] → undefined', 'no error, so check length'], 'amber');
      },
    },
    {
      mark: 'Map · Filter',
      title: 'map and filter return a new array',
      body: '<p><code>prices.map(p =&gt; p * 2)</code> runs the function on every item and builds a <b>new row</b> of the same length in front. The original row is untouched.</p><p><code>prices.filter(p =&gt; p &gt; 10)</code> copies the row and sinks every item whose test is false: <b>3 of 5</b> stay. Both need a <code>return</code> when the arrow has <code>{ }</code>.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const e = play(t, 1.6, 'map', 0, 'MAP');
        noteAt(k, m, t, e, top(0), [20, -110], ['the original row', 'is still here'], 'cyan');
        restore(t, e + 1.6);
        play(t, e + 2.8, 'filter', 10, 'FILTER');
      },
    },
    {
      mark: 'Reduce',
      title: 'reduce folds the row into one value',
      body: '<p><code>prices.reduce((sum, p) =&gt; sum + p, 0)</code> starts the <b>accumulator</b> at 0 and adds one item per step: 29.99, 39.98, 55.97, 105.96, <b>113.95</b>.</p><p>That is how a test checks "the cart total equals the sum of the prices". Always pass the start value: on an empty array, reduce without one throws.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const e = play(t, 1.6, 'reduce', 0, 'REDUCE');
        noteAt(k, m, t, e, [X(2) + 42, OUT_Y, ACC_H(113.95) / 2], [110, 50], ['sum: carried from', 'step to step'], 'amber');
      },
    },
    {
      mark: 'Find',
      title: 'find stops at the first match',
      body: '<p><code>prices.find(p =&gt; p &gt; 40)</code> reads items in order and stops at the first match: <b>49.99</b>, index 3. The Onesie is <b>never read</b>. <code>some</code> stops at the same place and says <code>true</code>.</p><p>No match at all: find reads all five and gives <code>undefined</code> (findIndex gives <code>-1</code>), so check it before using it.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const e = play(t, 1.6, 'find', 40, 'FIND');
        noteAt(k, m, t, e, top(4), [40, 110], ['never read:', 'find already stopped'], 'blue');
        t.add(() => k.fadeNotes(), e + 1.6);
        restore(t, e + 1.6);
        play(t, e + 2.8, 'find', 60, 'NO MATCH');
      },
    },
    {
      mark: 'Sort',
      title: 'sort() compares as text, and sorts in place',
      body: '<p>Plain <code>prices.sort()</code> turns each number into <b>text</b> and compares characters: "15.99" before "7.99". The same trap gives <code>[10, 9, 1].sort()</code> → <code>[1, 10, 9]</code>, with no error.</p><p>For numbers pass a comparator: <code>(a, b) =&gt; a - b</code>. And look: sort moved the <b>original</b> blocks. It changes <code>prices</code> itself.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const e = play(t, 1.6, 'sort', 0, 'SORT()');
        noteAt(k, m, t, e - 0.2, top(1), [20, 150], ['text order:', '"4…" before "7…"'], 'rose');
        t.add(() => k.fadeNotes(), e + 2);
        play(t, e + 2.2, 'sortnum', 0, 'A - B');
      },
    },
    {
      mark: 'Copy',
      title: 'slice copies, splice cuts the original',
      body: '<p><code>prices.slice(1, 3)</code> returns a <b>copy</b> of items 1 and 2: <code>[9.99, 15.99]</code>. The row behind still has five items.</p><p><code>prices.splice(1, 2)</code> returns the <b>same</b> two, but cuts them out of the original: <code>prices</code> now has three. To sort or change a list safely, copy it first: <code>[...prices]</code> or <code>toSorted()</code>.</p>',
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        const e = play(t, 1.6, 'slice', 0, 'SLICE');
        restore(t, e + 1.6);
        const e2 = play(t, e + 2.8, 'splice', 0, 'SPLICE');
        noteAt(k, m, t, e2, [X(1), OUT_Y, H(PRICES[1])], [200, 40], ['cut out of prices:', 'the original changed'], 'amber');
      },
    },
    {
      mark: 'Your turn',
      title: 'Your turn: call a method',
      body: '<p>Pick a <b>method</b> and, for filter, find and some, a <b>threshold</b> x, then <b>run it</b>. The card shows the call, what it returns and what <code>prices</code> holds afterwards.</p><p>Predict first. Try find with x = 60, or <code>sort()</code> and look at where 7.99 lands.</p>',
      enter: () => Object.assign(you, { me: 'filter', x: 20 }),
      try: () =>
        seg('me', 'Method', [['map', 'map'], ['filter', 'filter'], ['find', 'find'], ['some', 'some'], ['reduce', 'reduce'], ['sort', 'sort()'], ['sortnum', 'sort(a − b)']], you.me) +
        slider('x', 'Threshold x (p &gt; x)', 0, 60, you.x, '') +
        button('run', 'Run it', 'primary'),
      onTry() {
        k.ui.seg('me', (v) => {
          k.finishBuild();
          you.me = v as Method;
          setCard(CALL[you.me](you.x), '', PRICES);
        });
        k.ui.bind('x', '', (v) => {
          k.finishBuild();
          you.x = v;
          setCard(CALL[you.me](you.x), '', PRICES);
        });
        k.ui.click('run', () => {
          k.finishBuild();
          k.readout();
          const { me, x } = you;
          k.rerun('call', (t) => {
            restore(t, 0);
            play(t, 1.2, me, x, 'YOUR CALL');
          });
        });
      },
      build(t) {
        m.pose(t, 0, HOME);
        scene(t);
        t.add(() => {
          setCard(CALL[you.me](you.x), '', PRICES);
          k.readout('YOUR CALL', 'READY', 'PICK A METHOD, THEN RUN IT', 'blue');
        }, 1.6);
      },
    },
  ];

  return {
    chapters,
    reset: () => {
      m.reset();
      tags.clear();
      SRC.forEach((o, i) => {
        Object.assign(o, { x: X(i), y: SRC_Y, H: H(PRICES[i]) });
        m.tone(o, '');
      });
      OUT.forEach((o) => m.tone(o, ''));
      setCard('', '', PRICES);
    },
  };
}

const script: TopicScript = {
  label: 'A 3D model of JavaScript array methods: the cart prices stand as a row of blocks, where map builds a new row, filter sinks the items that fail, reduce folds them into one accumulator, find stops at the first match, sort() reorders the original as text until given a comparator, and splice cuts the original while slice copies.',
  titleBlock: { title: 'ONE ROW, MANY PASSES', drawing: 'QA-PG-20 · ARRAYS', scale: 'NOT TO SCALE' },
  setup,
};
export default script;
