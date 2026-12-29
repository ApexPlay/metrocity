import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLS, RIVER_COL, act, incomeBreakdown, newGame, problemWith, stats } from '../src/game.js';
import { nearCloudy, networksOf, powerOf, powerUse, sewageOf, waterOf } from '../src/networks.js';
import { healthLevel } from '../src/wellbeing.js';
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

// Water and pipes. The river of the first map runs down column RIVER_COL, so a pump stands beside it.
const wet = { water: true };
const bank = (items, extras = wet) => town([...road(10, RIVER_COL - 12, RIVER_COL - 1), ...items], { extras });
const row = (type, r, count) => Array.from({ length: count }, (_, i) => [type, r, RIVER_COL - 12 + i]);

test('a pump and a water tower fill the pipes, the furthest go without, and dry farms pay half', () => {
  const none = bank([['house', 9, RIVER_COL - 3], ['farm', 11, RIVER_COL - 3]]);
  assert.equal(waterOf(none).off.size, 2);
  assert.ok(moodReasons(none, at(9, RIVER_COL - 3)).some((r) => r.key === 'water'));
  assert.ok(incomeBreakdown(none, 0).money.find((l) => l.label === 'Farms without water').amount < 0);
  const pumped = bank([['pump', 9, RIVER_COL - 1], ['house', 9, RIVER_COL - 3], ['farm', 11, RIVER_COL - 3]]);
  assert.equal(waterOf(pumped).off.size, 0);
  const tower = bank([['watertower', 9, RIVER_COL - 1], ...row('house', 9, 9)]);
  assert.deepEqual([...waterOf(tower).off], [at(9, RIVER_COL - 12)]);
});

test('from room for 20 people a water works is needed, or the water turns cloudy until it is built', () => {
  const small = bank([['pump', 9, RIVER_COL - 1], ...row('house', 9, 4)]);
  assert.equal(sewageOf(small).cloudy, false);
  const big = bank([['pump', 9, RIVER_COL - 1], ...row('house', 9, 8)]);
  const near = at(9, RIVER_COL - 5 - 0);
  assert.equal(sewageOf(big).cloudy, true);
  assert.equal(nearCloudy(big, at(10, RIVER_COL - 2)), true);
  assert.equal(nearCloudy(big, near), false);
  assert.equal(healthLevel(big, at(10, RIVER_COL - 2)), 1);
  const fixed = bank([['pump', 9, RIVER_COL - 1], ...row('house', 9, 8), ['waterworks', 11, RIVER_COL - 1]]);
  assert.equal(sewageOf(fixed).cloudy, false);
});

test('water and power are each their own extra', () => {
  const items = [['house', 9, RIVER_COL - 3]];
  assert.equal(waterOf(bank(items, {})), null);
  assert.equal(powerOf(bank(items)), null);
  const both = bank(items, { water: true, power: true });
  assert.equal(waterOf(both).off.size, 1);
  assert.deepEqual(moodReasons(both, at(9, RIVER_COL - 3)).filter((r) => r.key === 'water').length, 1);
  assert.match(problemWith(bank(items, {}), 'pump', at(9, RIVER_COL - 1)), /Water and pipes/);
});
