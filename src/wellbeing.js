// Clean air, safety, fire care and health: four levels from 0 to 3 for any tile, all worked out from the state.
// Nobody is ever hurt: low safety only means mix-ups, such as lost bikes. No DOM.
// mood.js imports this and game.js imports mood.js, so nothing here may use game.js until a function is called.
import { COLS } from './maps.js';
import { CITY_LEVELS, around, countNearby, kindOf, levelOf, neighbors, residents, wither, working } from './game.js';
import { hillBetween } from './terrain.js';
import { nearCloudy } from './networks.js';

const SMOKE_REACH = 3;
const GREEN_REACH = 2;

const clamp = (level) => Math.max(0, Math.min(3, level));

const stepsBetween = (a, b) => Math.max(Math.abs(Math.floor(a / COLS) - Math.floor(b / COLS)), Math.abs((a % COLS) - (b % COLS)));

const kindAt = (state, index) => {
  const type = working(state, state.tiles[index]);
  return type ? kindOf(type) : null;
};

// A healthy tree, park or greenhouse, each of which takes 1 away from the smoke.
function cleans(state, index) {
  if (wither(state, index) >= 1) return false;
  if (!state.tiles[index]) return ['trees', 'pines'].includes(state.plants[index]?.kind);
  const type = working(state, state.tiles[index]);
  // A Greenhouse Farm and the farms leveled up from it, and every kind of park.
  return type !== null && ((kindOf(type) === 'farm' && levelOf(type) >= 2) || kindOf(type) === 'park');
}

// The smoke of the smokiest factory or mine in reach, and which kind it is: { level, source }.
export function smokeFrom(state, index) {
  let level = 0;
  let source = null;
  const near = [index, ...around(index, SMOKE_REACH)];
  for (const n of near) {
    const kind = kindAt(state, n);
    if (kind !== 'factory' && kind !== 'mine') continue;
    const steps = stepsBetween(index, n);
    // A mine and a Clean Factory make one step less smoke than a factory.
    const made = Math.min(3, 4 - steps) - (kind === 'mine' || working(state, state.tiles[n]) === 'cleanfactory' ? 1 : 0);
    // A factory wins a tie, and a raised hill in between stops the smoke.
    if ((made > level || (made === level && kind === 'factory')) && !hillBetween(state, n, index)) {
      level = made;
      source = kind;
    }
  }
  if (!level) return { level: 0, source: null };
  const green = [index, ...around(index, GREEN_REACH)].filter((n) => cleans(state, n)).length;
  return { level: clamp(level - green), source };
}

export const smokeLevel = (state, index) => smokeFrom(state, index).level;

// People per city, counted once for each state.
const townSizes = new WeakMap();

function peopleIn(state, player) {
  let sizes = townSizes.get(state);
  if (!sizes) {
    sizes = [];
    townSizes.set(state, sizes);
  }
  sizes[player] ??= state.tiles.reduce((sum, tile, index) => sum + (tile?.owner === player ? residents(state, index) : 0), 0);
  return sizes[player];
}

const ownerAt = (state, index, player) => state.tiles[index]?.owner ?? player ?? state.current;

// A small town looks after itself; a big one needs police. `player` is whose town an empty tile belongs to.
export function safetyLevel(state, index, player) {
  const people = peopleIn(state, ownerAt(state, index, player));
  const start = people < CITY_LEVELS[2] ? 2 : people < CITY_LEVELS[3] ? 1 : 0;
  return clamp(start + countNearby(state, index, 'police') + (countNearby(state, index, 'park') ? 1 : 0));
}

export function fireLevel(state, index) {
  const cover = countNearby(state, index, 'fire') || countNearby(state, index, 'watertower');
  const beside = neighbors(index).some((n) => kindAt(state, n) === 'factory');
  return clamp(1 + (cover ? 2 : 0) - (beside ? 1 : 0));
}

export function healthLevel(state, index) {
  return clamp(2 + (countNearby(state, index, 'clinic') ? 1 : 0) - (smokeLevel(state, index) >= 2 ? 1 : 0) - (nearCloudy(state, index) ? 1 : 0));
}

// The words for each level. For smoke, more is worse.
export const WORDS = {
  smoke: ['Clean air', 'Some smoke', 'Smoky', 'Very smoky'],
  safety: ['Mix-ups', 'Fairly safe', 'Safe', 'Very safe'],
  fire: ['Little fire care', 'Some fire care', 'Good fire care', 'Great fire care'],
  health: ['Poor health', 'Fair health', 'Good health', 'Great health'],
};

// Only the best and the weakest of the four, for a tile's tip.
export function wellbeingTip(state, index) {
  const smoke = smokeLevel(state, index);
  const four = [
    [3 - smoke, WORDS.smoke[smoke]],
    ...[['safety', safetyLevel], ['fire', fireLevel], ['health', healthLevel]].map(([id, levelOf]) => {
      const level = levelOf(state, index);
      return [level, WORDS[id][level]];
    }),
  ].sort((a, b) => b[0] - a[0]);
  const [best, weakest] = [four[0], four[3]];
  if (best[0] === weakest[0]) return `Air, safety, fire care and health: all ${['poor', 'fair', 'good', 'great'][best[0]]}.`;
  return `Best: ${best[1].toLowerCase()}. Weakest: ${weakest[1].toLowerCase()}.`;
}
