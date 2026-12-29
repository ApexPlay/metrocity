// Growing zones: a city marks empty land for homes, shops or work, and buildings go up there on their own while
// there is call for them. Pure, no DOM and no randomness. game.js imports this file, so nothing here may use game.js
// until a function is called.
import {
  BUILDINGS, COLS, ROWS, STAR_GOALS, hasExtra, kindOf, lockedReason, monthsOf, monthsPlayed, neighbors,
  spreadWither, stats, whenFinished,
} from './game.js';
import { landValue } from './mood.js';
import { isWaterIn } from './terrain.js';

export const ZONE_COST = 5;
export const ZONE_LIMIT = 12; // Empty zoned tiles per city.
export const GROW_A_YEAR = 3; // Buildings per city.
export const ZONE_STAR_GOALS = [400, 750, 1100]; // Growth is a real help.
const GROW_MONTHS = [0, 3, 6, 9]; // January, April, July, October.

export const ZONE_TOOLS = {
  zonehome: { kind: 'home', name: 'Home Zone', letter: 'H', cost: ZONE_COST, help: 'Marks land for homes. A home goes up here free when your town has more jobs than people.' },
  zoneshop: { kind: 'shop', name: 'Shop Zone', letter: 'S', cost: ZONE_COST, help: 'Marks land for shops. A shop goes up here free when there are 8 people for each new shop.' },
  zonework: { kind: 'work', name: 'Work Zone', letter: 'W', cost: ZONE_COST, help: 'Marks land for work. A factory, or a farm or mine on its patch, goes up here free when people need jobs.' },
};
export const ZONE_KINDS = Object.fromEntries(Object.values(ZONE_TOOLS).map((zone) => [zone.kind, zone]));

export const starGoals = (state) => (hasExtra(state, 'zones') && !state.scenario ? ZONE_STAR_GOALS : STAR_GOALS);

export const zoneAt = (state, index) => state.zones?.[index] ?? null;

const isRoad = (state, i) => state.tiles[i]?.type === 'road';
const besideRoad = (state, i) => neighbors(i).some((n) => isRoad(state, n));
const isEmpty = (state, i) => !state.tiles[i] && !state.mountains[i] && !state.lines?.[i] && !isWaterIn(state, i);

export const emptyZones = (state, player) => (state.zones ?? []).filter((zone, i) => zone?.owner === player && !state.tiles[i]).length;

// Why the current city can't zone this tile, or null if it can.
export function zoneProblem(state, tool, index) {
  const { kind, cost } = ZONE_TOOLS[tool];
  if (!hasExtra(state, 'zones')) return 'That is part of the Growing zones challenge.';
  const there = zoneAt(state, index);
  if (there && there.owner !== state.current) return 'That spot is zoned for the other city.';
  if (there?.kind === kind) return 'This spot has that zone already.';
  if (!isEmpty(state, index)) return 'Zones go on empty, dry land.';
  if (state.land[index] && kind !== 'work') return 'This patch is for work: use a Work Zone, or build on it yourself.';
  if (!besideRoad(state, index) && !neighbors(index).some((n) => besideRoad(state, n))) return 'Zone beside a road, or one tile behind.';
  if (!there && emptyZones(state, state.current) >= ZONE_LIMIT) return `Your city has ${ZONE_LIMIT} empty zoned tiles already. Let some grow, or clear one.`;
  if (state.money[state.current] < cost) return `This costs $${cost}.`;
  return null;
}

export const canZone = (state, tool, index) => !zoneProblem(state, tool, index);

// Which kinds of zone the city has call for, counting what is still being built. Homes come first.
export function demandOf(state, player) {
  const { people, jobs } = stats(whenFinished(state), player);
  const shops = state.tiles.filter((tile) => tile?.owner === player && ['shop', 'cafe', 'bakery'].includes(kindOf(tile.type))).length;
  return [jobs > people && 'home', people >= 8 * (shops + 1) && 'shop', people > jobs && 'work'].filter(Boolean);
}

// What would go up on this zoned tile, or null if nothing can yet.
function buildingFor(state, index, kind, player) {
  const open = (type) => !lockedReason(state, type, player);
  const patch = state.land[index];
  let type;
  if (kind === 'home') {
    const value = landValue(state, index);
    type = value >= 5 && open('apartment') ? 'apartment' : value >= 4 && open('duplex') ? 'duplex' : 'house';
  } else if (kind === 'shop') type = 'shop';
  else type = !patch ? 'factory' : patch === 'crops' ? 'farm' : 'mine';
  if (patch && !BUILDINGS[type].on?.includes(patch)) return null;
  return open(type) ? type : null;
}

// The best zoned tile beside a road: the highest land value for homes and shops, the lowest for work.
function bestSpot(state, player, kind) {
  let best = null;
  (state.zones ?? []).forEach((zone, index) => {
    if (zone?.owner !== player || zone.kind !== kind || !isEmpty(state, index) || !besideRoad(state, index)) return;
    const type = buildingFor(state, index, kind, player);
    if (!type) return;
    const score = landValue(state, index) * (kind === 'work' ? -1 : 1);
    if (!best || score > best.score) best = { index, type, score };
  });
  return best;
}

// Called after each month passes. Each city may start one free building in a growing month.
export function growZones(state) {
  if (state.over || !hasExtra(state, 'zones') || !GROW_MONTHS.includes(state.month)) return state;
  const at = monthsPlayed(state);
  const counts = state.grown?.year === state.year ? state.grown.counts.slice() : state.money.map(() => 0);
  const news = [];
  let next = state;
  for (let player = 0; player < state.money.length; player++) {
    if (counts[player] >= GROW_A_YEAR) continue;
    let found = null;
    for (const kind of demandOf(next, player)) if ((found = bestSpot(next, player, kind))) break;
    if (!found) continue;
    const { index, type } = found;
    const tiles = next.tiles.slice();
    tiles[index] = { type, owner: player, start: at, ready: at + monthsOf(next, type, player) };
    const zones = next.zones.slice();
    zones[index] = null;
    next = { ...next, ...spreadWither(next, tiles, index, 0), zones };
    counts[player]++;
    news.push({ player, type, index });
  }
  return news.length ? { ...next, grown: { year: state.year, counts, at, news } } : next;
}

// A spot in words, for the news.
export function sideOfTown(index) {
  const [row, col] = [Math.floor(index / COLS), index % COLS];
  const [down, right] = [row - (ROWS - 1) / 2, col - (COLS - 1) / 2];
  return Math.abs(down) > Math.abs(right) ? (down < 0 ? 'north' : 'south') : (right < 0 ? 'west' : 'east');
}
