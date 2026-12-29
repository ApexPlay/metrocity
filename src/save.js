// Turns a game into text to keep on this device, and back. Pure functions only.

import { BUILDINGS, COLS, LAND, MODES, ORES, PLANTS, ROWS, UPGRADES } from './game.js';
import { newScoreLog } from './chart.js';
import { LAYOUTS } from './maps.js';
import { SCENARIOS } from './scenarios.js';
import { checkedBudget } from './budget.js';
import { checkedDeals } from './trade.js';
import { ZONE_KINDS } from './zones.js';

export const SAVE_VERSION = 1;
const SIZE = COLS * ROWS;
export const NAME_MAX = 24;
// A town name as it is kept and shown: one tidy line, or '' for no name. It is only ever put on the page as text.
export const cleanName = (name) => (typeof name === 'string' ? [...name.replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim() : '');
const MAPS = ['tiles', 'land', 'mountains', 'plants', 'terrain', 'lines', 'zones'];
// The best stars of each scenario are kept apart from the saved city, so a new game does not forget them.
export const STARS_KEY = 'metrocity-scenario-stars';

export function readStars(text) {
  try {
    const kept = Object.entries(JSON.parse(text) ?? {});
    return Object.fromEntries(kept.filter(([id, stars]) => Object.hasOwn(SCENARIOS, id) && [0, 1, 2, 3].includes(stars)));
  } catch {
    return {};
  }
}

export const bestStars = (best, id, stars) => ({ ...best, [id]: Math.max(best[id] ?? 0, stars) });

// Most of the map is empty, so only the spots with something on them are written down.
const shrink = (list) => list.flatMap((value, index) => (value ? [[index, value]] : []));

function grow(entries, fits) {
  const list = Array(SIZE).fill(null);
  for (const [index, value] of entries) {
    if (!Number.isInteger(index) || index < 0 || index >= SIZE || !fits(value)) throw new Error('bad map');
    list[index] = value;
  }
  return list;
}

const has = (object, key) => typeof key === 'string' && Object.hasOwn(object, key);
const FITS = {
  tiles: (tile) => has(BUILDINGS, tile?.type) && (tile.from === undefined || has(BUILDINGS, tile.from)),
  land: (kind) => has(LAND, kind),
  mountains: (mountain) => mountain?.ore === null || has(ORES, mountain?.ore),
  plants: (plant) => has(PLANTS, plant?.kind),
  terrain: (spot) => typeof spot?.water === 'boolean',
  lines: (line) => line === true,
  zones: (zone) => has(ZONE_KINDS, zone?.kind) && (zone.owner === 0 || zone.owner === 1),
};

// A joined building missing a part is turned back into the buildings it was made of, so the save still opens.
function repairBlocks(tiles) {
  const whole = (index) => {
    const { type, owner, block, start, ready } = tiles[index];
    const size = BUILDINGS[type].tiles;
    if (!size || !Number.isInteger(block)) return false;
    const fits = (n) => ['type', 'owner', 'block', 'start', 'ready'].every((key) => tiles[n]?.[key] === { type, owner, block, start, ready }[key]);
    const right = block % COLS < COLS - 1;
    const shapes = size === 4 ? [right ? [0, 1, COLS, COLS + 1] : []] : [right ? [0, 1] : [], [0, COLS]];
    return shapes.some((shape) => shape.some((step) => block + step === index) && shape.every((step) => fits(block + step)));
  };
  const broken = tiles.flatMap((tile, index) => (tile && (tile.block !== undefined || BUILDINGS[tile.type].joins) && !whole(index) ? [index] : []));
  for (const index of broken) {
    const { type, owner } = tiles[index];
    tiles[index] = { type: BUILDINGS[type].joins ?? type, owner };
  }
}

// game: { state, monthMs, scores, seen, eventYear, yearBook, name }. scores is the score log, seen the news already told.
export function pack({ state, ...rest }) {
  const small = { ...state };
  for (const name of MAPS) small[name] = shrink(state[name] ?? []);
  return JSON.stringify({ version: SAVE_VERSION, ...rest, state: small });
}

// The saved game, or null if the text is broken, or from a version of the game that saved differently.
export function unpack(text) {
  try {
    const { version, state: small, monthMs, scores, seen, eventYear, yearBook, name } = JSON.parse(text);
    if (version !== SAVE_VERSION || !has(MODES, small.mode)) return null;
    const { players } = MODES[small.mode];
    // Games saved before the named maps had their own shape don't say which map they are on: all had the straight river.
    const state = { ...small, map: small.map ?? null };
    for (const name of MAPS) state[name] = grow(small[name] ?? [], FITS[name]); // Older saves have no terrain.
    repairBlocks(state.tiles);
    if (!state.zones.some(Boolean)) delete state.zones; // Only towns with zones carry the map.
    // Cities saved before the extra challenges existed have neither.
    const { extras, salt } = state;
    state.extras = extras && typeof extras === 'object' && !Array.isArray(extras) ? extras : {};
    state.salt = Number.isInteger(salt) ? salt : 0;
    // A broken count of this year's zone growth starts over.
    const { grown } = state;
    if (grown !== undefined && !(Number.isInteger(grown?.year) && Array.isArray(grown.counts) && grown.counts.every(Number.isInteger) && Array.isArray(grown.news))) delete state.grown;
    // Broken closings and weather from surprises are dropped.
    state.tiles = state.tiles.map((tile) => {
      if (tile?.closedUntil === undefined || Number.isInteger(tile.closedUntil)) return tile;
      const { closedUntil, ...open } = tile;
      return open;
    });
    const { weather } = state;
    if (weather !== undefined && !(typeof weather?.kind === 'string' && Number.isInteger(weather.until))) delete state.weather;
    // A scenario from a later version, or one that does not fit, opens as a normal game on the same map.
    if (!has(SCENARIOS, state.scenario) || state.mode !== 'solo') delete state.scenario;
    const whole = (n, below = Infinity) => Number.isInteger(n) && n >= 0 && n < below;
    const perCity = (list, fits) => Array.isArray(list) && list.length === players && list.every(fits);
    const good = (state.map === null || has(LAYOUTS, state.map)) && whole(state.year) && whole(state.month, 12) && whole(state.current, players) && whole(state.buildsLeft)
      && typeof state.over === 'boolean' && typeof state.endless === 'boolean'
      && perCity(state.money, Number.isFinite) && perCity(state.change, Number.isFinite)
      && perCity(state.levels, (level) => whole(level))
      && perCity(state.upgrades, (owned) => Array.isArray(owned) && owned.every((id) => has(UPGRADES, id)));
    if (!good) return null;
    if (state.budget !== undefined) state.budget = checkedBudget(state.budget, players);
    if (state.deals !== undefined) state.deals = checkedDeals(state.deals, players);
    // The chart and the news are extras: a game still loads without them.
    const chart = perCity(scores?.series, Array.isArray) && whole(scores.turns) && whole(scores.every) && scores.every > 0;
    return {
      state,
      monthMs: Number.isFinite(monthMs) && monthMs > 0 ? monthMs : 0,
      scores: chart ? scores : newScoreLog(players),
      seen: Array.isArray(seen) ? seen : [],
      eventYear: eventYear ?? null,
      ...(cleanName(name) ? { name: cleanName(name) } : {}),
      ...(perCity(yearBook?.earned, Number.isFinite) && perCity(yearBook.people, Number.isFinite) ? { yearBook } : {}),
    };
  } catch {
    return null;
  }
}
