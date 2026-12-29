// Happy homes and land value (src/mood.js), and the Moving homes extra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLS, ROWS, act, advanceMonth, hasExtra, homeSize, newGame } from '../src/game.js';
import { isWater } from '../src/maps.js';
import { LEAVE_MONTHS, cityMood, faceOf, forRent, landValue, moodOf, moodReasons, moodTip, moveMonth } from '../src/mood.js';

const ROAD = ROWS / 2;
const at = (row, col) => row * COLS + col;
const HOME = at(ROAD - 1, 8);
const town = (list, options = {}) => {
  const state = newGame('solo', null, options);
  const tiles = [...state.tiles];
  for (const [row, col, type, owner = 0] of list) tiles[at(row, col)] = { type, owner };
  return { ...state, tiles };
};
const home = [ROAD - 1, 8, 'house'];
const beside = (...types) => types.map((type, i) => [ROAD + 1, 6 + i, type]);
const moving = { extras: { moving: true } };
const months = (state, n) => Array.from({ length: n }).reduce((s) => moveMonth(s), state);

test('each thing near a home raises or lowers its mood, up to its cap', () => {
  const points = (...types) => moodOf(town([home, ...beside(...types)]), HOME);
  assert.equal(points(), 50);
  assert.equal(points('factory'), 30);
  assert.equal(points('mine'), 30);
  assert.equal(points('factory', 'factory', 'mine'), 30); // Smoke counts once.
  assert.equal(points('park'), 64); // A park also makes a small town's street very safe.
  assert.equal(points('park', 'park', 'park'), 74);
  assert.equal(points('school'), 56);
  assert.equal(points('school', 'library', 'clinic', 'post'), 72);
  assert.equal(points('shop'), 55);
  // A cafe and a bakery reach only the tiles they touch.
  assert.equal(moodOf(town([home, [ROAD - 1, 7, 'cafe'], [ROAD - 1, 9, 'bakery'], [ROAD + 1, 8, 'shop']]), HOME), 60);
  assert.equal(moodOf({ ...town([home]), lastJobs: [5] }, HOME), 40);
  assert.equal(moodOf({ ...town([home]), lastJobs: [4] }, HOME), 50);
});

test('the face turns at 35 and at 65', () => {
  assert.deepEqual([34, 35, 64, 65].map(faceOf), ['unhappy', 'fine', 'fine', 'happy']);
});

test('tapping a home says how it feels, why, and what would help', () => {
  assert.equal(moodTip(town([home, [ROAD - 1, 9, 'factory']]), HOME), 'Unhappy, 22. The factory next door is smoky. A park would help.');
  assert.equal(moodReasons(town([home, ...beside('factory', 'shop')]), HOME)[0].key, 'factory');
});

test('cities are counted apart, with what bothers the unhappy homes most', () => {
  const state = town([home, [ROAD - 1, 9, 'factory'], [2, 2, 'house', 1]]);
  assert.deepEqual(cityMood(state, 0), { homes: 1, unhappy: 1, top: 'factory' });
  assert.deepEqual(cityMood(state, 1), { homes: 1, unhappy: 0, top: null });
});

test('land value runs from 1 to 5 coins, and water has none', () => {
  assert.equal(landValue(town([home]), HOME), 2);
  assert.equal(landValue(town([home, ...beside('park', 'park', 'park', 'school', 'clinic')]), HOME), 5);
  assert.equal(landValue(town([home, ...beside('factory', 'factory')]), HOME), 1);
  const water = Array.from({ length: COLS * ROWS }, (_, i) => i).find((i) => isWater(i, null));
  assert.equal(landValue(town([]), water), 0);
});

test('with Moving homes a family leaves in the sixth unhappy month, and comes back', () => {
  const smoky = town([home, [ROAD - 1, 9, 'factory']], moving);
  const size = homeSize(smoky, HOME);
  assert.ok(hasExtra(smoky, 'moving'));
  assert.equal(homeSize(months(smoky, LEAVE_MONTHS - 1), HOME), size);
  assert.equal(homeSize(months(smoky, LEAVE_MONTHS), HOME), size - 1);
  const empty = months(smoky, LEAVE_MONTHS * 20);
  assert.equal(homeSize(empty, HOME), 0);
  assert.ok(forRent(empty, HOME));
  // Clearing the factory lifts the mood back to fine, and a family returns every third month.
  const cleared = { ...empty, tiles: empty.tiles.map((tile) => (tile?.type === 'factory' ? null : tile)) };
  const left = homeSize(months(cleared, 2), HOME);
  assert.equal(left, homeSize(months(cleared, 0), HOME));
  assert.equal(homeSize(months(cleared, 3), HOME), left + 1);
});

test('without Moving homes nobody moves', () => {
  const smoky = town([home, [ROAD - 1, 9, 'factory']]);
  assert.equal(months(smoky, 24), smoky);
  assert.equal(homeSize(advanceMonth(smoky), HOME), homeSize(smoky, HOME));
});

test('a month remembers who had no job, and undo brings the home back', () => {
  const before = town([home, [ROAD - 1, 9, 'factory']], moving);
  assert.deepEqual(advanceMonth(before).lastJobs, [0]);
  const move = act(before, 'clear', HOME);
  assert.equal(move.ok, true);
  assert.equal(before.tiles[HOME].type, 'house');
});

test('a raised hill keeps factory smoke away, and a filled tile has land value', () => {
  const state = town([home, [ROAD - 1, 10, 'factory']]);
  const mountains = [...state.mountains];
  mountains[at(ROAD - 1, 9)] = { ore: null, hill: true };
  assert.equal(moodOf(state, HOME), 30);
  assert.equal(moodOf({ ...state, mountains }, HOME), 50);
  const wet = [...Array(ROWS * COLS).keys()].find((i) => isWater(i));
  const terrain = Array(ROWS * COLS).fill(null);
  terrain[wet] = { water: false };
  assert.equal(landValue(state, wet), 0);
  assert.ok(landValue({ ...state, terrain }, wet) >= 1);
});
