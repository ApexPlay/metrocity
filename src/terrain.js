// Changing the land: planting trees, digging ponds, filling in shallow water and raising hills. Pure functions only.
// Layouts in maps.js never change: what a city changes is kept in state.terrain, one { water } per changed tile.
// A raised hill is a small mountain with `hill: true`, so it blocks building and the Bulldozer levels it.

import { COLS, RIVER_COL, ROWS, isWater, layoutOf } from './maps.js';

export const LAND_TOOLS = {
  trees: { name: 'Plant Trees', cost: 5, limit: 10, help: 'Plants young trees for $5. They are grown in 6 months. Factories next to them make them wither. Up to 10 a year.' },
  pond: { name: 'Dig a Pond', cost: 30, limit: 3, help: 'Digs a pond for $30 on empty dry land. It counts as water, so water wheels work beside it. Up to 3 a year.' },
  fill: { name: 'Fill Water', cost: 40, help: 'Fills one shallow edge of the water for $40, a tile with land on 2 or more sides. Boats always keep their river.' },
  hill: { name: 'Raise a Hill', cost: 30, help: 'Raises a small hill for $30. It stops factory smoke from spreading past it. The Bulldozer levels it for $40.' },
};
export const TREE_MONTHS = 6;

export const isWaterIn = (state, index) => state.terrain?.[index]?.water ?? isWater(index, state.map);

const sides = (index) => {
  const row = Math.floor(index / COLS);
  const col = index % COLS;
  return [[row - 1, col], [row, col + 1], [row + 1, col], [row, col - 1]]
    .filter(([r, c]) => r >= 0 && r < ROWS && c >= 0 && c < COLS)
    .map(([r, c]) => r * COLS + c);
};

// Empty dry ground with nothing to lose: no building, mountain or resource patch.
export function canDig(state, index) {
  if (state.tiles[index]) return 'There is something here already. Pick an empty spot.';
  if (state.mountains[index]) return 'A mountain or hill is here. The Bulldozer can level it first.';
  if (isWaterIn(state, index)) return 'This is water. Pick a spot on dry land.';
  if (state.land[index]) return 'Keep this patch for a farm or mine. Pick plain grass.';
  return null;
}

// `riverside` says whether a building type has to stand next to water.
export function canFill(state, index, riverside = () => false) {
  if (!isWaterIn(state, index)) return 'Only water can be filled in. Pick a tile at the water’s edge.';
  if (state.tiles[index]) return 'There is a bridge here. The Bulldozer can clear it first.';
  if (sides(index).filter((n) => !isWaterIn(state, n)).length < 2) return 'This water is too deep. Pick an edge with land on 2 or more sides.';
  if (sides(index).some((n) => state.tiles[n] && riverside(state.tiles[n].type))) return 'A building next to this needs the water. Pick another edge.';
  if (layoutOf(state.map).boats !== false && index % COLS === RIVER_COL && isWater(index, state.map)) return 'Boats sail here, so this water stays. Try a pond you dug.';
  return null;
}

// How many of a limited tool the current player has used this year.
export function usedThisYear(state, tool) {
  const use = state.landUse;
  return use && use.year === state.year ? use[tool]?.[state.current] ?? 0 : 0;
}

export function landProblem(state, tool, index, riverside) {
  const { limit } = LAND_TOOLS[tool];
  if (limit && usedThisYear(state, tool) >= limit) {
    return tool === 'trees' ? `You planted ${limit} trees this year. More can be planted next year.`
      : `You dug ${limit} ponds this year. More can be dug next year.`;
  }
  if (tool === 'fill') return canFill(state, index, riverside);
  const problem = canDig(state, index);
  if (problem) return problem;
  const plant = state.plants[index];
  if (tool === 'trees' && plant && (plant.withers === undefined)) return 'Something already grows here. Pick an empty spot.';
  return null;
}

// The changed parts of the state. `now` counts the months played, and `nearFactory` is for new trees.
export function landChange(state, tool, index, now, nearFactory = false) {
  const plants = state.plants.slice();
  const change = { plants };
  plants[index] = null;
  if (tool === 'trees') {
    const ready = Math.floor(now) + TREE_MONTHS;
    plants[index] = { kind: index % 3 ? 'trees' : 'pines', ready, ...(nearFactory ? { withers: ready } : {}) };
  } else if (tool === 'hill') {
    change.mountains = state.mountains.slice();
    change.mountains[index] = { ore: null, hill: true };
  } else {
    const water = tool === 'pond';
    change.terrain = (state.terrain ?? Array(COLS * ROWS).fill(null)).slice();
    change.terrain[index] = water === isWater(index, state.map) ? null : { water };
  }
  if (LAND_TOOLS[tool].limit) {
    const old = state.landUse?.year === state.year ? state.landUse : { year: state.year };
    const counts = (old[tool] ?? [0, 0]).slice();
    counts[state.current] += 1;
    change.landUse = { ...old, [tool]: counts };
  }
  return change;
}

// Whether a raised hill stands between two tiles that are 2 apart, so smoke does not get past.
export function hillBetween(state, from, to) {
  const dr = Math.floor(to / COLS) - Math.floor(from / COLS);
  const dc = (to % COLS) - (from % COLS);
  if (Math.max(Math.abs(dr), Math.abs(dc)) < 2) return false;
  const halves = (d) => [Math.floor(d / 2), Math.ceil(d / 2)];
  return halves(dr).some((r) => halves(dc).some((c) => state.mountains[from + r * COLS + c]?.hill));
}
