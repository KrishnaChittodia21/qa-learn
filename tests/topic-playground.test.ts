// Topic Playground (src/playground): every model file is named after a real topic, loads, and is a complete script;
// the registry offers the tab only for those topics. Run: npm test
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { load } from './helpers.ts';
import type { TopicScript } from '../src/playground/engine/types';

const C = await load<typeof import('../src/content')>('/src/content/index.ts');
const REG = await load<typeof import('../src/playground/registry')>('/src/playground/registry.ts');
const ids = readdirSync('src/playground/topics').map((f) => f.replace(/\.ts$/, ''));

test('every model is named after a real topic', () => {
  assert.ok(ids.length >= 2);
  for (const id of ids) assert.ok(C.TOPIC_BY_ID.has(id), `${id} is not a topic id`);
});

test('every model loads as a complete script', async () => {
  for (const id of ids) {
    // loaded directly: the test loader closes after an import, so the registry's lazy import() cannot run here
    const { default: s } = await load<{ default: TopicScript }>(`/src/playground/topics/${id}.ts`);
    const { label, titleBlock, setup } = s;
    assert.ok(label.length > 20, `${id}: label`);
    assert.ok(titleBlock.title && titleBlock.drawing, `${id}: title block`);
    assert.equal(typeof setup, 'function', `${id}: setup`);
  }
});

test('the Playground tab is offered only where a model exists', () => {
  for (const t of C.TOPICS) assert.equal(REG.hasPlayground(t.id), ids.includes(t.id), t.id);
});
