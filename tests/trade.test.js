import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, incomeBreakdown, COLS, ROWS } from '../src/game.js';
import { LAYOUTS, isWater, firstRoads, townSpots } from '../src/maps.js';
import { TOWNS, TRADE_MOST, isMet, offersOf, takeDeal, setEnergy, tradePay, dealOf } from '../src/trade.js';
import { powerOf } from '../src/networks.js';
import { pack, unpack } from '../src/save.js';

const spot = townSpots().fernbrook;
function town(mode = 'solo', farms = 6, options = {}) {
  const state = newGame(mode, null, options);
  const tiles = state.tiles.slice();
  tiles[spot] = { type: 'road', owner: null };
  for (let i = 0; i < farms; i++) tiles[i + 5] = { type: 'farm', owner: 0 };
  return { ...state, tiles };
}

test('signposts stand on dry edge tiles off the first roads on every map', () => {
  for (const map of [null, ...Object.keys(LAYOUTS)]) {
    for (const at of Object.values(townSpots(map))) {
      const [col, row] = [at % COLS, Math.floor(at / COLS)];
      assert.ok(col === 0 || row === 0 || col === COLS - 1 || row === ROWS - 1);
      assert.ok(!isWater(at, map) && !firstRoads(map).includes(at), `${map} ${at}`);
    }
    for (const id of Object.keys(TOWNS)) assert.equal(isMet(newGame('solo', 1, { map }), id), false);
  }
});

test('a deal needs the town to be met, pays by the crate, and runs out', () => {
  assert.equal(takeDeal(newGame('solo'), 'fernbrook').ok, false);
  const state = takeDeal(town('solo', 1), 'fernbrook').state;
  assert.equal(tradePay(state, 0), 6); // Short of crates: pays for what was sent.
  const full = takeDeal(town(), 'fernbrook').state;
  assert.equal(tradePay(full, 0), Math.min(TRADE_MOST, offersOf(full).fernbrook * 6));
  assert.ok(incomeBreakdown(full, 0).money.some((part) => part.label === 'Trade with neighbors'));
  assert.equal(takeDeal(full, 'fernbrook').ok, false);
  assert.equal(dealOf({ ...full, year: full.year + 3 }, 0, 'fernbrook'), null);
});

test('offers are the same for both cities and after reload, and a deal is kept', () => {
  const state = takeDeal(town('duo', 6, { salt: 7 }), 'fernbrook').state;
  const again = unpack(pack({ state })).state;
  assert.deepEqual(offersOf(again), offersOf(state));
  assert.deepEqual(offersOf({ ...state, current: 1 }), offersOf(state));
  assert.equal(tradePay(again, 0), tradePay(state, 0));
  assert.equal(takeDeal({ ...state, current: 1 }, 'fernbrook').ok, true);
});

test('power can be bought and only spare power sold, within the cap', () => {
  const base = town('solo', 0, { extras: { power: true } });
  const bought = setEnergy(base, 'power', -10).state;
  assert.equal(powerOf(bought).made, powerOf(base).made + 10);
  assert.equal(tradePay(bought, 0), -40);
  assert.equal(tradePay(setEnergy(base, 'power', 10).state, 0), Math.min(10, powerOf(base).made) * 2);
  assert.equal(setEnergy(newGame('solo'), 'power', 5).ok, false);
});
