// Ways to get about besides the roads, as pure functions: highways, track, bus lines and train lines.
// traffic.js, mood.js and game.js import this file, so nothing here may use game.js until a function is called.
import { COLS, ROWS } from './maps.js';
import { isRoad, neighbors, working } from './game.js';

export const STOP_GAP = 3; // Bus stops stand at least this many steps apart.
export const BUS_REACH = 2; // Homes and jobs this many steps from a stop use its line.
export const BUS_SHARE = 0.5; // Part of their trips that leaves the roads.
export const BUSES_MAX = 6;
export const RAIL_REACH = 3; // Homes and jobs this many steps from a station use the train.
export const RAIL_SHARE = 1; // All of their trips leave the roads.
export const HIGHWAY_HOLDS = 4; // A highway carries this many times what a road does.

export const hasTrack = (tile) => tile?.type === 'rail' || Boolean(tile?.rail);

// A highway end has at most one other highway tile beside it. Only there does it join roads.
const isEnd = (tiles, index) => neighbors(index).filter((n) => tiles[n]?.type === 'highway').length <= 1;

// Whether cars can drive from tile a to tile b beside it.
export function joined(tiles, a, b) {
  const [from, to] = [tiles[a], tiles[b]];
  if (!isRoad(from) || !isRoad(to)) return false;
  return from.type === to.type || isEnd(tiles, from.type === 'highway' ? a : b);
}

// Whether the road through this tile goes up and down (true), left and right (false), or neither yet (null).
export function roadRunsDown(tiles, index) {
  const col = index % COLS;
  if (isRoad(tiles[index - COLS]) || isRoad(tiles[index + COLS])) return true;
  return (col > 0 && isRoad(tiles[index - 1])) || (col < COLS - 1 && isRoad(tiles[index + 1])) ? false : null;
}

// Whether trains can go from tile a to tile b beside it. On a level crossing the track runs across the road.
export function railJoined(tiles, a, b) {
  if (!hasTrack(tiles[a]) || !hasTrack(tiles[b])) return false;
  const down = Math.abs(a - b) === COLS;
  return [a, b].every((index) => !tiles[index].rail || roadRunsDown(tiles, index) !== down);
}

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

// Every tile that can be reached from `start`, going where `goes` allows, in the order it is found.
function reached(start, goes) {
  const found = new Set([start]);
  for (const at of found) for (const next of neighbors(at)) if (goes(at, next)) found.add(next);
  return found;
}

// The lines along one kind of way: two or more stops beside the same joined up tiles.
function linesAlong(state, stops, isWay, goes) {
  const lines = [];
  if (stops.length < 2) return lines;
  const done = new Set();
  for (const stop of stops) {
    for (const start of neighbors(stop)) {
      if (!isWay(state.tiles[start]) || done.has(start)) continue;
      const way = reached(start, (a, b) => goes(state.tiles, a, b));
      for (const at of way) done.add(at);
      const served = stops.filter((s) => neighbors(s).some((n) => way.has(n)));
      if (served.length > 1) lines.push({ stops: served, way });
    }
  }
  return lines;
}

// Every bus and train line. Both cities share them, like the roads. A bus line is { kind, stops, roads, reach,
// share }; a train line has `track` in place of `roads`, so its riders need not pass any road of it.
export function linesOf(state) {
  const stops = [];
  const stations = [];
  state.tiles.forEach((tile, index) => {
    const type = tile && working(state, tile);
    if (type === 'busstop') stops.push(index);
    if (type === 'halt' || type === 'station') stations.push(index);
  });
  return [
    ...linesAlong(state, stops, (tile) => tile?.type === 'road', joined)
      .map(({ stops: served, way }) => ({ kind: 'bus', stops: served, roads: way, reach: BUS_REACH, share: BUS_SHARE })),
    ...linesAlong(state, stations, hasTrack, railJoined)
      .map(({ stops: served, way }) => ({ kind: 'rail', stops: served, track: way, reach: RAIL_REACH, share: RAIL_SHARE })),
  ];
}

// The tiles a line's train runs over: from its first station to the one farthest away by track.
export function trainPath(state, line) {
  const beside = (stop) => neighbors(stop).filter((n) => line.track.has(n));
  const start = beside(line.stops[0])[0];
  const from = new Map([[start, -1]]);
  for (const at of from.keys()) {
    for (const next of neighbors(at)) if (!from.has(next) && railJoined(state.tiles, at, next)) from.set(next, at);
  }
  const order = [...from.keys()];
  const ends = line.stops.slice(1).map((stop) => beside(stop).sort((a, b) => order.indexOf(a) - order.indexOf(b))[0]);
  const end = ends.sort((a, b) => order.indexOf(b) - order.indexOf(a))[0];
  const path = [];
  for (let at = end; at >= 0; at = from.get(at)) path.unshift(at);
  return path;
}

// There and back over these tiles, with a short wait at each end: { points, times, seconds }, as traffic.js uses.
export function trainRoute(path, speed = 1.2, wait = 2) {
  const centre = (i) => ({ x: (i % COLS) + 0.5, y: Math.floor(i / COLS) + 0.5 });
  const spots = [centre(path[0])];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [centre(path[i - 1]), centre(path[i])];
    spots.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }
  spots.push(centre(path.at(-1)));
  const points = [];
  const times = [];
  let at = 0;
  for (const run of [spots, spots.slice().reverse()]) {
    let heading = 0;
    run.forEach((spot, i) => {
      const next = run[i + 1];
      if (next) heading = (Math.atan2(next.y - spot.y, next.x - spot.x) * 180) / Math.PI;
      if (i) at += Math.hypot(spot.x - run[i - 1].x, spot.y - run[i - 1].y) / speed;
      else {
        points.push({ ...spot, h: heading });
        times.push(at);
        at += wait;
      }
      points.push({ ...spot, h: heading });
      times.push(at);
    });
  }
  return { points, times, seconds: at };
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
  return lines.filter((line) => line.kind === 'bus').slice(0, BUSES_MAX).map((line) => {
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
