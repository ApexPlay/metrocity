// Ways to get about besides the roads, as pure functions. Buses now; rail can add its own lines here.
// traffic.js, mood.js and game.js import this file, so nothing here may use game.js until a function is called.
import { COLS, ROWS } from './maps.js';
import { neighbors, working } from './game.js';

export const STOP_GAP = 3; // Bus stops stand at least this many steps apart.
export const BUS_REACH = 2; // Homes and jobs this many steps from a stop use its line.
export const BUS_SHARE = 0.5; // Part of their trips that leaves the roads.
export const BUSES_MAX = 6;

// Steps between two tiles, walking only up, down, left and right.
export const stepsBetween = (a, b) => Math.abs((a % COLS) - (b % COLS)) + Math.abs(Math.floor(a / COLS) - Math.floor(b / COLS));

function within(index, reach) {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  const found = [];
  for (let y = Math.max(0, row - reach); y <= Math.min(ROWS - 1, row + reach); y++) {
    const wide = reach - Math.abs(y - row);
    for (let x = Math.max(0, col - wide); x <= Math.min(COLS - 1, col + wide); x++) found.push(y * COLS + x);
  }
  return found;
}

export const stopTooClose = (state, index) => within(index, STOP_GAP - 1).some((i) => state.tiles[i]?.type === 'busstop');

// A finished bus stop close by, on a line or not.
export const nearStop = (state, index) => within(index, BUS_REACH).some((i) => working(state, state.tiles[i]) === 'busstop');

const isRoadAt = (state, index) => state.tiles[index]?.type === 'road';

// Every line: two or more finished stops beside the same joined up roads. Both cities share them, like the roads.
// A line is { kind, stops, roads, reach, share }.
export function linesOf(state) {
  const stops = [];
  state.tiles.forEach((tile, index) => { if (tile?.type === 'busstop' && working(state, tile)) stops.push(index); });
  if (stops.length < 2) return [];
  const lines = [];
  const done = new Set();
  for (const stop of stops) {
    for (const start of neighbors(stop)) {
      if (!isRoadAt(state, start) || done.has(start)) continue;
      const roads = new Set([start]);
      for (const at of roads) {
        done.add(at);
        for (const next of neighbors(at)) if (isRoadAt(state, next)) roads.add(next);
      }
      const served = stops.filter((s) => neighbors(s).some((n) => roads.has(n)));
      if (served.length > 1) lines.push({ kind: 'bus', stops: served, roads, reach: BUS_REACH, share: BUS_SHARE });
    }
  }
  return lines;
}

const covers = (line, index) => line.stops.some((stop) => stepsBetween(stop, index) <= line.reach);

// How many of these people leave the roads on their way from `home` to `to`. `road` is a road tile of their walk.
export function ridersOf(lines, home, to, people, road) {
  let share = 0;
  for (const line of lines) {
    if (line.share > share && (!line.roads || line.roads.has(road)) && covers(line, home) && covers(line, to)) share = line.share;
  }
  return Math.floor(people * share);
}

// The car loop each line's bus drives: the one that passes the most of its stops. `routes` are from findRoutes.
export function busRoutes(lines, routes) {
  const passed = routes.map((points) => {
    const tiles = new Set();
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      const parts = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.5) || 1;
      for (let p = 0; p <= parts; p++) {
        tiles.add(Math.floor(a.y + ((b.y - a.y) * p) / parts) * COLS + Math.floor(a.x + ((b.x - a.x) * p) / parts));
      }
    }
    return tiles;
  });
  return lines.slice(0, BUSES_MAX).map((line) => {
    const beside = line.stops.map((stop) => neighbors(stop).filter((n) => line.roads.has(n)));
    let best = -1;
    let most = 0;
    passed.forEach((tiles, route) => {
      const count = beside.filter((roads) => roads.some((n) => tiles.has(n))).length;
      if (count > most) [best, most] = [route, count];
    });
    return best;
  }).filter((route) => route >= 0);
}
