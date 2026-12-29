import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COLS, MODES, advanceMonth, isHome, neighbors, newGame, result, yearsOf, isWater } from '../src/game.js';
import { SCENARIOS, goalsOf } from '../src/scenarios.js';
import { LAYOUTS } from '../src/maps.js';
import { bestStars, pack, readStars, unpack } from '../src/save.js';
import { play } from './scenario-play.js';

const start = (id) => newGame('solo', 1, { scenario: id });
const run = (type, col, row, count) => Array.from({ length: count }, (_, i) => [type, col + i, row]);
// Takes down the factories of Smoky Hollow.
const clear = [23, 25, 28, 30].map((col) => ['clear', col, 33]);
const spans = [29, 35].flatMap((row) => [
  ...Array.from({ length: Math.abs(row - 32) }, (_, i) => ['road', 34, 32 + Math.sign(row - 32) * (i + 1)]),
  ['road', 35, row],
]);
const track = Array.from({ length: 12 }, (_, i) => ['road', 22, 31 - i]);

// For each scenario a plain good plan, worth two stars, and a careful one, worth three.
const PLANS = {
  hollow: [
    [...clear, ...run('house', 24, 33, 4), ...run('house', 31, 31, 1)],
    [...clear, ...run('house', 24, 33, 4), ['park', 23, 31], ['park', 30, 31], ['park', 23, 33], ['park', 28, 33]],
  ],
  shores: [
    [...spans, ...run('house', 23, 31, 5), ['shop', 40, 31], ['shop', 41, 31]],
    [...spans, ...run('house', 23, 31, 5), ...run('factory', 40, 33, 8), ...run('shop', 36, 33, 2)],
  ],
  quiet: [
    [...run('shop', 29, 31, 5), ...run('shop', 29, 33, 5)],
    [...run('shop', 29, 31, 3), ['school', 24, 31], ['clinic', 24, 33], ...run('factory', 32, 33, 3), ...run('shop', 32, 31, 3)],
  ],
  rail: [
    [...track, ...run('house', 23, 33, 6), ...run('house', 29, 33, 6), ...run('house', 29, 31, 4)],
    [...track, ...run('house', 23, 33, 5), ['park', 23, 30], ...run('house', 29, 33, 6), ...run('shop', 29, 31, 4),
      ['factory', 34, 31], ['school', 23, 28], ['clinic', 23, 26], ...run('apartment', 36, 31, 6),
      ...run('factory', 36, 33, 6), ['townhall', 21, 28]],
  ],
};

test('every scenario has its own map, three goals and a plan', () => {
  assert.deepEqual(Object.keys(PLANS), Object.keys(SCENARIOS));
  for (const { map, goals } of Object.values(SCENARIOS)) {
    assert.ok(Object.hasOwn(LAYOUTS, map));
    assert.equal(goals.length, 3);
  }
});

test('each start is legal: nothing on water, and a road beside every building', () => {
  for (const id of Object.keys(SCENARIOS)) {
    const state = start(id);
    assert.equal(state.money[0], SCENARIOS[id].money);
    assert.equal(yearsOf(state), SCENARIOS[id].years);
    state.tiles.forEach((tile, index) => {
      if (!tile || tile.type === 'road') return;
      assert.equal(isWater(index, state.map), false, `${id} ${index}`);
      assert.equal(state.land[index] ?? state.mountains[index] ?? state.plants[index], null);
      assert.ok(neighbors(index).some((n) => state.tiles[n]?.type === 'road'), `${id}: ${tile.type} at ${index % COLS},${Math.floor(index / COLS)}`);
    });
    assert.ok(state.tiles.some(isHome));
  }
});

test('no goal is done on the first day', () => {
  for (const id of Object.keys(SCENARIOS)) {
    assert.deepEqual(goalsOf(start(id)).map(({ done }) => done), [false, false, false], id);
  }
});

test('a plain plan earns two stars and a careful one three', () => {
  for (const [id, [plain, careful]] of Object.entries(PLANS)) {
    for (const [plan, stars] of [[plain, 2], [careful, 3]]) {
      const played = play(id, plan);
      assert.equal(played.stars, stars, `${id}: ${goalsOf(played.state).map((g) => `${g.text} ${g.now}`).join(', ')}`);
      assert.deepEqual(played.left, [], id);
      assert.equal(played.state.year, 1900 + SCENARIOS[id].years - 1, id);
    }
  }
});

test('a scenario is saved and opened again', () => {
  const state = advanceMonth(start('rail'));
  const opened = unpack(pack({ state, monthMs: 0 })).state;
  assert.equal(opened.scenario, 'rail');
  assert.deepEqual(goalsOf(opened), goalsOf(state));
  assert.equal(yearsOf(opened), 15);
});

test('a scenario this version does not know opens as a normal game on the same map', () => {
  const state = { ...start('rail'), scenario: 'moon' };
  const opened = unpack(pack({ state, monthMs: 0 })).state;
  assert.equal(opened.scenario, undefined);
  assert.equal(opened.map, 'rail');
  assert.equal(yearsOf(opened), MODES.solo.years);
  assert.deepEqual(goalsOf(opened), []);
});

test('normal games have no scenario, and an old save still plays on for a year', () => {
  assert.equal('scenario' in newGame('solo', 7), false);
  let state = unpack(readFileSync(new URL('./fixtures/save-1.31.2.json', import.meta.url), 'utf8')).state;
  assert.equal(yearsOf(state), MODES[state.mode].years);
  const { year } = state;
  while (!state.over && state.year === year) state = advanceMonth(state);
  assert.ok(state.over || state.year === year + 1);
  assert.equal(result(state).scores.length, state.money.length);
});

test('the best stars of each scenario are kept', () => {
  let best = readStars(null);
  assert.deepEqual(best, {});
  best = bestStars(best, 'rail', 2);
  best = bestStars(best, 'rail', 1);
  best = bestStars(best, 'quiet', 0);
  assert.deepEqual(readStars(JSON.stringify(best)), { rail: 2, quiet: 0 });
  assert.deepEqual(readStars('{"rail":9,"moon":2,"quiet":"x"}'), {});
  assert.deepEqual(readStars('not json'), {});
});
