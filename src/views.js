// Data views: how well each tile is covered. Views only read the state and use the same
// range helpers as the rules, so the map never disagrees with the score. No DOM.
import { trafficLevel } from './traffic.js';
import { BUILDINGS, COLS, ROWS, countNearby, isBuilt, isHome, jobsOf, kindOf, working } from './game.js';
import { faceOf, landValue, moodOf } from './mood.js';

export const LEVELS = ['none', 'low', 'good', 'great'];

const SIZE = () => Array.from({ length: COLS * ROWS }, (_, i) => i);

// Coverage by the number of these places that reach a tile: 1, 2, then 3 or more.
const coverage = (kinds) => (state) => SIZE().map((i) => Math.min(3, kinds.reduce((sum, kind) => sum + countNearby(state, i, kind), 0)));

const reachView = (id, name, legend, kinds) => ({
  id, name, legend, levels: coverage(kinds), source: (state, tile) => kinds.includes(kindOf(tile.type)),
});

// 0 is no finished home; then unhappy, fine and happy.
const FACE_LEVEL = { unhappy: 1, fine: 2, happy: 3 };

// How many jobs one workplace of the current city has: up to 3, up to 6, more.
const jobLevel = (jobs) => (jobs > 6 ? 3 : jobs > 3 ? 2 : jobs > 0 ? 1 : 0);

export const VIEWS = [
  { id: 'normal', name: 'Normal', legend: [], levels: () => SIZE().map(() => 0), source: () => false },
  reachView('fun', 'Parks and fun', ['None nearby', '1 nearby', '2 nearby', '3 or more'], ['park', 'bandstand', 'cinema']),
  reachView('shops', 'Cafes and bakeries', ['None nearby', '1 nearby', '2 nearby', '3 or more'], ['cafe', 'bakery']),
  reachView('services', 'Schools and services', ['None nearby', '1 nearby', '2 nearby', '3 or more'],
    ['school', 'library', 'clinic', 'townhall', 'fire', 'police', 'post', 'watertower']),
  reachView('smoke', 'Smoke', ['Clean air', 'Some smoke', 'Smoky', 'Very smoky'], ['factory']),
  {
    id: 'happy',
    name: 'Happiness',
    legend: ['No home', 'Unhappy', 'Fine', 'Happy'],
    levels: (state) => SIZE().map((i) => {
      const tile = state.tiles[i];
      return isHome(tile) && isBuilt(state, tile) ? FACE_LEVEL[faceOf(moodOf(state, i))] : 0;
    }),
    source: () => false,
  },
  {
    id: 'value',
    name: 'Land value',
    legend: ['1 coin or water', '2 coins', '3 coins', '4 or 5 coins'],
    levels: (state) => SIZE().map((i) => Math.max(0, Math.min(3, landValue(state, i) - 1))),
    source: () => false,
  },
  {
    id: 'traffic',
    name: 'Traffic',
    legend: ['No road', 'Quiet', 'Busy', 'Jammed'],
    levels: (state) => SIZE().map((i) => trafficLevel(state, i)),
    source: () => false,
  },
  {
    id: 'jobs',
    name: 'Jobs',
    legend: ['No jobs here', '1 to 3 jobs', '4 to 6 jobs', '7 jobs or more'],
    levels: (state, player) => SIZE().map((i) => {
      const tile = state.tiles[i];
      const type = working(state, tile);
      return type && tile.owner === player ? jobLevel(jobsOf(state, type, player)) : 0;
    }),
    source: (state, tile) => Boolean(BUILDINGS[tile.type].jobs) && tile.owner === state.current,
  },
];

export const viewById = (id) => VIEWS.find((view) => view.id === id) ?? VIEWS[0];

export const nextView = (id) => VIEWS[(VIEWS.indexOf(viewById(id)) + 1) % VIEWS.length].id;

// Something this view counts that is still being built, so it does not count yet.
export function comingSoon(state, viewId, index) {
  const tile = state.tiles[index];
  return Boolean(tile && !working(state, tile) && viewById(viewId).source(state, tile));
}

// The words for one tile, for screen readers. Pass the levels when they are already worked out.
export function viewText(state, viewId, index, levels) {
  const view = viewById(viewId);
  if (view.id === 'normal') return '';
  if (comingSoon(state, view.id, index)) return `${view.name}: coming soon`;
  const level = (levels ?? view.levels(state, state.current))[index];
  return `${view.name}: ${view.legend[level].toLowerCase()}`;
}
