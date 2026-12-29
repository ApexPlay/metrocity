import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLS, act, newGame, problemWith, stats } from '../src/game.js';
import { networksOf, powerOf, powerUse } from '../src/networks.js';
import { moodReasons } from '../src/mood.js';
import { pack, unpack } from '../src/save.js';

const at = (row, col) => row * COLS + col;
// A bare map with only these things on it, a year in. Items are [type, row, col, owner].
function town(items, { extras = { power: true }, year = 1901, mode = 'solo' } = {}) {
  const game = newGame(mode, null, { extras });
  const tiles = Array(game.tiles.length).fill(null);
  for (const [type, row, col, owner = 0] of items) tiles[at(row, col)] = { type, owner: type === 'road' ? null : owner };
  return { ...game, year, tiles };
}
const road = (row, from, to) => Array.from({ length: to - from + 1 }, (_, i) => ['road', row, from + i]);
// The generator's 6 goes to the road with the lowest tile number, up here and out of the way.
const SPARE = road(0, 40, 41);
const homes = (row, from, count) => Array.from({ length: count }, (_, i) => ['house', row, from + i]);

test('a power line joins two networks, over a road too, and the bulldozer splits them again', () => {
  const split = town([...SPARE, ...road(10, 2, 4), ...road(10, 6, 8), ['windmill', 9, 2], ['house', 9, 8]]);
  assert.deepEqual([...powerOf(split).off], [at(9, 8)]);
  let state = act(split, 'powerline', at(10, 5)).state;
  assert.equal(powerOf(state).off.size, 0);
  assert.equal(state.buildsLeft, split.buildsLeft);
  assert.equal(state.money[0], split.money[0] - 5);
  assert.equal(problemWith(state, 'powerline', at(10, 4)), null);
  assert.match(problemWith(state, 'powerline', at(9, 8)), /taken/);
  state = act(state, 'clear', at(10, 5)).state;
  assert.equal(state.lines[at(10, 5)], null);
  assert.deepEqual([...powerOf(state).off], [at(9, 8)]);
});

test('the buildings furthest by road from a source go without, ties by tile number', () => {
  const state = town([...SPARE, ...road(10, 2, 20), ['windmill', 9, 2], ...homes(9, 3, 10), ['house', 11, 13], ['house', 9, 13]]);
  assert.deepEqual([...powerOf(state).off].sort((a, b) => a - b), [at(9, 13), at(11, 13)].sort((a, b) => a - b));
  const tie = town([...SPARE, ...road(10, 2, 20), ['windmill', 9, 2], ...homes(9, 3, 9), ['house', 11, 12], ['house', 9, 12]]);
  assert.deepEqual([...powerOf(tie).off], [at(11, 12)]);
});

test('the generator covers everything in the first year, then gives 6', () => {
  const items = [...road(10, 2, 12), ...homes(9, 2, 8)];
  assert.equal(powerOf(town(items, { year: 1900 })).off.size, 0);
  const later = powerOf(town(items));
  assert.equal(later.off.size, 2);
  assert.deepEqual([later.need, later.made], [8, 6]);
});

test('without power a building pays half and a home is less happy; with the extra off nothing changes', () => {
  const items = [...SPARE, ...road(10, 2, 4), ...road(10, 6, 8), ['house', 9, 6], ['house', 9, 7], ['shop', 9, 8]];
  const on = town(items);
  const off = town(items, { extras: {} });
  assert.equal(powerOf(off), null);
  assert.ok(stats(on, 0).income < stats(off, 0).income);
  assert.equal(stats(on, 0).score, stats(off, 0).score);
  assert.equal(moodReasons(on, at(9, 6)).find((r) => r.key === 'power').points, -15);
  assert.equal(moodReasons(off, at(9, 6)).find((r) => r.key === 'power'), undefined);
  assert.match(problemWith(off, 'powerline', at(10, 5)), /Power and lights/);
});

test('both cities share the power, and lines are saved', () => {
  const state = town([...SPARE, ...road(10, 2, 8), ['windmill', 9, 2, 1], ['house', 9, 8, 0]], { mode: 'duo' });
  assert.equal(powerOf(state).off.size, 0);
  const wired = act(state, 'powerline', at(10, 9)).state;
  assert.equal(unpack(pack({ state: wired })).state.lines[at(10, 9)], true);
});

test('uses of power, and the shared spread', () => {
  assert.deepEqual(['house', 'apartment', 'cleanfactory', 'deepmine', 'grandpark', 'road', 'windmill', 'farm'].map(powerUse), [1, 2, 3, 3, 0, 0, 0, 1]);
  const state = town([...road(10, 2, 3), ...road(10, 5, 6)]);
  const carries = (i) => Boolean(state.tiles[i]);
  assert.equal(new Set(networksOf(state, carries).filter((n) => n >= 0)).size, 2);
  assert.equal(new Set(networksOf(state, carries, (i) => i === at(10, 4)).filter((n) => n >= 0)).size, 1);
});
