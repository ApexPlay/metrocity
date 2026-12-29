// Town money: each city's tax, what it pays for its services, and its loan.
// Pure numbers and moves. game.js and mood.js read them; a game that never touches them plays as before.
import { START_YEAR, yearsOf, hasExtra } from './game.js';

// mood: added to every home's mood. fewer: people each home loses when Moving homes is off,
// or high tax would be free money.
export const TAX = {
  low: { name: 'Low', perPerson: 1.5, mood: 10, fewer: 0 },
  normal: { name: 'Normal', perPerson: 2, mood: 0, fewer: 0 },
  high: { name: 'High', perPerson: 2.5, mood: -15, fewer: 1 },
};

// yearly: dollars a year for each service building (below 0 is a cost).
// range: how far services reach, before upgrades; null is each building's own reach.
export const FUNDING = {
  small: { name: 'Small', yearly: 2, range: 1, mood: 0.5 },
  normal: { name: 'Normal', yearly: 0, range: null, mood: 1 },
  full: { name: 'Full', yearly: -3, range: 3, mood: 1 },
};

// The buildings that funding pays for.
export const PUBLIC = ['fire', 'police', 'post', 'watertower', 'school', 'library', 'clinic'];

export const LOANS = [
  { amount: 100, payment: 30, payments: 4 },
  { amount: 200, payment: 60, payments: 4 },
];
export const NO_LOAN_YEARS = 5;

export function budgetOf(state, player) {
  return state.budget?.[player] ?? { tax: 'normal', funding: 'normal', loan: null };
}

export const taxOf = (state, player) => TAX[budgetOf(state, player).tax];
export const fundingOf = (state, player) => FUNDING[budgetOf(state, player).funding];

// What this city's tax does to the mood of its homes. Without Moving homes a low tax brings no bonus.
export function taxMood(state, player) {
  const { mood } = taxOf(state, player);
  return mood > 0 && !hasExtra(state, 'moving') ? 0 : mood;
}

function withBudget(state, player, change) {
  const budget = state.money.map((_, i) => budgetOf(state, i));
  budget[player] = { ...budget[player], ...change };
  return { ...state, budget };
}

// Changes the tax or the service funding of the city whose turn it is.
export function setBudget(state, { tax, funding }) {
  if (state.over) return { ok: false, reason: 'The game is over.' };
  if (tax !== undefined && !Object.hasOwn(TAX, tax)) return { ok: false, reason: 'Pick low, normal or high tax.' };
  if (funding !== undefined && !Object.hasOwn(FUNDING, funding)) return { ok: false, reason: 'Pick small, normal or full funding.' };
  return { ok: true, state: withBudget(state, state.current, { ...(tax && { tax }), ...(funding && { funding }) }) };
}

// Why the city whose turn it is cannot borrow now, or null if it can.
export function loanProblem(state) {
  if (state.over) return 'The game is over.';
  if (budgetOf(state, state.current).loan) return 'One loan at a time. Pay this one back first.';
  const yearsLeft = START_YEAR + yearsOf(state) - state.year;
  if (state.finishing || (!state.endless && yearsLeft <= NO_LOAN_YEARS)) return `No new loans in the last ${NO_LOAN_YEARS} years.`;
  return null;
}

export function takeLoan(state, amount) {
  const loan = LOANS.find((offer) => offer.amount === amount);
  if (!loan) return { ok: false, reason: 'Pick a loan first.' };
  const problem = loanProblem(state);
  if (problem) return { ok: false, reason: problem };
  const money = state.money.slice();
  money[state.current] += loan.amount;
  const owing = { owed: loan.payment * loan.payments, payment: loan.payment, left: loan.payments };
  return { ok: true, state: withBudget({ ...state, money }, state.current, { loan: owing }) };
}

// What the next payment asks for: one payment, plus anything that was missing before.
export const paymentDue = ({ owed, payment, left }) => Math.max(0, owed - payment * Math.max(0, left - 1));

// One payment on a city's loan. It never takes money below 0: what is missing waits for the next one.
export function payLoan(state, player) {
  const { loan } = budgetOf(state, player);
  if (!loan) return state;
  const paid = Math.min(paymentDue(loan), Math.max(0, state.money[player]));
  const money = state.money.slice();
  money[player] -= paid;
  const owed = loan.owed - paid;
  return withBudget({ ...state, money }, player, { loan: owed > 0 ? { ...loan, owed, left: Math.max(1, loan.left - 1) } : null });
}

// When the game ends, what is still owed comes out of money, never out of score.
export function settleLoans(state) {
  return state.money.reduce((next, _, player) => {
    const { loan } = budgetOf(next, player);
    if (!loan) return next;
    const money = next.money.slice();
    money[player] = Math.max(0, money[player] - loan.owed);
    return withBudget({ ...next, money }, player, { loan: null });
  }, state);
}

// The budgets of a saved game, with anything broken back at its normal setting.
export function checkedBudget(budget, players) {
  const whole = (n) => Number.isInteger(n) && n > 0;
  return Array.from({ length: players }, (_, i) => {
    const { tax, funding, loan } = budget?.[i] ?? {};
    return {
      tax: Object.hasOwn(TAX, tax) ? tax : 'normal',
      funding: Object.hasOwn(FUNDING, funding) ? funding : 'normal',
      loan: loan && whole(loan.owed) && whole(loan.payment) && whole(loan.left) ? loan : null,
    };
  });
}
