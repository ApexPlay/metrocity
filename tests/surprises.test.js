import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advanceMonth, currentEvent, isClosed, working, residents, COLS, START_YEAR, MONTHS } from '../src/game.js';
import { EVERY, REPAIR_COST, FIND, forecast, planOf, repair, surpriseMonth, surpriseNews, tooHot } from '../src/surprises.js';
import { pack, unpack } from '../src/save.js';

const extras = (level = 'lively') => ({ extras: { surprises: level } });
const offsets = (state) => [...Array(20).keys()].filter((y) => planOf({ ...state, year: START_YEAR + y }));

// Twenty houses for each city, along row 20.
function town(mode = 'solo', salt = 0) {
  const state = newGame(mode, null, { ...extras(), salt });
  const tiles = state.tiles.slice();
  state.money.forEach((_, owner) => { for (let i = 0; i < 20; i++) tiles[(20 + owner * 3) * COLS + i] = { type: 'house', owner }; });
  return { ...state, tiles };
}

// The town just before a surprise of this kind.
function before(kind, mode = 'solo') {
  for (let salt = 0; salt < 500; salt++) {
    const state = town(mode, salt);
    for (const y of offsets(state)) {
      const at = { ...state, year: START_YEAR + y };
      const plan = planOf(at);
      if (plan.kind === kind) return { ...at, month: plan.month };
    }
  }
  throw new Error(`no ${kind}`);
}

const closed = (state, owner) => state.tiles.filter((t) => t?.owner === owner && isClosed(state, t));

test('the calendar skips the first years, event years and the last year, and is off by default', () => {
  assert.deepEqual(offsets(newGame('solo', null, extras('gentle'))), [3, 8, 11, 15]);
  assert.deepEqual(offsets(newGame('solo', null, extras('lively'))), [3, 5, 8, 9, 11, 14, 15, 17]);
  for (const y of offsets(newGame('solo', null, extras()))) assert.equal(currentEvent({ year: START_YEAR + y }), null);
  assert.deepEqual(offsets(newGame('solo')), []);
  assert.equal(EVERY.gentle, 4);
  const kinds = offsets(town()).map((y) => planOf({ ...town(), year: START_YEAR + y }).kind);
  assert.ok(kinds.filter((k) => k === 'lucky').length >= 2);
});

test('the forecast comes 2 months ahead and matches what happens, also after a reload', () => {
  const at = before('fire');
  const early = { ...at, month: at.month - 2 };
  assert.equal(forecast(early).kind, 'fire');
  assert.match(surpriseNews(early).text, /Fire care/);
  const reloaded = unpack(pack({ state: early })).state;
  assert.deepEqual(planOf(reloaded), planOf(early));
  const after = surpriseMonth(at);
  assert.equal(closed(after, 0).length, 1);
  assert.match(surpriseNews(after).text, /everyone got out safely/);
});

test('a closed building stops, opens by itself, and can be repaired', () => {
  const after = surpriseMonth(before('fire'));
  const index = after.tiles.findIndex((t) => t && isClosed(after, t));
  assert.equal(working(after, after.tiles[index]), null);
  assert.equal(residents(after, index), 0);
  const fixed = repair(after, index);
  assert.equal(fixed.state.money[0], after.money[0] - REPAIR_COST);
  assert.equal(closed(fixed.state, 0).length, 0);
  let later = after;
  for (let i = 0; i < 3 * MONTHS.length / 12; i++) later = advanceMonth(later);
  assert.equal(closed(later, 0).length, 0);
});

test('both cities get the same, at most a tenth closes, and weather and finds work', () => {
  const duo = surpriseMonth(before('fire', 'duo'));
  assert.equal(closed(duo, 0).length, 1);
  assert.equal(closed(duo, 1).length, 1);
  const storm = before('storm');
  const wet = { ...storm, terrain: storm.tiles.map((_, i) => (Math.floor(i / COLS) === 21 ? { water: true } : null)), plants: storm.plants.map(() => null) };
  assert.equal(closed(surpriseMonth(wet), 0).length, 2);
  const small = { ...wet, tiles: wet.tiles.map((t, i) => (i % COLS < 9 ? t : null)) };
  assert.equal(closed(surpriseMonth(small), 0).length, 0);
  const trees = { ...wet, plants: wet.tiles.map((_, i) => (Math.floor(i / COLS) === 19 ? { kind: 'trees' } : null)) };
  assert.equal(closed(surpriseMonth(trees), 0).length, 0);
  const heat = surpriseMonth(before('heat'));
  assert.ok(tooHot(heat, 20 * COLS));
  const lucky = before('lucky', 'duo');
  assert.deepEqual(surpriseMonth(lucky).money, lucky.money.map((m) => m + FIND));
});
