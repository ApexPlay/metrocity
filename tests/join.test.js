import test from 'node:test';
import assert from 'node:assert/strict';
import { act, blockOf, COLS, endTurn, join, joinOf, joinSpots, kindOf, newGame, problemWith, residents, roadIsNeeded, stats } from '../src/game.js';
import { powerOf } from '../src/networks.js';
import { pack, unpack } from '../src/save.js';

const at = (row, col) => row * COLS + col;
const SQUARE = [at(5, 5), at(5, 6), at(6, 5), at(6, 6)];

// Finished buildings with a road above them, and money to join.
function town(type, spots = SQUARE, mode = 'solo') {
  const state = newGame(mode);
  state.allUnlocked = true;
  state.money = state.money.map(() => 1000);
  for (const index of spots) state.tiles[index] = { type, owner: 0 };
  state.tiles[at(4, 5)] = { type: 'road', owner: null };
  state.tiles[at(4, 6)] = { type: 'road', owner: null };
  return state;
}

const wait = (state) => {
  let next = state;
  for (let i = 0; i < 2; i++) next = endTurn(next);
  return next;
};

test('two or four of a kind join, keep working, then give more', () => {
  const cases = [
    ['house', 2, 'terrace', 100, 8, 12], ['house', 4, 'courtyard', 200, 16, 24],
    ['apartment', 2, 'twintower', 150, 16, 20], ['apartment', 4, 'tower', 300, 32, 40],
  ];
  for (const [type, count, joined, cost, before, after] of cases) {
    const spots = SQUARE.slice(0, count);
    const state = town(type, spots);
    const move = join(state, spots);
    assert.equal(move.type, joined);
    assert.equal(move.cost, cost);
    assert.equal(move.state.buildsLeft, state.buildsLeft - 1);
    assert.equal(stats(move.state, 0).people, before);
    assert.equal(stats(wait(move.state), 0).people, after);
    assert.equal(kindOf(joined), type);
  }
});

test('markets join into more jobs', () => {
  for (const [count, jobs] of [[2, 18], [4, 36]]) {
    const spots = SQUARE.slice(0, count);
    const move = join(town('market', spots), spots);
    assert.equal(stats(move.state, 0).jobs, count * 7);
    assert.equal(stats(wait(move.state), 0).jobs, jobs);
  }
});

test('only matching, finished, own buildings in a line or square join', () => {
  const state = town('house');
  assert.equal(joinOf(state, [SQUARE[0], SQUARE[2]]), 'terrace'); // Up and down too.
  assert.equal(joinOf(state, SQUARE.slice(0, 3)), null);
  assert.equal(joinOf(state, [SQUARE[0], SQUARE[3]]), null);
  assert.equal(joinOf(town('house', [at(5, COLS - 1), at(6, 0)]), [at(5, COLS - 1), at(6, 0)]), null);
  for (const change of [{ type: 'apartment' }, { owner: 1 }, { ready: 1e9 }]) {
    const other = town('house');
    other.tiles[SQUARE[1]] = { ...other.tiles[SQUARE[1]], ...change };
    assert.equal(joinOf(other, SQUARE), null);
  }
  assert.equal(joinSpots(state, SQUARE[0])[0].length, 4);
  const done = wait(join(state, SQUARE).state);
  assert.deepEqual(joinSpots(done, SQUARE[0]), []);
  assert.equal(problemWith(done, 'levelup', SQUARE[0]), 'This is as big as it gets.');
  assert.match(problemWith(done, 'courtyard', at(10, 10)), /Pick something/);
});

test('a joined building needs one road and is cleared all at once', () => {
  const state = wait(join(town('house'), SQUARE).state);
  assert.equal(roadIsNeeded(state, at(4, 5)), null);
  const one = act(state, 'clear', at(4, 5)).state;
  assert.equal(roadIsNeeded(one, at(4, 6)), 'courtyard');
  const move = act(state, 'clear', SQUARE[3]);
  assert.equal(state.money[0] - move.state.money[0], 40);
  assert.ok(SQUARE.every((index) => !move.state.tiles[index]));
});

test('a joined building is saved, and a broken one is turned back', () => {
  const state = join(town('house'), SQUARE).state;
  const open = (s) => unpack(pack({ state: s, monthMs: 0 })).state;
  assert.equal(blockOf(open(state), SQUARE[3]).length, 4);
  assert.equal(residents(open(state), SQUARE[0]), 4);
  const tiles = state.tiles.slice();
  tiles[SQUARE[1]] = null;
  const repaired = open({ ...state, tiles });
  assert.deepEqual(repaired.tiles[SQUARE[0]], { type: 'house', owner: 0 });
});

test('a joined building has power or goes without as a whole', () => {
  const state = wait(join(town('house'), SQUARE).state);
  state.extras = { power: true };
  state.tiles[at(3, 5)] = { type: 'windmill', owner: 0 };
  state.year += 2;
  const off = powerOf(state).off;
  assert.ok(SQUARE.every((index) => !off.has(index))); // The row without its own road too.
});

test('both players gain the same from a join, and only from their own', () => {
  const state = town('house', SQUARE, 'duo');
  const red = { ...state, current: 1, tiles: state.tiles.map((tile) => (tile?.type === 'house' ? { ...tile, owner: 1 } : tile)) };
  assert.equal(join(red, SQUARE).cost, join(state, SQUARE).cost);
  assert.equal(stats(wait(join(red, SQUARE).state), 1).people, stats(wait(join(state, SQUARE).state), 0).people);
  assert.equal(join({ ...state, current: 1 }, SQUARE).ok, false);
});
