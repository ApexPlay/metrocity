// Clean air, safety, fire care and health (src/wellbeing.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLS, ROWS, newGame } from '../src/game.js';
import { moodReasons } from '../src/mood.js';
import { fireLevel, healthLevel, safetyLevel, smokeLevel, wellbeingTip } from '../src/wellbeing.js';

const at = (row, col) => row * COLS + col;
const HOME = at(ROWS / 2 - 3, 8);

// A town with these buildings put straight on the map: [steps east, steps north, type].
function town(list, plants = []) {
  const state = newGame('solo');
  const tiles = [...state.tiles];
  const grown = [...state.plants];
  for (const [east, north, type] of list) tiles[HOME + east - north * COLS] = { type, owner: 0 };
  for (const [east, north, kind] of plants) grown[HOME + east - north * COLS] = { kind };
  return { ...state, tiles, plants: grown };
}

test('smoke gets weaker with distance, and a mine makes one less', () => {
  for (const [steps, factory, mine] of [[1, 3, 2], [2, 2, 1], [3, 1, 0], [4, 0, 0]]) {
    assert.equal(smokeLevel(town([[steps, 0, 'factory']]), HOME), factory);
    assert.equal(smokeLevel(town([[steps, 0, 'mine']]), HOME), mine);
  }
});

test('a Clean Factory makes one step less smoke, and trees still help', () => {
  for (const [steps, smoke] of [[1, 2], [2, 1], [3, 0]]) assert.equal(smokeLevel(town([[steps, 0, 'cleanfactory']]), HOME), smoke);
  assert.equal(smokeLevel(town([[1, 0, 'cleanfactory']], [[-1, 0, 'trees']]), HOME), 1);
});

test('trees and parks take smoke away, never below 0', () => {
  assert.equal(smokeLevel(town([[1, 0, 'factory']], [[-1, 0, 'trees']]), HOME), 2);
  assert.equal(smokeLevel(town([[2, 0, 'factory'], [-2, 0, 'park']], [[0, 1, 'pines'], [0, 2, 'trees']]), HOME), 0);
});

test('safety, fire care and health stay between 0 and 3', () => {
  assert.equal(safetyLevel(town([]), HOME), 2);
  assert.equal(safetyLevel(town([[1, 0, 'police'], [2, 0, 'police'], [0, 1, 'park']]), HOME), 3);
  assert.equal(fireLevel(town([]), HOME), 1);
  assert.equal(fireLevel(town([[2, 0, 'fire']]), HOME), 3);
  assert.equal(fireLevel(town([[1, 0, 'factory']]), HOME), 0);
  assert.equal(healthLevel(town([]), HOME), 2);
  assert.equal(healthLevel(town([[2, 0, 'clinic']]), HOME), 3);
  assert.equal(healthLevel(town([[2, 0, 'factory']]), HOME), 1);
});

test('a big town needs police, or there are mix-ups', () => {
  const blocks = Array.from({ length: 14 }, (_, i) => [i - 7, -5, 'apartment']);
  assert.equal(safetyLevel(town(blocks), HOME), 0);
});

test('smoke never counts twice in a mood', () => {
  const state = town([[0, 0, 'house'], [1, 0, 'factory'], [-1, 0, 'factory'], [0, 1, 'mine']]);
  const dirty = moodReasons(state, HOME).filter(({ key }) => key === 'factory' || key === 'mine');
  assert.deepEqual(dirty.map(({ points }) => points), [-20]);
});

test('a tile tip names only the best and the weakest', () => {
  assert.equal(wellbeingTip(town([[1, 0, 'factory']]), HOME), 'Best: safe. Weakest: little fire care.');
});

test('leveled-up greenhouses and parks still clear the smoke, and a plain farm does not', () => {
  const smoke = (type) => smokeLevel(town([[1, 0, 'factory'], [-1, 0, type]]), HOME);
  for (const type of ['greenhouse', 'orchard', 'estate', 'park', 'fountainpark', 'botanic']) assert.equal(smoke(type), smoke('farm') - 1, type);
});
