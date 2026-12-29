import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLS, act, advanceMonth, newGame, problemWith } from '../src/game.js';
import { bagsMade, collect } from '../src/garbage.js';
import { moodReasons } from '../src/mood.js';
import { pack, unpack } from '../src/save.js';

const at = (row, col) => row * COLS + col;
// A bare map with only these things on it. Items are [type, row, col, owner].
function town(items, { extras = { garbage: true }, mode = 'solo' } = {}) {
  const game = newGame(mode, null, { extras });
  const tiles = Array(game.tiles.length).fill(null);
  for (const [type, row, col, owner = 0] of items) tiles[at(row, col)] = { type, owner: type === 'road' ? null : owner };
  return { ...game, tiles };
}
const road = (row, from, to) => Array.from({ length: to - from + 1 }, (_, i) => ['road', row, from + i]);
const homes = (row, from, count, owner = 0) => Array.from({ length: count }, (_, i) => ['house', row, from + i, owner]);
const bags = (state, row, col) => state.tiles[at(row, col)].bags ?? 0;
const months = (state, n) => (n ? months(collect(state), n - 1) : state);

test('bags pile up to 3, and only in a town with room for 15', () => {
  assert.deepEqual(['house', 'duplex', 'apartment', 'shop', 'factory', 'farm'].map(bagsMade), [1, 2, 2, 1, 1, 0]);
  const small = town([...road(10, 2, 9), ...homes(9, 2, 3)]);
  assert.equal(collect(small), small);
  const state = town([...road(10, 2, 9), ...homes(9, 2, 4)]);
  assert.equal(bags(months(state, 5), 9, 2), 3);
  assert.equal(advanceMonth(state).tiles[at(9, 2)].bags, 1);
  assert.equal(bags(months({ ...state, extras: {} }, 2), 9, 2), 0);
});

test('a yard reaches 12 road steps and a compost garden 6, and both catch up', () => {
  const items = [...road(10, 2, 30), ...homes(9, 2, 1), ['house', 9, 14], ['house', 9, 15], ['house', 9, 30]];
  const piled = months(town(items), 3);
  const state = { ...piled, tiles: piled.tiles.map((t, i) => (i === at(11, 2) ? { type: 'recycling', owner: 0 } : t)) };
  const after = collect(state);
  assert.equal(bags(after, 9, 2), 0);
  assert.equal(bags(after, 9, 14), 0);
  assert.equal(bags(after, 9, 15), 3);
  const garden = collect({ ...piled, tiles: piled.tiles.map((t, i) => (i === at(11, 2) ? { type: 'compost', owner: 0 } : t)) });
  assert.equal(bags(garden, 9, 2), 0);
  assert.equal(bags(garden, 9, 14), 3);
});

test('mood, the other city, the extra switch, undo and saves', () => {
  const start = town([...road(10, 2, 9), ...homes(9, 2, 2), ...homes(9, 4, 2, 1)], { mode: 'duo' });
  const piled = months(start, 2);
  assert.equal(moodReasons(piled, at(9, 5)).find((r) => r.key === 'garbage').points, -8);
  assert.equal(start.tiles[at(9, 2)].bags, undefined);
  const built = act(piled, 'recycling', at(9, 6)).state;
  assert.equal(built.tiles[at(9, 2)].bags, 2);
  assert.equal(moodReasons({ ...built, over: true }, at(9, 5)).find((r) => r.key === 'yard').points, -5);
  assert.equal(bags(collect({ ...built, over: true }), 9, 5), 0);
  assert.equal(unpack(pack({ state: piled })).state.tiles[at(9, 2)].bags, 2);
  assert.match(problemWith(town(road(10, 2, 9), { extras: {} }), 'compost', at(9, 2)), /Clean streets/);
});
