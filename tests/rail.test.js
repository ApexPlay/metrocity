import test from 'node:test';
import assert from 'node:assert/strict';
import { act, COLS, newGame, problemWith, usesBuild } from '../src/game.js';
import { moodReasons } from '../src/mood.js';
import { findRoutes, roadLoads } from '../src/traffic.js';
import { joined, linesOf, railJoined, trainPath } from '../src/transport.js';

const at = (row, col) => row * COLS + col;

// A bare road along row 10, a home at its left and a factory at its right, plus whatever else is given.
function town(extra = []) {
  const state = newGame('solo');
  const tiles = state.tiles.map(() => null);
  for (let col = 2; col <= 20; col++) tiles[at(10, col)] = { type: 'road', owner: null };
  for (const [row, col, type, more] of [[9, 3, 'house'], [9, 19, 'factory'], ...extra]) {
    tiles[at(row, col)] = { type, owner: ['rail', 'highway', 'road', 'halt', 'busstop'].includes(type) ? null : 0, ...more };
  }
  return { ...state, tiles, land: state.land.map(() => null), mountains: state.mountains.map(() => null), terrain: undefined, money: [999], allUnlocked: true };
}
const track = (row, from, to) => Array.from({ length: to - from + 1 }, (_, i) => [row, from + i, 'rail']);
const STATIONS = [[9, 4, 'halt'], [9, 18, 'halt'], ...track(8, 4, 18)];
const load = (state) => roadLoads(state)[at(10, 10)];
const build = (state, tool, index) => {
  const move = act(state, tool, index);
  assert.ok(move.ok, move.reason);
  return move.state;
};

test('two stations joined by track take all trips off the road, with or without a bus', () => {
  const state = town(STATIONS);
  assert.equal(linesOf(state)[0].kind, 'rail');
  assert.ok(load(town()) > 0);
  assert.equal(load(state), 0);
  assert.equal(load(town([...STATIONS, [11, 4, 'busstop'], [11, 18, 'busstop']])), 0);
  assert.equal(linesOf(town([...STATIONS.filter(([r, c]) => !(r === 8 && c === 10))])).length, 0);
  assert.equal(trainPath(state, linesOf(state)[0]).length, 15);
});

test('track crosses a straight road only, and the Bulldozer takes the track off first', () => {
  let state = town([[9, 10, 'rail'], [11, 10, 'rail']]);
  assert.equal(usesBuild('rail'), false);
  state = build(state, 'rail', at(10, 10));
  assert.equal(state.tiles[at(10, 10)].type, 'road');
  assert.ok(state.tiles[at(10, 10)].rail);
  assert.ok(railJoined(state.tiles, at(9, 10), at(10, 10)));
  assert.ok(!railJoined(state.tiles, at(10, 9), at(10, 10)));
  assert.ok(problemWith(state, 'road', at(9, 10)));
  assert.ok(problemWith(state, 'road', at(11, 11)) === null);
  const junction = town([[11, 10, 'road']]);
  assert.match(problemWith(junction, 'rail', at(10, 10)), /straight/);
  state = build(state, 'clear', at(10, 10));
  assert.deepEqual(state.tiles[at(10, 10)], { type: 'road', owner: null });
  state = build(state, 'clear', at(9, 10));
  assert.equal(state.tiles[at(9, 10)], null);
});

test('a highway is no building road, joins roads at its ends only, and lowers the mood beside it', () => {
  const highway = Array.from({ length: 5 }, (_, i) => [11, 5 + i, 'highway']);
  let state = town([...highway, [9, 7, 'house']]);
  assert.match(problemWith(state, 'house', at(12, 7)), /road/);
  assert.ok(joined(state.tiles, at(11, 5), at(10, 5)));
  assert.ok(!joined(state.tiles, at(11, 7), at(10, 7)));
  assert.ok(moodReasons(town([[9, 2, 'highway']]), at(9, 3)).some((r) => r.key === 'highway' && r.points === -10));
  const routes = findRoutes((c, r) => ['road', 'highway'].includes(state.tiles[at(r, c)]?.type), COLS, COLS,
    (c, r, x, y) => joined(state.tiles, at(r, c), at(y, x)));
  assert.ok(routes.length > 0);
  assert.equal(problemWith(state, 'road', at(11, 4)), null);
  state = build(state, 'clear', at(11, 7));
  assert.equal(state.tiles[at(11, 7)], null);
  assert.ok(problemWith(state, 'highway', at(11, 7)) === null);
});

test('a building station needs both a road and a track', () => {
  assert.match(problemWith(town(), 'halt', at(9, 10)), /track/);
  assert.equal(problemWith(town([[8, 10, 'rail']]), 'halt', at(9, 10)), null);
});
