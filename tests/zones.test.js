import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLS, act, advanceMonth, newGame, problemWith, stats } from '../src/game.js';
import { ZONE_LIMIT, demandOf, emptyZones, starGoals } from '../src/zones.js';
import { pack, unpack } from '../src/save.js';

const at = (row, col) => row * COLS + col;

// A bare map with one road along row 10.
function town(mode = 'solo') {
  const state = newGame(mode, null, { extras: { zones: true } });
  const tiles = state.tiles.map((_, i) => (Math.floor(i / COLS) === 10 && i % COLS < 20 ? { type: 'road', owner: null } : null));
  return { ...state, tiles, money: state.money.map(() => 2000) };
}
const zone = (state, tool, index) => {
  const move = act(state, tool, index);
  assert.ok(move.ok, move.reason);
  return move.state;
};
const months = (state, n) => {
  for (let i = 0; i < n; i++) state = advanceMonth(state);
  return state;
};
const put = (state, index, type, owner = 0) => {
  const tiles = state.tiles.slice();
  tiles[index] = { type, owner };
  return { ...state, tiles };
};

test('zones cost $5, use no build and sit at most one tile behind a road', () => {
  const state = town();
  const next = zone(state, 'zonehome', at(8, 2));
  assert.equal(next.money[0], state.money[0] - 5);
  assert.equal(next.buildsLeft, state.buildsLeft);
  assert.match(problemWith(state, 'zonehome', at(7, 2)), /one tile behind/);
  assert.match(problemWith(state, 'zonehome', at(10, 2)), /empty/);
  assert.match(problemWith(newGame('solo'), 'zonehome', 0), /challenge/);
  assert.equal(act(next, 'clear', at(8, 2)).state.money[0], next.money[0]);
  assert.deepEqual(starGoals(state), [400, 750, 1100]);
});

test('a city keeps at most 12 empty zoned tiles', () => {
  let state = town();
  for (let col = 0; col < ZONE_LIMIT; col++) state = zone(state, 'zonehome', at(9, col));
  assert.equal(emptyZones(state, 0), 12);
  assert.match(problemWith(state, 'zonehome', at(9, 12)), /12 empty/);
});

test('homes grow free beside the road when jobs call for them, 3 a year at most', () => {
  let state = put(town(), at(9, 15), 'factory');
  for (let col = 0; col < 5; col++) state = zone(state, 'zonehome', at(9, col));
  state = zone(state, 'zonehome', at(8, 7));
  assert.deepEqual(demandOf(state, 0), ['home']);
  const spring = months(state, 3);
  assert.equal(spring.tiles[at(9, 0)].type, 'house'); // Ties go by index.
  assert.ok(spring.money[0] >= state.money[0]);
  const year = months(put(put(spring, at(11, 15), 'factory'), at(11, 16), 'factory'), 8);
  assert.equal(year.grown.counts[0], 3);
  assert.equal(year.tiles[at(8, 7)], null); // The tile behind waits for a road.
});

test('no demand, no growth; work grows where people need jobs, after a reload too', () => {
  let state = zone(town(), 'zonehome', at(9, 0));
  assert.equal(months(state, 3).tiles[at(9, 0)], null);
  state = zone(put(state, at(9, 15), 'house'), 'zonework', at(9, 3));
  const grown = months(state, 3);
  assert.equal(grown.tiles[at(9, 3)].type, 'factory');
  const loaded = unpack(pack({ state, monthMs: 0 })).state;
  assert.deepEqual(months(loaded, 3).tiles, grown.tiles);
});

test('both cities grow in the same month, and keep out of each other’s zones', () => {
  let state = put(put(town('duo'), at(9, 15), 'factory', 0), at(9, 17), 'factory', 1);
  state = zone(state, 'zonehome', at(9, 0));
  assert.match(problemWith({ ...state, current: 1 }, 'house', at(9, 0)), /other city/);
  state = zone({ ...state, current: 1 }, 'zonehome', at(9, 4));
  state = months({ ...state, current: 0 }, 3);
  assert.equal(state.tiles[at(9, 0)].owner, 0);
  assert.equal(state.tiles[at(9, 4)].owner, 1);
  assert.equal(stats(state, 0).jobs, stats(state, 1).jobs);
});
