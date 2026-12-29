// Networks: what is joined to what along the roads, and who gets the supply. Pure, no DOM and no randomness.
// Power and lights uses it now; water can use the same spread later.
// game.js imports this file too, so nothing here may use game.js until a function is called.
import { firstRoads } from './maps.js';
import { START_YEAR, blockOf, hasExtra, kindOf, neighbors, working } from './game.js';

// The power line is a Land tool. It lies in state.lines, so it can cross a road.
export const LINE = { name: 'Power line', cost: 5, help: 'Joins road networks that do not touch, so power can cross. Goes on dry land and over roads. Does not use up a build.' };
export const GENERATOR = 6; // What the town generator always gives.
export const FREE_MONTHS = 12; // At the start of a game it powers everything.
export const POWER_MADE = {
  windmill: 10, waterwheel: 12, solarfield: 15, megaturbine: 25, hydroplant: 30,
  twinturbine: 35, twinhydro: 40, windpark: 45, powerhouse: 50,
};
const NO_POWER_NEEDED = ['road', 'park'];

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
export function spread(state, { carries, makes, uses, extra = null }) {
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
  const when = `${state.year}:${state.month}:${state.over}`;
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
    extra: at < 0 ? null : { at, amount: GENERATOR },
  });
  const free = (state.year - START_YEAR) * 12 + state.month < FREE_MONTHS;
  const power = { ...result, off: free ? new Set() : result.off, free };
  last.set(state.tiles, { when, lines: state.lines, power });
  return power;
}

export const unpowered = (state, index) => powerOf(state)?.off.has(index) ?? false;
