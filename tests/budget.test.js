import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COLS, ROWS, START_YEAR, newGame, stats, incomeBreakdown, advanceMonth, endTurn } from '../src/game.js';
import { TAX, FUNDING, budgetOf, setBudget, takeLoan, loanProblem } from '../src/budget.js';
import { moodOf } from '../src/mood.js';
import { pack, unpack } from '../src/save.js';

const ROAD = ROWS / 2;
const at = (row, col) => row * COLS + col;
// Homes, a shop and two services beside the first road, all long since built.
function town(options = {}, mode = 'solo') {
  const state = newGame(mode, null, options);
  const tiles = state.tiles.slice();
  for (const [col, type] of [[0, 'house'], [1, 'house'], [2, 'shop'], [3, 'fire'], [4, 'police']]) {
    tiles[at(ROAD - 1, col)] = { type, owner: 0 };
  }
  return { ...state, tiles };
}
const set = (state, change) => setBudget(state, change).state;
const passYear = (state) => {
  const { year } = state;
  let next = state;
  while (!next.over && next.year === year) next = advanceMonth(next);
  return next;
};

test('normal tax and funding change nothing, chosen or not', () => {
  const state = town();
  const chosen = set(state, { tax: 'normal', funding: 'normal' });
  assert.deepEqual(stats(chosen, 0), stats(state, 0));
  assert.deepEqual(passYear(chosen).money, passYear(state).money);
});

test('tax changes the money from homes, and high tax costs a person a home without Moving homes', () => {
  const state = town();
  const { people, income } = stats(state, 0);
  const low = stats(set(state, { tax: 'low' }), 0);
  const high = stats(set(state, { tax: 'high' }), 0);
  assert.equal(low.people, people);
  assert.equal(low.income, income - Math.floor(people * TAX.normal.perPerson) + Math.floor(people * TAX.low.perPerson));
  assert.equal(high.people, people - 2); // one fewer in each of the two homes
  assert.equal(high.income, income - Math.floor(people * TAX.normal.perPerson) + Math.floor((people - 2) * TAX.high.perPerson));
});

test('with Moving homes, tax changes how happy homes are', () => {
  const state = town({ extras: { moving: true } });
  const home = at(ROAD - 1, 0);
  const mood = moodOf(state, home);
  assert.ok(moodOf(set(state, { tax: 'low' }), home) > mood);
  assert.ok(moodOf(set(state, { tax: 'high' }), home) < mood);
});

test('each service saves or costs money with the funding', () => {
  const state = town();
  const line = (funding, label) => incomeBreakdown(set(state, { funding }), 0).money.find((part) => part.label === label)?.amount;
  assert.equal(line('small', 'Saved on services'), 2 * FUNDING.small.yearly);
  assert.equal(line('full', 'Full service funding'), 2 * FUNDING.full.yearly);
});

test('a loan is paid back exactly, and a missed payment waits for the next year', () => {
  for (const [amount, total] of [[100, 120], [200, 240]]) {
    let state = takeLoan(newGame('solo'), amount).state;
    const start = state.money[0];
    let paid = 0;
    while (budgetOf(state, 0).loan) {
      const before = state.money[0];
      state = endTurn(state);
      paid += before - state.money[0];
      assert.ok(state.money[0] >= 0);
    }
    assert.equal(start - state.money[0], total);
    assert.equal(paid, total);
  }
  let poor = takeLoan(newGame('solo'), 100).state;
  poor = endTurn({ ...poor, money: [10] });
  assert.equal(poor.money[0], 0);
  assert.equal(budgetOf(poor, 0).loan.owed, 110);
  poor = endTurn({ ...poor, money: [200] });
  assert.equal(poor.money[0], 150); // the missing 20 and this year's 30
});

test('one loan at a time, none near the end, and the rest comes out of money when the game ends', () => {
  const state = newGame('solo');
  assert.ok(loanProblem(takeLoan(state, 100).state));
  assert.ok(loanProblem({ ...state, finishing: true }));
  const borrowed = takeLoan(state, 100).state;
  let last = { ...borrowed, money: [500], finishing: true };
  last = endTurn(last);
  while (!last.over) last = endTurn(last);
  assert.equal(last.money[0], 500 - 120);
  assert.equal(budgetOf(last, 0).loan, null);
});

test('no setting wins on every count', () => {
  const state = town({ extras: { moving: true } });
  const all = Object.keys(TAX).flatMap((tax) => Object.keys(FUNDING).map((funding) => {
    const next = set(state, { tax, funding });
    return [stats(next, 0).income, moodOf(next, at(ROAD - 1, 0))];
  }));
  assert.ok(!all.some(([money, mood]) => all.every(([m, h]) => money >= m && mood >= h)));
});

test('both players pay a loan at the end of their own turn', () => {
  let state = takeLoan(newGame('duo'), 100).state;
  state = endTurn(state);
  assert.equal(budgetOf(state, 0).loan.owed, 90);
  state = takeLoan(state, 100).state;
  assert.equal(budgetOf(state, 1).loan.owed, 120);
  state = endTurn(state);
  assert.equal(budgetOf(state, 1).loan.owed, 90);
  assert.equal(budgetOf(state, 0).loan.owed, 90);
});

test('the budget is kept in a save, and a broken one opens as normal', () => {
  const state = takeLoan(set(town(), { tax: 'high', funding: 'full' }), 200).state;
  const game = { state, monthMs: 0, scores: [], seen: [], eventYear: START_YEAR, yearBook: {}, name: '' };
  assert.deepEqual(unpack(pack(game)).state.budget, state.budget);
  const broken = unpack(pack({ ...game, state: { ...state, budget: [{ tax: 'huge', loan: { owed: -1 } }] } }));
  assert.deepEqual(broken.state.budget, [{ tax: 'normal', funding: 'normal', loan: null }]);
});

test('a save from 1.31.2 opens with normal money choices and plays a year', () => {
  const { state } = unpack(readFileSync(new URL('./fixtures/save-1.31.2.json', import.meta.url), 'utf8'));
  assert.deepEqual(budgetOf(state, 0), { tax: 'normal', funding: 'normal', loan: null });
  assert.ok(passYear(state).year > state.year);
});
