// The scenario towns: each has its own land, starting town, money, time and three goals, one star each.
// Pure data, plus goalsOf to say how far a game has got. Never change the seed or map of a released scenario.
import { COLS, RIVER_COL, ROWS, firstRoads, isWater } from './maps.js';
import { isHome, kindOf, reach, stats, working } from './game.js';

// A row of the same building: run('house', 24, 31, 6) is six houses from column 24 going right.
const run = (type, col, row, count) => Array.from({ length: count }, (_, i) => [type, col + i, row]);

// start: [type, column, row] of everything that stands there on the first day, besides the usual main road.
export const SCENARIOS = {
  hollow: {
    name: 'Smoky Hollow', map: 'hollow', seed: 101, money: 150, years: 12,
    story: 'Four factories puff away right beside six homes. Can you give everyone fresh air?',
    start: [...run('house', 24, 31, 6), ['factory', 23, 33], ['factory', 25, 33], ['factory', 28, 33], ['factory', 30, 33]],
    goals: ['people40', 'cleanAir', 'parks4'],
  },
  shores: {
    name: 'Two Shores', map: 'shores', seed: 202, money: 250, years: 12,
    story: 'Homes on one side of the river, work on the other, and only one bridge in between.',
    start: [...run('house', 28, 31, 6), ...run('house', 29, 33, 4), ['shop', 37, 31], ['shop', 39, 31], ['shop', 38, 33]],
    goals: ['bridges3', 'people60', 'allWork'],
  },
  quiet: {
    name: 'Quiet Village', map: 'quiet', seed: 303, money: 80, years: 10,
    story: 'A sleepy village with nowhere to work. Wake it up, one job at a time.',
    start: [...run('house', 25, 31, 4), ...run('house', 25, 33, 4)],
    goals: ['jobs30', 'save1000', 'learnCare'],
  },
  rail: {
    name: 'Rail Town', map: 'rail', seed: 404, money: 300, years: 15,
    story: 'The new station was built far out in the fields. Join it up and grow.',
    start: [['station', 22, 18], ['road', 22, 19], ...run('house', 24, 31, 4), ['shop', 28, 31]],
    goals: ['toStation', 'people80', 'score1000'],
  },
};

export const scenarioOf = (state) => (Object.hasOwn(SCENARIOS, state.scenario ?? '') ? SCENARIOS[state.scenario] : null);

const count = (state, test) => state.tiles.filter((tile, index) => tile && test(tile, index)).length;
const open = (state, type) => count(state, (tile) => working(state, tile) === type);
// Homes with a factory, finished or not, close enough to bother them.
const smokyHomes = (state) => count(state, (tile, index) => isHome(tile) && reach('factory', index).some((n) => kindOf(state.tiles[n]?.type) === 'factory'));

// Whether a road leads from the main road to the station.
function roadToStation(state) {
  const near = (i) => [i - COLS, i + COLS, i % COLS ? i - 1 : -1, i % COLS < COLS - 1 ? i + 1 : -1]
    .filter((n) => n >= 0 && n < COLS * ROWS);
  const road = (i) => state.tiles[i]?.type === 'road';
  const queue = [firstRoads(state.map)[0]].filter(road);
  const seen = new Set(queue);
  for (const at of queue) {
    for (const next of near(at)) {
      if (state.tiles[next]?.type === 'station') return true;
      if (road(next) && !seen.has(next)) { seen.add(next); queue.push(next); }
    }
  }
  return false;
}

// Columns of the river with a road across them.
const bridges = (state) => count(state, (tile, index) => tile.type === 'road' && index % COLS === RIVER_COL && isWater(index, state.map));

const atLeast = (text, target, now) => ({ text, target, now, done: now >= target });
const GOALS = {
  people40: (state) => atLeast('40 people live here', 40, stats(state, 0).people),
  people60: (state) => atLeast('60 people live here', 60, stats(state, 0).people),
  people80: (state) => atLeast('80 people live here', 80, stats(state, 0).people),
  // Counts down: now is the homes still beside a factory.
  cleanAir: (state) => {
    const now = smokyHomes(state);
    return { text: 'No home beside a factory', target: 0, now, done: now === 0 && count(state, isHome) > 0 };
  },
  parks4: (state) => atLeast('4 parks', 4, count(state, (tile) => ['park', 'grandpark'].includes(working(state, tile)))),
  bridges3: (state) => atLeast('3 bridges over the river', 3, bridges(state)),
  allWork: (state) => {
    const { people, jobs } = stats(state, 0);
    return { text: 'Everyone has a job', target: people, now: Math.min(jobs, people), done: people > 0 && jobs >= people };
  },
  jobs30: (state) => atLeast('30 jobs', 30, stats(state, 0).jobs),
  save1000: (state) => atLeast('$1000 saved', 1000, state.money[0]),
  learnCare: (state) => atLeast('A school and a clinic', 2, Math.min(1, open(state, 'school')) + Math.min(1, open(state, 'clinic'))),
  toStation: (state) => atLeast('A road to the station', 1, Number(roadToStation(state))),
  score1000: (state) => atLeast('Score 1000 points', 1000, stats(state, 0).score),
};

// The three goals of this game as { text, done, now, target }, or none for a normal game.
export const goalsOf = (state) => (scenarioOf(state)?.goals ?? []).map((id) => GOALS[id](state));

// How far a goal has got, in a few words. A goal with a target of 0 counts down instead.
export const progressOf = ({ now, target }) => (target === 0 ? `${now} still too close` : `${Math.min(now, target)} of ${target}`);
