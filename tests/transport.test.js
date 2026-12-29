import test from 'node:test';
import assert from 'node:assert/strict';
import { act, COLS, newGame, problemWith, usesBuild } from '../src/game.js';
import { moodReasons } from '../src/mood.js';
import { findRoutes, roadLoads } from '../src/traffic.js';
import { busRoutes, linesOf, ridersOf } from '../src/transport.js';

const at = (row, col) => row * COLS + col;

// A bare road along row 10 with a home at its left and a shop at its right, plus whatever else is given.
function town(extra = []) {
  const state = newGame('solo');
  const tiles = state.tiles.map(() => null);
  for (let col = 2; col <= 20; col++) tiles[at(10, col)] = { type: 'road', owner: null };
  for (const [row, col, type] of [[9, 3, 'house'], [9, 19, 'factory'], ...extra]) tiles[at(row, col)] = { type, owner: 0 };
  // A stop with no owner offers no job, so only the line changes the trips.
  for (const tile of tiles) if (tile?.type === 'busstop') tile.owner = null;
  return { ...state, tiles, money: [999] };
}
const STOPS = [[9, 4, 'busstop'], [9, 18, 'busstop']];
const load = (state) => roadLoads(state)[at(10, 10)];

test('one bus stop does nothing, two on a road make a line', () => {
  assert.equal(linesOf(town([STOPS[0]])).length, 0);
  assert.equal(load(town([STOPS[0]])), load(town()));
  assert.equal(linesOf(town(STOPS)).length, 1);
});

test('stops on roads that are not joined make no line', () => {
  const state = town(STOPS);
  state.tiles[at(10, 10)] = null;
  assert.equal(linesOf(state).length, 0);
});

test('a line takes half of the trips near its stops off the road, and never goes below 0', () => {
  const before = load(town());
  assert.ok(before > 1);
  assert.equal(load(town(STOPS)), before - Math.floor(before / 2));
  const lines = linesOf(town(STOPS));
  assert.equal(ridersOf(lines, at(9, 3), at(9, 19), 1, at(10, 10)), 0);
  assert.equal(ridersOf(lines, at(9, 3), at(9, 11), 4, at(10, 10)), 0);
  assert.ok(roadLoads(town(STOPS)).every((n) => n >= 0));
});

test('a bus stop costs $30, uses no build, keeps its distance and can be undone', () => {
  const state = { ...town([STOPS[0]]), buildsLeft: 0 };
  assert.equal(usesBuild('busstop'), false);
  assert.match(problemWith(state, 'busstop', at(9, 6)), /3 steps/);
  assert.equal(problemWith(state, 'busstop', at(9, 7)), null);
  assert.match(problemWith(state, 'busstop', at(5, 5)), /road/);
  const move = act(state, 'busstop', at(9, 7));
  assert.equal(move.state.money[0], 969);
  assert.equal(move.state.buildsLeft, 0);
  assert.equal(state.tiles[at(9, 7)], null);
});

test('homes near a finished stop are 4 happier', () => {
  const points = (state) => moodReasons(state, at(9, 3)).find((r) => r.key === 'bus')?.points;
  assert.equal(points(town([STOPS[0]])), 4);
  assert.equal(points(town([STOPS[1]])), undefined);
});

test('each line gets a loop for its bus', () => {
  const state = town(STOPS);
  const routes = findRoutes((col, row) => state.tiles[at(row, col)]?.type === 'road', COLS, COLS);
  assert.equal(busRoutes(linesOf(state), routes).length, 1);
});
