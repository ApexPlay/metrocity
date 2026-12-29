// What the Town money panel says, as markup. The rules are in budget.js; main.js shows the panel and takes the taps.
import { TAX, FUNDING, PUBLIC, LOANS, budgetOf, setBudget, loanProblem, takeLoan, paymentDue } from './budget.js';
import { stats, hasExtra, working } from './game.js';
import { picture } from './art.js';
import {
  TOWNS, CRATE_PAY, TRADE_MOST, SELL_PAY, BUY_PRICE, ENERGY, ENERGY_STEPS,
  isMet, anyMet, offersOf, cratesOf, dealOf, energyOf, soldUnits, tradePay, monthOf,
} from './trade.js';

export const signed = (amount) => `${amount < 0 ? '−' : '+'}$${Math.abs(amount)}`;

const TAX_WORDS = {
  low: (moving) => `$1.50 a person. ${moving ? 'Homes are happier.' : 'Homes feel the same.'}`,
  normal: () => '$2 a person.',
  high: (moving) => `$2.50 a person. ${moving ? 'Homes are less happy, and some may move away.' : 'Each home holds 1 person less.'}`,
};
const FUNDING_WORDS = {
  small: 'Saves $2 a year for each service. Reaches only 1 tile and cheers people half as much.',
  normal: 'No extra cost. Services work as usual.',
  full: 'Costs $3 a year for each service. Reaches 3 tiles.',
};

function choices(state, kind, table, words, title) {
  const player = state.current;
  const chosen = budgetOf(state, player)[kind];
  const buttons = Object.entries(table).map(([id, option]) => {
    const { income, people } = stats(setBudget(state, { [kind]: id }).state, player);
    return `<button type="button" class="budget-choice" data-${kind}="${id}" aria-pressed="${id === chosen}">
      <b>${option.name}</b><span>${signed(income)} a year</span><small>${people} people</small></button>`;
  }).join('');
  return `<fieldset><legend>${title}</legend><div class="budget-choices">${buttons}</div><p>${words}</p></fieldset>`;
}

function loanPart(state) {
  const { loan } = budgetOf(state, state.current);
  if (loan) {
    return `<p>Still to pay back: <b>$${loan.owed}</b>.</p>
      <p>$${paymentDue(loan)} is paid when this year ends. If you are short, the rest waits for next year.</p>`;
  }
  const problem = loanProblem(state);
  if (problem) return `<p>${problem}</p>`;
  const offers = LOANS.map(({ amount, payment, payments }) => `<button type="button" class="budget-choice" data-loan="${amount}" ${takeLoan(state, amount).ok ? '' : 'disabled'}>
    <b>Borrow $${amount}</b><small>Pay back $${payment} a year for ${payments} years: $${payment * payments} in all.</small></button>`).join('');
  return `<div class="budget-loans">${offers}</div>`;
}

const TOWN_PICTURES = { fernbrook: 'farm', copperhill: 'factory', lakemere: 'cinema' };

function townCard(state, id) {
  const player = state.current;
  const town = TOWNS[id];
  const deal = dealOf(state, player, id);
  const met = isMet(state, id);
  const crates = deal?.crates ?? offersOf(state)[id];
  const have = cratesOf(state, player, id);
  const left = deal ? Math.ceil((deal.until - monthOf(state)) / 12) : 0;
  const status = !met
    ? `Not met yet. Build a road to its signpost on ${town.where}.`
    : deal ? `✓ Deal: ${Math.min(have, crates)} of ${crates} crates sent. ${left} ${left === 1 ? 'year' : 'years'} left.`
      : `${town.from} You make ${have}.`;
  return `<div class="town-card"><span class="town-picture" aria-hidden="true">${picture(TOWN_PICTURES[id])}</span>
    <div><b>${town.name}</b> wants ${town.wants}<small>${status}</small></div>
    <button type="button" class="budget-choice" data-deal="${id}" ${met && !deal ? '' : 'disabled'}>
      <b>Deal</b><small>${crates} crates, $${crates * CRATE_PAY} a year</small></button></div>`;
}

function energyPart(state, kind) {
  const player = state.current;
  const chosen = energyOf(state, player, kind);
  const word = (units) => (units ? `${units < 0 ? 'Buy' : 'Sell'} ${Math.abs(units)}` : 'None');
  const buttons = ENERGY_STEPS.map((units) => `<button type="button" class="budget-choice" data-${kind}="${units}" aria-pressed="${units === chosen}" ${
    units && !anyMet(state) ? 'disabled' : ''}><b>${word(units)}</b></button>`).join('');
  const sold = chosen > 0 ? ` You have ${soldUnits(state, player, kind)} spare to sell.` : '';
  return `<p>Spare ${kind}: sell for $${SELL_PAY} a unit, buy for $${BUY_PRICE}.${sold}</p><div class="town-energy" role="group" aria-label="Trade ${kind}">${buttons}</div>`;
}

function neighborsPart(state) {
  return `<fieldset><legend>Neighbors</legend>
    <p>Trade now: <b>${signed(tradePay(state, state.current))} a year</b>, at most $${TRADE_MOST}.</p>
    ${Object.keys(TOWNS).map((id) => townCard(state, id)).join('')}
    ${ENERGY.filter((kind) => hasExtra(state, kind)).map((kind) => energyPart(state, kind)).join('')}</fieldset>`;
}

// start: what a year brought in when the panel was opened.
export function budgetHtml(state, start, cityLabel) {
  const player = state.current;
  const { tax, funding } = budgetOf(state, player);
  const moving = hasExtra(state, 'moving');
  const { income } = stats(state, player);
  const services = state.tiles.filter((tile) => tile && tile.owner === player && PUBLIC.includes(working(state, tile))).length;
  const count = `You have ${services} ${services === 1 ? 'service' : 'services'}.`;
  return `<div class="budget-head"><h2 id="budget-title">Town money<span></span></h2>
      <button type="button" class="budget-close" aria-label="Close Town money">×</button></div>
    <p class="budget-change" role="status">Each year: ${signed(start)} before, <b>${signed(income)} now</b>.</p>
    ${choices(state, 'tax', TAX, TAX_WORDS[tax](moving), 'Tax')}
    ${choices(state, 'funding', FUNDING, `${FUNDING_WORDS[funding]} ${count}`, 'Services')}
    <fieldset><legend>Loan</legend>${loanPart(state)}</fieldset>
    ${neighborsPart(state)}
    <p class="budget-wait">The clock waits while this is open. Undo takes a change back.</p>`;
}

// The line of the Mayor's Report about money choices; empty when everything is as usual.
export function budgetReport(state, player, paid) {
  const { tax, funding, loan } = budgetOf(state, player);
  const parts = [];
  if (tax !== 'normal') parts.push(`${TAX[tax].name} tax`);
  if (funding !== 'normal') parts.push(`${FUNDING[funding].name.toLowerCase()} service funding`);
  if (paid > 0) parts.push(`$${paid} paid on your loan${loan ? `, $${loan.owed} to go` : ': all paid back!'}`);
  else if (loan) parts.push(`$${loan.owed} still to pay back`);
  return parts.join(' · ');
}
