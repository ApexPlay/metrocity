// Clean streets: homes, shops and factories make bags of garbage, and yards and compost gardens within a few road
// steps pick them up. Pure, no DOM and no randomness. game.js imports this file, so nothing here may use game.js
// until a function is called.
import { BUILDINGS, around, hasExtra, kindOf, neighbors, working } from './game.js';

export const PICKUP = { compost: { bags: 5, steps: 6 }, recycling: { bags: 15, steps: 12 } }; // Gardens go first.
export const GARBAGE_FROM = 15; // Room for fewer people than this makes no garbage.
export const BAG_LIMIT = 3; // Bags that can wait at one building.
export const PILED = 2; // Bags that bother the homes beside them.

export function bagsMade(type) {
  const people = BUILDINGS[type]?.people;
  if (people) return Math.ceil(people / 4);
  return ['shop', 'factory'].includes(kindOf(type)) ? 1 : 0;
}

// Whether the town has room for enough people to make garbage, both cities together.
export const garbageStarted = (state) => state.tiles.reduce((sum, tile) => sum + (BUILDINGS[working(state, tile)]?.people ?? 0), 0) >= GARBAGE_FROM;

// Road steps from the roads beside a tile, up to `steps`.
function roadsFrom(state, index, steps) {
  const isRoad = (i) => state.tiles[i]?.type === 'road';
  const far = new Map(neighbors(index).filter(isRoad).map((i) => [i, 0]));
  for (const [i, d] of far) { // A Map also visits what is added while it is walked.
    if (d >= steps) continue;
    for (const n of neighbors(i)) if (isRoad(n) && !far.has(n)) far.set(n, d + 1);
  }
  return far;
}

// The collectors at work, gardens first, each with the road steps it reaches.
const collectors = (state) => Object.keys(PICKUP).flatMap((kind) => state.tiles.flatMap((tile, index) => (
  working(state, tile) === kind ? [{ ...PICKUP[kind], roads: roadsFrom(state, index, PICKUP[kind].steps) }] : [])));

// One month: new bags are put out, then each collector picks up, the nearest buildings by road first.
export function collect(state) {
  if (!hasExtra(state, 'garbage')) return state;
  const making = garbageStarted(state);
  const bags = state.tiles.map((tile) => {
    const type = working(state, tile);
    return (tile?.bags ?? 0) + (making && type ? bagsMade(type) : 0);
  });
  for (const { bags: room, roads } of collectors(state)) {
    let left = room;
    const far = (i) => Math.min(Infinity, ...neighbors(i).map((n) => roads.get(n) ?? Infinity));
    const waiting = bags.map((count, index) => ({ index, far: count ? far(index) : Infinity }))
      .filter((b) => b.far < Infinity).sort((a, b) => a.far - b.far || a.index - b.index);
    for (const { index } of waiting) {
      const taken = Math.min(left, bags[index]);
      bags[index] -= taken;
      left -= taken;
    }
  }
  let changed = false;
  const tiles = state.tiles.map((tile, index) => {
    const count = Math.min(BAG_LIMIT, bags[index]);
    if (!tile || count === (tile.bags ?? 0)) return tile;
    changed = true;
    const { bags: old, ...rest } = tile;
    return count ? { ...rest, bags: count } : rest;
  });
  return changed ? { ...state, tiles } : state;
}

// The bags waiting on a tile, or 0 when the extra is off.
export const bagsAt = (state, index) => (hasExtra(state, 'garbage') ? Math.min(BAG_LIMIT, state.tiles[index]?.bags ?? 0) : 0);

// For a home's mood: bags piled up here or next door, and a recycling yard right next to it.
export const nearBags = (state, index) => [index, ...neighbors(index)].some((i) => bagsAt(state, i) >= PILED);
export const nearYard = (state, index) => hasExtra(state, 'garbage') && around(index, 1).some((i) => working(state, state.tiles[i]) === 'recycling');
