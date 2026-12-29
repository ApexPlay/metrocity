import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { act, newGame, problemWith, priceOf } from '../src/game.js';
import { COLS, RIVER_COL, ROWS, isWater } from '../src/maps.js';
import { pack, unpack } from '../src/save.js';
import { TREE_MONTHS, hillBetween, isWaterIn } from '../src/terrain.js';

const bare = () => newGame('solo');
const at = (col, row) => row * COLS + col;
const rich = (state) => ({ ...state, money: state.money.map(() => 2000) });
const use = (state, tool, index) => {
  const result = act(state, tool, index);
  assert.ok(result.ok, `${tool} at ${index}: ${result.message ?? problemWith(state, tool, index)}`);
  return result.state;
};
const dry = (state) => [...Array(COLS * ROWS).keys()].filter((i) => !isWater(i, state.map) && !state.tiles[i] && !state.mountains[i] && !state.land[i] && !state.plants[i]);

test('a pond costs $30, counts as water, takes no build and can be bridged', () => {
  const state = rich(bare());
  const spot = dry(state).find((i) => !problemWith(state, 'road', i));
  const next = use(state, 'pond', spot);
  assert.equal(next.money[0], 1970);
  assert.equal(next.buildsLeft, state.buildsLeft);
  assert.ok(isWaterIn(next, spot));
  assert.match(problemWith(next, 'house', spot), /./);
  assert.ok(isWaterIn(use(next, 'road', spot), spot), 'a road over a pond is a bridge');
  assert.equal(priceOf(use(next, 'road', spot), 'clear', spot), 10, 'clearing it costs what a bridge does');
});

test('ponds and trees have a limit each year', () => {
  let state = rich(bare());
  const spots = dry(state);
  for (const spot of spots.slice(0, 3)) state = use(state, 'pond', spot);
  assert.match(problemWith(state, 'pond', spots[3]), /3/);
  assert.equal(problemWith({ ...state, year: state.year + 1 }, 'pond', spots[3]), null);
  for (const spot of spots.slice(10, 20)) state = use(state, 'trees', spot);
  assert.match(problemWith(state, 'trees', spots[20]), /10/);
});

test('planted trees cost $5 and grow in six months', () => {
  const state = rich(bare());
  const spot = dry(state)[0];
  const next = use(state, 'trees', spot);
  assert.equal(next.money[0], 1995);
  assert.ok(['trees', 'pines'].includes(next.plants[spot].kind));
  assert.equal(next.plants[spot].ready, TREE_MONTHS);
  assert.ok(problemWith(next, 'trees', spot), 'not on top of other trees');
});

test('fill takes a shallow edge of the creek, and the land can be built on', () => {
  const state = rich(newGame('solo', 7, { map: 'creek' }));
  const water = [...Array(COLS * ROWS).keys()].filter((i) => isWater(i, state.map));
  const edge = water.find((i) => !problemWith(state, 'fill', i));
  assert.ok(edge !== undefined, 'some edge tile can be filled');
  assert.ok(problemWith(state, 'fill', dry(state)[0]), 'dry land has nothing to fill');
  const next = use(state, 'fill', edge);
  assert.equal(next.money[0], 1960);
  assert.equal(isWaterIn(next, edge), false);
  assert.ok(!/water/i.test(problemWith(next, 'house', edge) ?? ''));
  assert.ok(isWater(edge, next.map), 'the map itself never changes');
});

test('the river the boats use is never filled', () => {
  const state = rich(bare());
  for (const i of [...Array(COLS * ROWS).keys()].filter((n) => isWater(n, state.map) && n % COLS === RIVER_COL)) {
    assert.ok(problemWith(state, 'fill', i));
  }
});

test('a waterwheel beside the water keeps it from being filled', () => {
  const state = rich(bare());
  const spot = at(10, 10);
  const pond = use(state, 'pond', spot);
  const tiles = pond.tiles.slice();
  tiles[spot + 1] = { type: 'waterwheel', owner: 0, built: 0 };
  assert.equal(problemWith(pond, 'fill', spot), null);
  assert.match(problemWith({ ...pond, tiles }, 'fill', spot), /needs the water/);
});

test('a hill is levelled by the bulldozer and only blocks smoke from two tiles away', () => {
  const state = rich(bare());
  const spot = dry(state)[5];
  const next = use(state, 'hill', spot);
  assert.equal(next.money[0], 1970);
  assert.match(problemWith(next, 'house', spot), /hill/);
  assert.ok(hillBetween(next, spot - 1, spot + 1));
  assert.ok(!hillBetween(state, spot - 1, spot + 1));
  assert.equal(use(next, 'clear', spot).mountains[spot], null);
});

test('land changes are saved, and saves from before still open', () => {
  let state = rich(bare());
  const [a, b, c] = dry(state);
  state = use(use(use(state, 'pond', a), 'hill', b), 'trees', c);
  const back = unpack(pack({ state })).state;
  assert.ok(isWaterIn(back, a));
  assert.equal(back.mountains[b].hill, true);
  assert.deepEqual(back.plants[c], state.plants[c]);
  assert.deepEqual(back.landUse, state.landUse);
  const old = unpack(readFileSync(new URL('./fixtures/save-1.31.2.json', import.meta.url), 'utf8')).state;
  assert.equal(old.terrain.length, COLS * ROWS);
  assert.ok(old.terrain.every((spot) => !spot));
});

test('a new game has no land changes on any map', () => {
  assert.ok(newGame('duo', 5).terrain.every((spot) => !spot));
  assert.equal(newGame('duo', 5).terrain.length, COLS * ROWS);
});
