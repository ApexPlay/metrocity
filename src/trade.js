// Neighbor towns and trade: three made-up towns at the map edge, and the deals each city has with them.
// Pure rules and numbers. game.js and networks.js read them, so nothing here may use game.js until a function is called.
import { townSpots } from './maps.js';
import { MODES, START_YEAR, chance, hasExtra, isRiverside, kindOf, levelOf, neighbors, working } from './game.js';
import { hasTrack, railJoined } from './transport.js';
import { powerOf, waterOf } from './networks.js';

export const CRATE_PAY = 6; // For each crate, each year.
export const TRADE_MOST = 30; // The most all trade brings a city in a year.
export const DEAL_YEARS = 3;
export const SELL_PAY = 2; // For each spare unit of power or water.
export const BUY_PRICE = 4;
export const ENERGY_STEPS = [-10, -5, 0, 5, 10]; // Units a year: below 0 is buying, above 0 selling.
export const ENERGY = ['power', 'water'];

export const TOWNS = {
  fernbrook: { name: 'Fernbrook', wants: 'food', from: 'Farms send 1 crate each.', where: 'the west edge, north of the main road' },
  copperhill: { name: 'Copperhill', wants: 'goods', from: 'Factories and mines send 1 crate each.', where: 'the east edge, south of the main road' },
  lakemere: { name: 'Lakemere', wants: 'visitors', from: 'Cafes, movie theaters and grand parks send 1 crate each.', where: 'the east edge, north of the main road, or by boat from any River Dock' },
};

const MAKES = {
  food: (type) => kindOf(type) === 'farm',
  goods: (type) => kindOf(type) === 'factory' || kindOf(type) === 'mine',
  visitors: (type) => kindOf(type) === 'cafe' || kindOf(type) === 'cinema' || (kindOf(type) === 'park' && levelOf(type) > 1),
};

export const makesFor = (id, type) => MAKES[TOWNS[id].wants](type);

export const monthOf = (state) => (state.year - START_YEAR) * 12 + state.month;

// The town whose signpost stands on this tile, or undefined.
export function townAt(state, index) {
  const spots = townSpots(state.map);
  return Object.keys(TOWNS).find((id) => spots[id] === index);
}

// Whether trains can get from track at `start` to a finished station.
function trainsReach(state, start) {
  const found = new Set([start]);
  for (const at of found) {
    if (neighbors(at).some((n) => ['halt', 'station'].includes(working(state, state.tiles[n])))) return true;
    for (const next of neighbors(at)) if (railJoined(state.tiles, at, next)) found.add(next);
  }
  return false;
}

// A road on or beside the signpost meets a town, as does track there that leads to a station.
export function isMet(state, id) {
  const spot = townSpots(state.map)[id];
  const reached = [spot, ...neighbors(spot)].some((i) => state.tiles[i]?.type === 'road' || (hasTrack(state.tiles[i]) && trainsReach(state, i)));
  // Boats go up the river to the lake.
  return reached || (id === 'lakemere' && state.tiles.some((tile, i) => working(state, tile) === 'dock' && isRiverside(i, state.map, state.terrain)));
}

export const anyMet = (state) => Object.keys(TOWNS).some((id) => isMet(state, id));

// What each town asks for now: 2 to 5 crates, the same for both cities, new every 3 years.
export function offersOf(state) {
  const since = { salt: state.salt, month: 0, year: state.year - ((state.year - START_YEAR) % DEAL_YEARS) };
  return Object.fromEntries(Object.keys(TOWNS).map((id, i) => [id, 2 + Math.floor(chance(since, i, 47) * 4)]));
}

export const cratesOf = (state, player, id) => state.tiles.filter((tile) => tile?.owner === player && makesFor(id, working(state, tile) ?? '')).length;

// The deal a city has with a town, or null once it has run out.
export function dealOf(state, player, id) {
  const deal = state.deals?.[player]?.[id];
  return deal && monthOf(state) < deal.until ? deal : null;
}

// Units of power or water a city buys (below 0) or sells each year.
export const energyOf = (state, player, kind) => (hasExtra(state, kind) ? state.deals?.[player]?.[kind] ?? 0 : 0);

function withDeals(state, change) {
  const deals = state.money.map((_, i) => state.deals?.[i] ?? {});
  deals[state.current] = { ...deals[state.current], ...change };
  return { ...state, deals };
}

export function takeDeal(state, id) {
  if (state.over) return { ok: false, reason: 'The game is over.' };
  if (!Object.hasOwn(TOWNS, id)) return { ok: false, reason: 'Pick a town first.' };
  if (!isMet(state, id)) return { ok: false, reason: `Build a road to the ${TOWNS[id].name} signpost first.` };
  if (dealOf(state, state.current, id)) return { ok: false, reason: `You have a deal with ${TOWNS[id].name} already.` };
  return { ok: true, state: withDeals(state, { [id]: { crates: offersOf(state)[id], until: monthOf(state) + DEAL_YEARS * 12 } }) };
}

export function setEnergy(state, kind, units) {
  if (state.over) return { ok: false, reason: 'The game is over.' };
  if (!ENERGY.includes(kind) || !hasExtra(state, kind) || !ENERGY_STEPS.includes(units)) return { ok: false, reason: 'That cannot be traded here.' };
  if (units && !anyMet(state)) return { ok: false, reason: 'Build a road to a town signpost first.' };
  return { ok: true, state: withDeals(state, { [kind]: units }) };
}

// Units all cities buy together. They join the network that the town generator is on.
export function boughtUnits(state, kind) {
  const units = state.money.reduce((sum, _, player) => sum + Math.max(0, -energyOf(state, player, kind)), 0);
  return units && anyMet(state) ? units : 0;
}

// What a city really sells: each city gets the same share of the spare, and bought units are never sold on.
export function soldUnits(state, player, kind) {
  const asked = energyOf(state, player, kind);
  if (asked <= 0 || !anyMet(state)) return 0;
  const supply = kind === 'power' ? powerOf(state) : waterOf(state);
  const spare = Math.max(0, supply.made - supply.need - boughtUnits(state, kind));
  return Math.min(asked, Math.floor(spare / MODES[state.mode].players));
}

// What trade adds to a city's year. A deal that falls short pays for what was sent.
export function tradePay(state, player) {
  if (!state.deals?.[player]) return 0;
  let earned = 0;
  let spent = 0;
  for (const id of Object.keys(TOWNS)) {
    const deal = dealOf(state, player, id);
    if (deal && isMet(state, id)) earned += Math.min(deal.crates, cratesOf(state, player, id)) * CRATE_PAY;
  }
  for (const kind of ENERGY) {
    earned += soldUnits(state, player, kind) * SELL_PAY;
    if (anyMet(state)) spent += Math.max(0, -energyOf(state, player, kind)) * BUY_PRICE;
  }
  return Math.min(TRADE_MOST, earned - spent);
}

// The deals of a saved game, with anything broken left out.
export function checkedDeals(deals, players) {
  return Array.from({ length: players }, (_, i) => {
    const kept = {};
    for (const id of Object.keys(TOWNS)) {
      const { crates, until } = deals?.[i]?.[id] ?? {};
      if ([2, 3, 4, 5].includes(crates) && Number.isInteger(until)) kept[id] = { crates, until };
    }
    for (const kind of ENERGY) if (ENERGY_STEPS.includes(deals?.[i]?.[kind])) kept[kind] = deals[i][kind];
    return kept;
  });
}
