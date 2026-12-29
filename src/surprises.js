// The Surprises extra: now and then a storm, a small kitchen fire, a heat wave, heavy snow, a power cut or a lucky
// find. A forecast comes 2 months ahead. Nobody is hurt and nothing is destroyed: a building is only closed for a while.
// Pure, no DOM and no randomness. game.js imports this file, so nothing here may use game.js until a function is called.
import {
  START_YEAR, around, blockOf, chance, countNearby, currentEvent, isBuilt, isClosed, kindOf, monthsPlayed, neighbors,
  wither, working, yearsOf,
} from './game.js';
import { isWaterIn } from './terrain.js';
import { fireLevel } from './wellbeing.js';

export const EVERY = { gentle: 4, lively: 2 }; // Years between surprises.
export const FIRST_YEAR = 3; // The first 3 years are calm.
export const WARNING = 2; // Months ahead the forecast comes.
export const REPAIR_COST = 20;
export const FIND = 40;
export const SHARE = 10; // At most one in this many of a city's buildings is closed.
export const KINDS = {
  storm: { name: 'Big storm', helps: 'Trees nearby help.' },
  fire: { name: 'Kitchen fire', helps: 'Fire care nearby helps.' },
  heat: { name: 'Heat wave', helps: 'Parks and water towers near homes help.', months: 3 },
  snow: { name: 'Snowed in', helps: 'Avenues and buses help.', months: 2 },
  power: { name: 'Power cut', helps: 'Power lines between networks and spare power help.', months: 1 },
  lucky: { name: 'Lucky find', helps: 'Just something nice.' },
};

export const levelOfSurprises = (state) => (Object.hasOwn(EVERY, state.extras?.surprises) ? state.extras.surprises : null);

// The surprise of this year, the same for both cities: { month, kind }, or null in a calm year.
export function planOf(state) {
  const level = levelOfSurprises(state);
  if (!level) return null;
  const offset = state.year - START_YEAR;
  if (!state.endless && offset >= yearsOf(state) - 1) return null;
  // A year with a town event already has its news, so the surprise waits a year.
  let count = 0;
  for (let base = FIRST_YEAR; base <= offset; base += EVERY[level], count++) {
    const year = currentEvent({ year: START_YEAR + base }) ? base + 1 : base;
    if (year !== offset) continue;
    const roll = (use) => chance({ salt: state.salt, year: state.year, month: 0 }, 0, use);
    const month = WARNING + Math.floor(roll(101) * (12 - WARNING));
    // One in three is a good one.
    if ((((state.salt ?? 0) >>> 0) % 3 + count) % 3 === 2) return { month, kind: 'lucky' };
    const bad = ['storm', 'fire', 'heat', 'snow', ...(state.extras.power === true ? ['power'] : [])];
    return { month, kind: bad[Math.floor(roll(102) * bad.length)] };
  }
  return null;
}

// What the forecast says this month, or null.
export function forecast(state) {
  const plan = !state.over && planOf(state);
  return plan && state.month === plan.month - WARNING ? plan : null;
}

export const weatherIs = (state, kind) => !state.over && state.weather?.kind === kind && state.weather.until > monthsPlayed(state);

// A home that minds the heat: no park or water tower near it.
export const tooHot = (state, index) => weatherIs(state, 'heat') && !countNearby(state, index, 'park') && !countNearby(state, index, 'watertower');

// The city's buildings, each as the list of its tiles.
const buildingsOf = (state, player) => state.tiles.flatMap((tile, index) => (
  tile?.owner === player && (tile.block === undefined || tile.block === index) ? [blockOf(state, index)] : []));

const treeNear = (state, index) => around(index, 2)
  .some((n) => ['trees', 'pines'].includes(state.plants[n]?.kind) && isBuilt(state, state.plants[n]) && wither(state, n) < 1);
const waterNear = (state, index) => [index, ...around(index, 2)].some((n) => isWaterIn(state, n));

// The buildings of one city that this surprise closes, and for how long.
function closings(state, kind, player) {
  const all = buildingsOf(state, player);
  const room = Math.floor(all.length / SHARE) - all.filter((parts) => isClosed(state, state.tiles[parts[0]])).length;
  const open = all.filter(([first]) => !isClosed(state, state.tiles[first]) && isBuilt(state, state.tiles[first]) && working(state, state.tiles[first]));
  const fits = open.filter((parts) => (kind === 'storm'
    ? parts.some((i) => waterNear(state, i)) && !parts.some((i) => treeNear(state, i))
    : kindOf(state.tiles[parts[0]].type) !== 'park'));
  return fits.map((parts) => ({ parts, roll: chance(state, parts[0], 103) })).sort((a, b) => a.roll - b.roll)
    .slice(0, Math.max(0, Math.min(room, kind === 'storm' ? 3 : 1)))
    .map(({ parts }) => ({ parts, months: kind === 'storm' ? 2 : parts.some((i) => fireLevel(state, i) >= 2) ? 1 : 3 }));
}

// Called once for each new month: opens what is mended, and lets this month's surprise happen.
export function surpriseMonth(before) {
  if (!levelOfSurprises(before) || before.over) return before;
  const now = monthsPlayed(before);
  let state = before;
  if (state.weather && state.weather.until <= now) {
    const { weather, ...calm } = state;
    state = calm;
  }
  if (state.tiles.some((tile) => tile?.closedUntil <= now)) {
    state = {
      ...state,
      tiles: state.tiles.map((tile) => {
        if (!(tile?.closedUntil <= now)) return tile;
        const { closedUntil, ...open } = tile;
        return open;
      }),
    };
  }
  const plan = planOf(state);
  if (plan?.month !== state.month) return state;
  const { kind } = plan;
  if (kind === 'lucky') return { ...state, money: state.money.map((money) => money + FIND) };
  if (KINDS[kind].months) return { ...state, weather: { kind, until: now + KINDS[kind].months } };
  const shut = state.money.flatMap((_, player) => closings(state, kind, player));
  if (!shut.length) return state;
  const tiles = state.tiles.slice();
  for (const { parts, months } of shut) for (const i of parts) tiles[i] = { ...tiles[i], closedUntil: now + months };
  return { ...state, tiles };
}

// Opens a closed building at once, for money but no build.
export function repair(state, index) {
  const tile = state.tiles[index];
  if (state.over || !tile || !isClosed(state, tile)) return { ok: false, reason: 'This is not closed.' };
  if (tile.owner !== state.current) return { ok: false, reason: 'That belongs to the other player.' };
  if (state.money[state.current] < REPAIR_COST) return { ok: false, reason: `Repairs cost $${REPAIR_COST}. It also opens by itself, for free.` };
  const tiles = state.tiles.slice();
  for (const i of blockOf(state, index)) {
    const { closedUntil, ...open } = tiles[i];
    tiles[i] = open;
  }
  const money = state.money.slice();
  money[state.current] -= REPAIR_COST;
  return { ok: true, state: { ...state, tiles, money } };
}

// The words for the news card: { kind, title, text }, or null.
export function surpriseNews(state) {
  const plan = !state.over && planOf(state);
  if (!plan) return null;
  const { name, helps } = KINDS[plan.kind];
  if (forecast(state)) {
    const soon = {
      storm: 'A big storm is on the way. Some buildings near water may close.',
      fire: 'Kitchens are busy: a small kitchen fire is likely. A building may close.',
      heat: 'A heat wave is on the way.',
      snow: 'Heavy snow is on the way. Roads will carry half.',
      power: 'Work on the wires: one power network will have half its power.',
      lucky: 'Diggers have spotted something old in the ground.',
    }[plan.kind];
    return { kind: plan.kind, title: `Forecast: ${name}`, text: `${soon} In ${WARNING} months. ${helps}` };
  }
  if (plan.month !== state.month) return null;
  const closed = state.tiles.filter((tile, i) => tile && isClosed(state, tile) && (tile.block === undefined || tile.block === i)).length;
  const shut = closed
    ? `${closed} ${closed === 1 ? 'building is' : 'buildings are'} closed for repairs. Tap one to repair it for $${REPAIR_COST}, or wait and it opens by itself.`
    : 'Everything stays open. Well done!';
  const text = {
    storm: `The storm is here. ${shut}`,
    fire: `A small kitchen fire: everyone got out safely. ${shut}`,
    heat: 'It is very hot. Homes without a park or water tower nearby are less happy for 3 months.',
    snow: 'Snowed in! Roads carry half for 2 months.',
    power: 'Power cut: one network has half its power for a month.',
    lucky: `A museum piece was found while digging. Each city gets $${FIND}!`,
  }[plan.kind];
  return { kind: plan.kind, title: name, text };
}
