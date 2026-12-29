// Happy homes and land value: worked out fresh from the state. Pure, no DOM and no randomness.
// game.js imports this file too, so nothing here may use game.js until a function is called,
// and a mood never reads homeSize: the two would call each other.
import { tooHot } from './surprises.js';
import { around, countNearby, hasExtra, homeSize, isBuilt, isClosed, isHome, kindOf, neighbors, plantAt, smokeAt, wither, working } from './game.js';
import { fireLevel, healthLevel, safetyLevel, smokeFrom } from './wellbeing.js';
import { nearStop } from './transport.js';
import { nearCloudy, unpowered, unwatered } from './networks.js';
import { isWaterIn } from './terrain.js';
import { nearBags, nearYard } from './garbage.js';
import { fundingOf, taxMood } from './budget.js';
import { JAM_TILES, jamsOnWay } from './traffic.js';

export const MOOD_BASE = 50;
export const HAPPY_AT = 65;
export const FINE_AT = 35;
export const LEAVE_MONTHS = 6;
export const RETURN_MONTHS = 3;
export const GLAD_MONTHS = 12;
export const JOBLESS_LIMIT = 5;
const NEAR = 2;

const FUN = ['park', 'bandstand', 'cinema'];
const SHOPS = ['shop', 'cafe', 'bakery'];
const SERVICES = ['school', 'library', 'clinic', 'fire', 'police', 'post'];

// Working places of these kinds that reach a tile. Shops and mines have no reach, so they count within 2 tiles.
function count(state, index, kinds) {
  return kinds.reduce((sum, kind) => {
    if (kind === 'factory') return sum + smokeAt(state, index);
    if (kind !== 'shop' && kind !== 'mine') return sum + countNearby(state, index, kind);
    return sum + around(index, NEAR).filter((n) => {
      const type = n !== index && working(state, state.tiles[n]);
      return type && kindOf(type) === kind;
    }).length;
  }, 0);
}

const greenBeside = (state, index) => neighbors(index).some((n) => plantAt(state, n) && !state.tiles[n] && wither(state, n) === 0);

// People without a job in this city last month.
const jobless = (state, owner) => state.lastJobs?.[owner] ?? 0;

// Everything that raises or lowers this home's mood: the worst first, then the best.
export function moodReasons(state, index) {
  const tile = state.tiles[index];
  const reasons = [];
  const add = (key, points, text) => points && reasons.push({ key, points, text });
  const smoke = smokeFrom(state, index);
  const beside = neighbors(index).some((n) => kindOf(state.tiles[n]?.type) === 'factory');
  // Smoke counts once, however many places make it. A mine too far off to smoke is still noisy.
  if (smoke.level >= 2 && smoke.source === 'factory') {
    add('factory', -20, beside ? 'The factory next door is smoky.' : 'A factory nearby is smoky.');
  } else if (smoke.level >= 2) add('mine', -20, 'The mine nearby is dusty and noisy.');
  else add('mine', count(state, index, ['mine']) ? -20 : 0, 'The mine nearby is noisy.');
  const care = (key, level, low, high) => add(key, level === 0 ? -8 : level === 3 ? 4 : 0, level ? high : low);
  care('safety', safetyLevel(state, index), 'There are mix-ups here: lost bikes and chalk on walls.', 'The street feels very safe.');
  care('fire', fireLevel(state, index), 'No fire crew is close to the factory next door.', 'The fire crew is close by.');
  care('health', healthLevel(state, index), 'It is hard to stay healthy here.', 'Everybody here feels healthy.');
  add('jobs', jobless(state, tile?.owner) >= JOBLESS_LIMIT ? -10 : 0, 'There are not enough jobs in town.');
  add('fun', 10 * Math.min(2, count(state, index, FUN)), 'It is nice to have a park or music nearby.');
  add('service', 6 * Math.min(3, count(state, index, SERVICES)) * fundingOf(state, state.tiles[index].owner).mood, 'Good town services are close by.');
  add('shop', 5 * Math.min(2, count(state, index, SHOPS)), 'The shops are handy.');
  add('green', greenBeside(state, index) ? 4 : 0, 'The trees and flowers next door look lovely.');
  add('bus', nearStop(state, index) ? 4 : 0, 'The bus stop is close by.');
  add('highway', neighbors(index).some((n) => state.tiles[n]?.type === 'highway') ? -10 : 0, 'The highway next door is noisy.');
  add('rush', hasExtra(state, 'rushhour') && jamsOnWay(state, index) >= JAM_TILES ? -10 : 0, 'The way to work is jammed.');
  const tax = isHome(state.tiles[index]) ? taxMood(state, state.tiles[index].owner) : 0;
  add('power', unpowered(state, index) ? -15 : 0, 'The lights are off: there is not enough power.');
  add('water', unwatered(state, index) ? -15 : 0, 'There is no clean water here.');
  add('cloudy', nearCloudy(state, index) ? -8 : 0, 'The water nearby is cloudy.');
  add('garbage', nearBags(state, index) ? -8 : 0, 'Bags of garbage are waiting here.');
  add('yard', nearYard(state, index) ? -5 : 0, 'The recycling yard next door is busy.');
  add('heat', tooHot(state, index) ? -10 : 0, 'It is very hot, with no park or water tower nearby.');
  add('tax', tax, tax < 0 ? 'Taxes are high.' : 'Low taxes are welcome.');
  return reasons.sort((a, b) => (a.points < 0) === (b.points < 0) ? Math.abs(b.points) - Math.abs(a.points) : a.points - b.points);
}

export const moodOf = (state, index) => Math.max(0, Math.min(100,
  moodReasons(state, index).reduce((sum, reason) => sum + reason.points, MOOD_BASE)));

export const faceOf = (mood) => (mood >= HAPPY_AT ? 'happy' : mood >= FINE_AT ? 'fine' : 'unhappy');

// The words for a tapped home, such as "Fine, 48. The factory next door is smoky. A park would help."
export function moodTip(state, index) {
  const reasons = moodReasons(state, index);
  const mood = moodOf(state, index);
  const face = faceOf(mood);
  const has = (key, most) => (reasons.find((r) => r.key === key)?.points ?? 0) >= most;
  let help = '';
  if (face !== 'happy') {
    const worst = reasons[0]?.points < 0 ? reasons[0].key : null;
    if (worst === 'jobs') help = 'More jobs would help.';
    else if (worst === 'highway') help = 'Homes a tile away from the highway are quieter.';
    else if (worst === 'rush') help = 'An avenue or a second road would help.';
    else if (worst === 'power') help = 'A windmill, solar field or power line would help.';
    else if (worst === 'water') help = 'A pump or water tower on this road would help.';
    else if (worst === 'cloudy') help = 'A water works would help.';
    else if (worst === 'garbage') help = 'A recycling yard or compost garden on a road nearby would help.';
    else if (worst === 'heat') help = 'A park or water tower would help.';
    else if (worst === 'tax') help = 'A lower tax would help.';
    else if (worst === 'safety') help = 'A police station would help.';
    else if (worst === 'fire') help = 'A fire station or water tower would help.';
    else if (worst === 'health') help = 'A clinic would help.';
    else if (!has('fun', 20)) help = 'A park would help.';
    else if (!has('service', 18)) help = 'A school or clinic would help.';
    else if (!has('shop', 10)) help = 'A shop would help.';
  }
  return [`${face[0].toUpperCase()}${face.slice(1)}, ${mood}.`, reasons[0]?.text, help].filter(Boolean).join(' ');
}

// The city's finished homes: how many, how many are unhappy, and what bothers the unhappy ones most.
export function cityMood(state, player) {
  let homes = 0;
  let unhappy = 0;
  const bother = {};
  state.tiles.forEach((tile, index) => {
    if (tile?.owner !== player || !isHome(tile) || !isBuilt(state, tile) || isClosed(state, tile)) return;
    homes += 1;
    if (faceOf(moodOf(state, index)) !== 'unhappy') return;
    unhappy += 1;
    for (const { key, points } of moodReasons(state, index)) if (points < 0) bother[key] = (bother[key] ?? 0) - points;
  });
  const top = Object.keys(bother).sort((a, b) => bother[b] - bother[a])[0] ?? null;
  return { homes, unhappy, top };
}

// Land value from 1 to 5 coins, or 0 for water. It informs only, for now.
export function landValue(state, index) {
  if (isWaterIn(state, index)) return 0;
  const value = 2 + count(state, index, ['park'])
    + (around(index, NEAR).some((n) => isWaterIn(state, n)) ? 1 : 0)
    + (count(state, index, SERVICES) >= 2 ? 1 : 0)
    - count(state, index, ['factory', 'mine']);
  return Math.max(1, Math.min(5, value));
}

// An empty home waiting for a new family.
export const forRent = (state, index) => hasExtra(state, 'moving') && isBuilt(state, state.tiles[index])
  && isHome(state.tiles[index]) && state.tiles[index].moved < 0 && homeSize(state, index) === 0;

function moveHome(state, tile, index) {
  const mood = moodOf(state, index);
  let moved = tile.moved ?? 0;
  let sad = tile.sad ?? 0;
  let glad = tile.glad ?? 0;
  if (mood < FINE_AT) {
    glad = 0;
    sad += 1;
    if (sad >= LEAVE_MONTHS) {
      sad = 0;
      if (homeSize(state, index) > 0) moved -= 1;
    }
  } else {
    sad = 0;
    const back = moved < 0 && mood > FINE_AT;
    glad = back || (moved >= 0 && mood >= HAPPY_AT) ? glad + 1 : 0;
    if (back && glad >= RETURN_MONTHS) {
      moved += 1;
      glad = 0;
    } else if (!back && glad >= GLAD_MONTHS) {
      moved = 1;
      glad = 0;
    }
  }
  if (moved === (tile.moved ?? 0) && sad === (tile.sad ?? 0) && glad === (tile.glad ?? 0)) return tile;
  const { moved: _moved, sad: _sad, glad: _glad, ...rest } = tile;
  return { ...rest, ...(moved && { moved }), ...(sad && { sad }), ...(glad && { glad }) };
}

// One month of families moving out and back in. Only the Moving homes extra does this.
export function moveMonth(state) {
  if (!hasExtra(state, 'moving')) return state;
  const tiles = state.tiles.map((tile, index) => (isHome(tile) && isBuilt(state, tile) && !isClosed(state, tile) ? moveHome(state, tile, index) : tile));
  return tiles.some((tile, index) => tile !== state.tiles[index]) ? { ...state, tiles } : state;
}
