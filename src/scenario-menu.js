// The list of scenario towns on the start screen, and the list of a town's goals. Builds text only, no DOM.
import { COLS, newGame } from './game.js';
import { isWater } from './maps.js';
import { SCENARIOS, goalsOf, progressOf } from './scenarios.js';

// The part of the map a card's little picture shows.
const VIEW = { col: 18, row: 15, cols: 28, rows: 25 };
const COLOURS = { road: '#6f6b62', house: '#2f5d93', factory: '#4a3f39', shop: '#c9661f', station: '#8b2f6a', mountain: '#8d8274', water: '#5aa6d6' };

function miniMap(id) {
  const state = newGame('solo', 1, { scenario: id });
  let squares = '';
  for (let row = VIEW.row; row < VIEW.row + VIEW.rows; row++) {
    for (let col = VIEW.col; col < VIEW.col + VIEW.cols; col++) {
      const index = row * COLS + col;
      const colour = COLOURS[state.tiles[index]?.type] ?? (isWater(index, state.map) ? COLOURS.water : state.mountains[index] ? COLOURS.mountain : null);
      if (colour) squares += `<rect x="${col}" y="${row}" width="1.05" height="1.05" fill="${colour}"/>`;
    }
  }
  return `<svg class="scenario-map" viewBox="${VIEW.col} ${VIEW.row} ${VIEW.cols} ${VIEW.rows}" aria-hidden="true" focusable="false">${squares}</svg>`;
}

export const starRow = (stars) => `<span class="scenario-stars" role="img" aria-label="${stars} of 3 stars">${
  [0, 1, 2].map((i) => `<span class="${i < stars ? 'won' : ''}">${i < stars ? '★' : '☆'}</span>`).join('')}</span>`;

// best: { scenario id: stars earned there }.
export const scenarioCards = (best) => Object.entries(SCENARIOS).map(([id, { name, story, money, years }]) => `
  <button type="button" class="scenario-card" data-scenario="${id}">
    ${miniMap(id)}
    <span class="scenario-words">
      <strong>${name}</strong>
      ${starRow(best[id] ?? 0)}
      <span>${story}</span>
      <small>$${money} to start · ${years} years</small>
    </span>
  </button>`).join('');

export const goalList = (state) => `<ul class="goal-list">${goalsOf(state).map((goal) => `
  <li class="${goal.done ? 'done' : ''}"><span aria-hidden="true">${goal.done ? '✓' : '○'}</span> ${goal.text} <small>${goal.done ? 'Done' : progressOf(goal)}</small></li>`).join('')}</ul>`;
