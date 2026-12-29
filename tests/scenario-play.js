// Plays a scenario by a written plan, as a player would: each step as soon as it is allowed, in order.
import { COLS, act, advanceMonth, newGame, result } from '../src/game.js';

export function play(id, plan, salt = 0) {
  let state = newGame('solo', 1, { scenario: id, salt });
  const todo = [...plan];
  const stuck = [];
  while (!state.over) {
    let next;
    while (todo.length && (next = act(state, todo[0][0], todo[0][2] * COLS + todo[0][1])).ok) {
      state = next.state;
      todo.shift();
    }
    if (todo.length) stuck.push(`${state.year} ${todo[0].join(' ')}: ${next.reason}`);
    state = advanceMonth(state);
  }
  return { state, left: todo, stuck, stars: result(state).stars };
}
