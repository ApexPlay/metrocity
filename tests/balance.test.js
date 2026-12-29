// Fixed numbers for two scripted games. With extras off they must not change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, advanceMonth, canAfford, lockedReason, newGame, problemWith, result, stats } from '../src/game.js';

const PLAN = ['house', 'house', 'factory', 'shop', 'house', 'park', 'house', 'shop', 'bakery',
  'townhall', 'house', 'cafe', 'factory', 'house', 'apartment', 'school', 'house'];

// Build down the list, saving up for the next thing. When there is no room, lay a road.
function takeTurn(state, next) {
  const spot = (tool) => state.tiles.findIndex((_, i) => !problemWith(state, tool, i));
  const player = state.current;
  for (let tries = 0; tries < PLAN.length && state.buildsLeft > 0; tries++) {
    const tool = PLAN[next[player] % PLAN.length];
    if (lockedReason(state, tool)) { next[player]++; continue; }
    if (!canAfford(state, tool)) break;
    let index = spot(tool);
    if (index >= 0) next[player]++;
    const built = index >= 0 ? tool : 'road';
    if (index < 0) index = spot('road');
    if (index < 0) { next[player]++; continue; }
    state = act(state, built, index).state;
  }
  // Let the months pass, so the town is paid, until the turn is over.
  const { year } = state;
  while (!state.over && state.current === player && state.year === year) state = advanceMonth(state);
  return state;
}

function play(mode, seed) {
  let state = newGame(mode, seed);
  const next = [0, 0];
  while (!state.over) state = takeTurn(state, next);
  return state;
}

const numbers = (state) => ({
  scores: result(state).scores,
  money: state.money,
  people: state.money.map((_, player) => stats(state, player).people),
});

const SOLO = { scores: [1165], money: [1413], people: [88] };
const DUO = { scores: [670, 580], money: [254, 141], people: [56, 47] };

test('a scripted 20 year town ends with the same score, money and people', () => {
  assert.deepEqual(numbers(play('solo', 7)), SOLO);
});

test('a scripted 2 player game ends with the same scores, money and people', () => {
  assert.deepEqual(numbers(play('duo', 7)), DUO);
});
