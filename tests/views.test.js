import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLS, ROWS, newGame, reach } from '../src/game.js';
import { LEVELS, VIEWS, comingSoon, nextView, viewById, viewText } from '../src/views.js';

const at = (row, col) => row * COLS + col;
const HOME = at(8, 8);

// A game with these buildings put straight on the map: [index, type, owner, more].
function town(buildings, mode = 'solo') {
  const state = newGame(mode);
  const tiles = [...state.tiles].map((tile) => (tile?.type === 'road' ? tile : null));
  for (const [index, type, owner = 0, more] of buildings) tiles[index] = { type, owner, ...more };
  return { ...state, tiles };
}

const levelOf = (state, id, index, player = 0) => viewById(id).levels(state, player)[index];

test('levels match reach at distance 0, 2, 3 and 4', () => {
  for (const [id, type] of [['fun', 'park'], ['fun', 'bandstand'], ['shops', 'cafe'], ['services', 'school'], ['smoke', 'factory']]) {
    const state = town([[HOME, type]]);
    for (const distance of [0, 1, 2, 3, 4]) {
      const index = HOME + distance;
      const expected = reach(type, index).includes(HOME) ? 1 : 0;
      assert.equal(levelOf(state, id, index), expected, `${type} at distance ${distance}`);
    }
  }
});

test('more places make a higher level, up to great', () => {
  const parks = [1, 2, 3, 4].map((n) => [HOME + n * COLS, 'park']);
  assert.equal(levelOf(town(parks.slice(0, 2)), 'fun', HOME), 2);
  const near = [[HOME - 1, 'park'], [HOME + 1, 'park'], [HOME - COLS, 'park'], [HOME + COLS, 'park']];
  assert.equal(levelOf(town(near), 'fun', HOME), 3);
});

test('unfinished buildings do not count and show as coming soon', () => {
  const state = town([[HOME, 'park', 0, { ready: 99 }], [HOME + 5, 'shop', 0, { ready: 99 }]]);
  assert.equal(levelOf(state, 'fun', HOME + 1), 0);
  assert.equal(levelOf(state, 'jobs', HOME + 5), 0);
  assert.ok(comingSoon(state, 'fun', HOME));
  assert.ok(comingSoon(state, 'jobs', HOME + 5));
  assert.ok(!comingSoon(state, 'smoke', HOME));
  assert.match(viewText(state, 'fun', HOME), /coming soon/);
});

test('every view has a name, a legend and text', () => {
  const state = town([[HOME, 'house']]);
  for (const view of VIEWS) {
    assert.ok(view.name);
    const levels = view.levels(state, 0);
    assert.equal(levels.length, COLS * ROWS);
    assert.ok(levels.every((level) => LEVELS[level]));
    if (view.id === 'normal') {
      assert.equal(viewText(state, view.id, HOME), '');
      continue;
    }
    assert.equal(view.legend.length, LEVELS.length);
    assert.equal(new Set(view.legend).size, LEVELS.length);
    assert.ok(viewText(state, view.id, HOME).startsWith(`${view.name}: `));
  }
});

test('next view steps through them all and comes back to normal', () => {
  let id = 'normal';
  const seen = VIEWS.map(() => (id = nextView(id)));
  assert.equal(new Set(seen).size, VIEWS.length);
  assert.equal(id, 'normal');
});

test('each player gets their own jobs and their own upgraded reach', () => {
  const state = town([[HOME, 'shop', 0], [HOME + 5, 'factory', 1], [at(2, 2), 'fire', 0], [at(2, 14), 'fire', 1]], 'duo');
  assert.equal(levelOf(state, 'jobs', HOME, 0), 1);
  assert.equal(levelOf(state, 'jobs', HOME, 1), 0);
  assert.equal(levelOf(state, 'jobs', HOME + 5, 1), 2);
  // Volunteers send only their own city's fire station 1 tile farther.
  state.upgrades[0] = ['volunteers'];
  assert.equal(levelOf(state, 'services', at(2, 5)), 1);
  assert.equal(levelOf(state, 'services', at(2, 17)), 0);
});
