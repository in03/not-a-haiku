import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeCounter, flow, sayNumber } from '../src/lib/count.js';
import { predictSyllables } from '../src/lib/syllable-model.js';
import { merge } from '../src/lib/merge.js';

const words = JSON.parse(readFileSync(new URL('../src/lib/data/cmu-syllables.json', import.meta.url), 'utf8'));
const { word, line } = makeCounter((w) => (Object.hasOwn(words, w) ? words[w] : undefined), predictSyllables);
const HAIKU = [5, 7, 5], go = (t, goal = HAIKU) => flow(t, goal, word);

test('counts what people type', () => {
  for (const [said, n] of [["don't", 1], ['don’t', 1], ['3 eggs', 2], ['Buy 12 lamingtons', 5], ['café', 2], ['to-do', 2], ['a', 1], ['constructor', 3], ['—', 0], ['🐐 goat', 1], ['fish & chips', 3], ['"goat!"', 1], ['', 0]]) assert.equal(line(said), n, said);
});
test('says numbers', () => { assert.equal(sayNumber(342), 'three hundred and forty two'); assert.equal(sayNumber(2026), 'two thousand and twenty six'); assert.equal(sayNumber(0), 'zero'); });
test('breaks a finished line, however the words arrive', () => {
  assert.equal(go('Buy milk, feed the goat '), 'Buy milk, feed the goat\n');
  assert.equal(go('Buy milk, feed the goat'), 'Buy milk, feed the goat'); // could still become "goatherd"
  assert.equal(go('Buy milk, feed the goat He'), 'Buy milk, feed the goat\nHe'); // swiping puts the space in front
  assert.equal(go('Buy milk, feed the goat he ate the to-do list first he gave it five stars'), 'Buy milk, feed the goat\nhe ate the to-do list first\nhe gave it five stars'); // dictation or paste
  assert.equal(go('Buy milk, feed the goat 🐐 '), 'Buy milk, feed the goat 🐐\n');
});
test('leaves everything else alone', () => {
  for (const t of ['Buy milk and feed lamingtons ', 'Buy milk ', '', 'a\n', 'Buy milk, feed the goat\nHe ate the to-do list first\nHe gave it five stars ']) assert.equal(go(t), t, t);
});
test('merging: newest edit wins, deletes stick, undo wins over delete', () => {
  const p = (id, updatedAt, text = '') => ({ id, updatedAt, text });
  assert.deepEqual(merge({ poems: [p('a', 1, 'old')], deleted: {} }, { poems: [p('a', 2, 'new'), p('b', 1)], deleted: {} }).poems, [p('a', 2, 'new'), p('b', 1)]);
  assert.deepEqual(merge({ poems: [], deleted: { a: 5 } }, { poems: [p('a', 2)], deleted: {} }), { poems: [], deleted: { a: 5 } });
  assert.deepEqual(merge({ poems: [p('a', 2)], deleted: {} }, { poems: [], deleted: { a: 5 } }).poems, []);
  assert.deepEqual(merge({ poems: [p('a', 9)], deleted: {} }, { poems: [], deleted: { a: 5 } }), { poems: [p('a', 9)], deleted: {} });
});
