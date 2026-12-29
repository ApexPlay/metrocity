// Networks: what is joined to what along the roads, and who gets the supply. Pure, no DOM and no randomness.
// Power and lights and Water and pipes both use it.
// game.js imports this file too, so nothing here may use game.js until a function is called.
import { weatherIs } from './surprises.js';
import { firstRoads } from './maps.js';
import { BUILDINGS, START_YEAR, around, blockOf, hasExtra, isRiverside, kindOf, neighbors, working } from './game.js';
import { isWaterIn } from './terrain.js';
import { boughtUnits } from './trade.js';

// The power line is a Land tool. It lies in state.lines, so it can cross a road.
export const LINE = { name: 'Power line', cost: 5, help: 'Joins road networks that do not touch, so power can cross. Goes on dry land and over roads. Does not use up a build.' };
export const GENERATOR = 6; // What the town generator always gives.
export const FREE_MONTHS = 12; // At the start of a game it powers everything.
export const POWER_MADE = {
  windmill: 10, waterwheel: 12, solarfield: 15, megaturbine: 25, hydroplant: 30,
  twinturbine: 35, twinhydro: 40, windpark: 45, powerhouse: 50,
};
const NO_POWER_NEEDED = ['road', 'rail', 'highway', 'park', 'pump', 'compost']; // A pump makes water with or without power.

export const powerUse = (type) => {
  const kind = kindOf(type);
  if (POWER_MADE[type] || NO_POWER_NEEDED.includes(kind)) return 0;
  if (kind === 'factory' || kind === 'mine') return 3;
  return kind === 'apartment' || kind === 'duplex' ? 2 : 1;
};

// Numbers the networks: tiles that `carries` says yes to, joined side by side. A tile that `joins` says yes to
// (a building at work) ties together every network beside it. Returns a number per tile, -1 off any network.
export function networksOf(state, carries, joins = () => false) {
  const of = Array(state.tiles.length).fill(-1);
  const parent = [];
  const root = (n) => (parent[n] === n ? n : (parent[n] = root(parent[n])));
  state.tiles.forEach((_, start) => {
    if (of[start] >= 0 || !carries(start)) return;
    const id = parent.length;
    parent.push(id);
    of[start] = id;
    const queue = [start];
    for (const index of queue) {
      for (const n of neighbors(index)) {
        if (of[n] >= 0 || !carries(n)) continue;
        of[n] = id;
        queue.push(n);
      }
    }
  });
  state.tiles.forEach((_, index) => {
    if (!joins(index)) return;
    const [first, ...others] = neighbors(index).filter((n) => of[n] >= 0).map((n) => of[n]);
    for (const other of others) parent[root(other)] = root(first);
  });
  return of.map((id) => (id < 0 ? -1 : root(id)));
}

// Shares out a supply. makes and uses say how much each tile gives and needs. `extra` is one more source that
// stands on a network tile: { at, amount }. Each network serves the users nearest to a source by road first,
// ties by tile number, until one no longer fits: that one and all further out go without.
// `cut` halves the supply of the network with the most users.
export function spread(state, { carries, makes, uses, extra = null, cut = false }) {
  const made = state.tiles.map((_, i) => makes(i));
  const need = state.tiles.map((_, i) => uses(i));
  const of = networksOf(state, carries, (i) => made[i] > 0 || need[i] > 0);
  const nets = new Map();
  const net = (id) => nets.get(id) ?? nets.set(id, { left: 0, users: [] }).get(id);
  const far = Array(state.tiles.length).fill(Infinity);
  const queue = [];
  const reachFrom = (i) => {
    if (of[i] < 0 || far[i] === 0) return;
    far[i] = 0;
    queue.push(i);
  };
  // A joined building is one: a road beside any of its tiles serves them all.
  const beside = (index) => blockOf(state, index).flatMap(neighbors).filter((n) => of[n] >= 0);
  if (extra) {
    net(of[extra.at]).left += extra.amount;
    reachFrom(extra.at);
  }
  made.forEach((amount, index) => {
    const roads = amount ? beside(index) : [];
    if (!roads.length) return;
    net(of[roads[0]]).left += amount;
    roads.forEach(reachFrom);
  });
  for (const index of queue) {
    for (const n of neighbors(index)) {
      if (of[n] < 0 || far[n] <= far[index] + 1) continue;
      far[n] = far[index] + 1;
      queue.push(n);
    }
  }
  const off = new Set();
  need.forEach((amount, index) => {
    if (!amount) return;
    const roads = beside(index);
    if (!roads.length) off.add(index);
    else net(of[roads[0]]).users.push({ index, amount, far: Math.min(...roads.map((n) => far[n])) });
  });
  if (cut) {
    const most = [...nets.values()].sort((a, b) => b.users.length - a.users.length)[0];
    if (most) most.left = Math.floor(most.left / 2);
  }
  for (const { left, users } of nets.values()) {
    let rest = left;
    users.sort((a, b) => (a.far === b.far ? a.index - b.index : a.far - b.far));
    for (const { index, amount } of users) {
      if (amount <= rest) rest -= amount;
      else {
        rest = -1;
        off.add(index);
      }
    }
  }
  // And if one of its tiles goes without, all of it does.
  for (const index of [...off]) for (const part of blockOf(state, index)) off.add(part);
  const total = (list) => list.reduce((sum, n) => sum + n, 0);
  return { of, off, made: total(made) + (extra?.amount ?? 0), need: total(need) };
}

const last = new WeakMap();

// Power for the whole map, shared by both cities, or null when the extra is off.
// off: the tiles of buildings without power. made and need: the totals. free: the generator still covers everything.
export function powerOf(state) {
  if (!hasExtra(state, 'power')) return null;
  const when = `${state.year}:${state.month}:${state.over}:${JSON.stringify(state.deals ?? '')}:${JSON.stringify(state.weather ?? '')}`;
  const kept = last.get(state.tiles);
  if (kept && kept.when === when && kept.lines === state.lines) return kept.power;
  const isRoad = (i) => state.tiles[i]?.type === 'road';
  const carries = (i) => isRoad(i) || Boolean(state.lines?.[i]);
  // The town generator stands by the first road of the map, or by any road once that is gone.
  const at = firstRoads(state.map).find(isRoad) ?? state.tiles.findIndex((tile) => tile?.type === 'road');
  const type = (i) => working(state, state.tiles[i]);
  const result = spread(state, {
    carries,
    makes: (i) => POWER_MADE[type(i)] ?? 0,
    uses: (i) => (type(i) ? powerUse(type(i)) : 0),
    extra: at < 0 ? null : { at, amount: GENERATOR + boughtUnits(state, 'power') },
    cut: weatherIs(state, 'power'),
  });
  const free = (state.year - START_YEAR) * 12 + state.month < FREE_MONTHS;
  const power = { ...result, off: free ? new Set() : result.off, free };
  last.set(state.tiles, { when, lines: state.lines, power });
  return power;
}

export const unpowered = (state, index) => powerOf(state)?.off.has(index) ?? false;

// Water and pipes. The pipes lie under the roads, so only roads carry water.
export const WATER_MADE = { pump: 20, watertower: 8 };
export const CLEANED = 40; // What one water works cleans.
export const SEWAGE_FROM = 20; // Room for fewer people than this needs no water works.
export const CLOUD_RANGE = 3;

export const waterUse = (type) => {
  const kind = kindOf(type);
  if (WATER_MADE[type] || ['road', 'rail', 'highway', 'park', 'waterworks', 'compost'].includes(kind)) return 0;
  return kind === 'factory' || kind === 'apartment' || kind === 'duplex' ? 2 : 1;
};

const lastWater = new WeakMap();

function plumbing(state) {
  const when = `${state.year}:${state.month}:${state.over}:${JSON.stringify(state.deals ?? '')}`;
  const kept = lastWater.get(state.tiles);
  if (kept?.when === when) return kept;
  const isRoad = (i) => state.tiles[i]?.type === 'road';
  const types = state.tiles.map((tile) => working(state, tile));
  const bought = boughtUnits(state, 'water');
  const at = bought ? firstRoads(state.map).find(isRoad) ?? state.tiles.findIndex((tile) => tile?.type === 'road') : -1;
  const water = spread(state, {
    extra: at < 0 ? null : { at, amount: bought },
    carries: isRoad,
    makes: (i) => (types[i] === 'pump' && !isRiverside(i, state.map, state.terrain) ? 0 : WATER_MADE[types[i]] ?? 0),
    uses: (i) => (types[i] ? waterUse(types[i]) : 0),
  });
  // Count room for people, not who lives there: that depends on how happy they are, which depends on the water.
  let room = 0;
  let used = 0;
  let works = 0;
  types.forEach((type, i) => {
    if (!type) return;
    room += BUILDINGS[type].people ?? 0;
    if (!water.off.has(i)) used += waterUse(type);
    if (type === 'waterworks' && neighbors(i).some(isRoad)) works++;
  });
  const need = room >= SEWAGE_FROM ? used : 0;
  const sewage = { need, cleaned: works * CLEANED, cloudy: need > works * CLEANED };
  const found = { when, water, sewage };
  lastWater.set(state.tiles, found);
  return found;
}

// Water for the whole map, or null when the extra is off. off, made and need are as for power.
export const waterOf = (state) => (hasExtra(state, 'water') ? plumbing(state).water : null);

// Used water: how much needs cleaning, how much the water works can clean, and whether the water turns cloudy.
export const sewageOf = (state) => (hasExtra(state, 'water') ? plumbing(state).sewage : null);

export const unwatered = (state, index) => waterOf(state)?.off.has(index) ?? false;

// Whether cloudy water is within a few steps of this tile.
export const nearCloudy = (state, index) => Boolean(sewageOf(state)?.cloudy) && around(index, CLOUD_RANGE).some((n) => isWaterIn(state, n));
