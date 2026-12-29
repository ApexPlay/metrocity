import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { advanceMonth } from '../src/game.js';
import { unpack } from '../src/save.js';

test('a city saved by 1.31.2 opens and plays on for a year', () => {
  const saved = unpack(readFileSync(new URL('./fixtures/save-1.31.2.json', import.meta.url), 'utf8'));
  assert.deepEqual(saved.state.extras, {});
  assert.equal(saved.state.salt, 0);
  let { state } = saved;
  const { year } = state;
  while (state.year === year) state = advanceMonth(state);
  assert.equal(state.year, year + 1);
});
