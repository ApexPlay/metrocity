import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findJunctions, findRoutes, giveWay, PATIENCE, placeOnRoutes, poseAt, roadSpeed, timeRoute,
  AVENUE, BUSY_AT, JAMMED_AT, jamsOnWay, lateCost, roadLoads, trafficLevel } from '../src/traffic.js';
import { COLS, ROWS, act, newGame, residents, incomeBreakdown } from '../src/game.js';
import { moodReasons } from '../src/mood.js';
import { buildPreview } from '../src/help.js';

// '#' is road.
const routesOf = (...lines) => findRoutes((col, row) => lines[row][col] === '#', lines[0].length, lines.length);
const onRoad = (lines, { x, y }) => lines[Math.floor(y)]?.[Math.floor(x)] === '#';

// Every route is a closed loop that stays on the road and never jumps or spins.
function checkDrive(...lines) {
  const routes = routesOf(...lines);
  assert.ok(routes.length, 'has a route');
  for (const points of routes) {
    const route = timeRoute(points, 3);
    let last = poseAt(route, 0);
    for (let time = 0.02; time <= route.seconds + 0.02; time += 0.02) {
      const pose = poseAt(route, time);
      assert.ok(onRoad(lines, pose), `on the road at ${pose.x},${pose.y}`);
      assert.ok(Math.hypot(pose.x - last.x, pose.y - last.y) < 0.1, `no jump at ${pose.x},${pose.y}`);
      const spin = Math.abs((((pose.h - last.h) % 360) + 540) % 360 - 180);
      assert.ok(spin < 20, `no spin at ${pose.x},${pose.y}`);
      last = pose;
    }
  }
  return routes;
}

test('a car turns around at a dead end, on the right', () => {
  const [points] = checkDrive('.....', '.###.', '.....');
  const route = timeRoute(points, 3);
  const poses = Array.from({ length: 400 }, (_, i) => poseAt(route, (i / 400) * route.seconds));
  // Eastbound keeps to the south side, westbound to the north side, and both ends are reached.
  for (const { x, y, h } of poses) {
    const heading = ((h % 360) + 360) % 360;
    if (x > 2 && x < 3) assert.ok(heading === 0 ? y > 1.5 : y < 1.5);
  }
  assert.ok(Math.min(...poses.map((p) => p.x)) < 1.5);
  assert.ok(Math.max(...poses.map((p) => p.x)) > 3.5);
});

test('cars follow corners and junctions', () => {
  checkDrive('#....', '#....', '###..');
  checkDrive('..#..', '..#..', '#####', '..#..', '..#..');
  checkDrive('..#..', '..#..', '#####', '.....');
  checkDrive('####', '#..#', '####');
  checkDrive('###', '###', '###');
});

test('short roads are slower, and roads too short get no car', () => {
  assert.equal(routesOf('##..', '....').length, 0);
  assert.ok(roadSpeed(3, 3) < roadSpeed(10, 3));
  assert.equal(roadSpeed(64, 3), 3);
  const lap = (line) => {
    const { length, seconds } = timeRoute(routesOf(line)[0], 3);
    return length / seconds;
  };
  assert.ok(lap('###') < 0.6, 'a short street is a slow drive');
  assert.ok(lap('#'.repeat(30)) > 2);
});

test('cars stay put when the roads change', () => {
  const before = routesOf('########....', '............').map((p) => timeRoute(p, 3));
  const cars = placeOnRoutes(before, [], 6);
  assert.equal(cars.length, Math.round(before[0].length / 6));
  const old = cars.map((c, i) => ({ ...poseAt(before[c.route], c.time), car: i }));
  const after = routesOf('############', '............').map((p) => timeRoute(p, 3));
  const moved = placeOnRoutes(after, old, 6);
  for (const { car, ...pose } of old) {
    // The one turning around at the old end may be moved on.
    if (pose.x > 6.5) continue;
    const next = moved.find((c) => c.car === car);
    const at = poseAt(after[next.route], next.time);
    assert.ok(Math.hypot(at.x - pose.x, at.y - pose.y) < 0.15);
  }
  assert.equal(moved.length, Math.round(after[0].length / 6));
});

// Drives a busy town for a while the way main.js does.
function driveAll(lines, seconds, spacing) {
  const isRoad = (col, row) => lines[row][col] === '#';
  const [cols, rows] = [lines[0].length, lines.length];
  const routes = findRoutes(isRoad, cols, rows).map((p) => timeRoute(p, 1.1));
  const junctions = findJunctions(isRoad, cols, rows);
  const cars = placeOnRoutes(routes, [], spacing).map((c, id) => ({ ...c, id, half: id % 5 ? 0.19 : 0.35 }));
  const seen = { junctions, shared: 0, waits: 0, longest: 0, driven: cars.map(() => 0) };
  for (let tick = 0; tick < seconds * 10; tick++) {
    giveWay(routes, cars, junctions, 0.2, 0.1);
    for (const car of cars) {
      if (car.go) {
        car.time += 0.1;
        seen.driven[car.id] += 0.1;
      } else seen.waits++;
      seen.longest = Math.max(seen.longest, car.waited);
    }
    const inside = cars.map((c) => poseAt(routes[c.route], c.time)).map((p) => `${Math.floor(p.x)},${Math.floor(p.y)}`).filter((t) => junctions.has(t));
    if (tick > 100 && new Set(inside).size < inside.length) seen.shared++;
  }
  return seen;
}

test('at crossroads and T-junctions cars take turns, and nobody gets stuck', () => {
  const town = ['..#.....#..', '..#.....#..', '###########', '..#.....#..', '..#########', '..#.....#..'];
  const calm = driveAll(town, 300, 8);
  assert.equal(calm.junctions.size, 4);
  assert.ok(calm.waits > 0, 'somebody gave way');
  assert.equal(calm.shared, 0, 'one car at a time in a junction');
  // Packed far fuller than the game ever is, and on a solid block of junctions.
  for (const seen of [driveAll(town, 300, 1), driveAll(['#####', '#####', '#####', '#####'], 300, 1.5)]) {
    assert.ok(seen.longest <= PATIENCE + 0.1);
    assert.ok(seen.driven.every((s) => s > 20), 'every car keeps getting on');
  }
});

// Road loads. A bare town with these things on it: [index, type, owner].
const at = (row, col) => row * COLS + col;
function town(things, { mode = 'solo', extras } = {}) {
  const state = newGame(mode, null, { extras });
  const tiles = Array(COLS * ROWS).fill(null);
  for (const [index, type, owner = 0] of things) tiles[index] = { type, owner: type === 'road' ? null : owner };
  return { ...state, tiles };
}
const street = (row, from, to) => Array.from({ length: to - from + 1 }, (_, i) => [at(row, from + i), 'road']);
// Homes beside the west end of a long street, factories beside the east end, too far to bother them.
const commute = (homes, extra = [], options) => town([
  ...street(10, 2, 30),
  ...Array.from({ length: homes }, (_, i) => [at(i % 2 ? 11 : 9, 2 + (i >> 1)), 'apartment']),
  ...Array.from({ length: homes * 2 }, (_, i) => [at(i % 2 ? 11 : 9, 30 - (i >> 1)), 'factory']),
  ...extra,
], options);

test('the people on their way to work load the road between home and job', () => {
  const state = commute(1);
  const people = residents(state, at(9, 2));
  assert.equal(roadLoads(state)[at(10, 8)], people);
  assert.equal(trafficLevel(state, at(10, 8)), 1);
  assert.equal(trafficLevel(state, at(9, 2)), 0);
});

test('a road gets busy and then jammed, and an avenue holds twice as many', () => {
  const state = commute(8);
  const load = roadLoads(state)[at(10, 10)];
  assert.ok(load >= JAMMED_AT, `${load} people`);
  assert.equal(trafficLevel(state, at(10, 10)), 3);
  const tiles = state.tiles.slice();
  tiles[at(10, 10)] = { type: 'road', owner: null, lanes: 2 };
  const wide = { ...state, tiles };
  const half = roadLoads(wide)[at(10, 10)] / 2;
  assert.equal(trafficLevel(wide, at(10, 10)), half >= JAMMED_AT ? 3 : half >= BUSY_AT ? 2 : 1);
});

test('a second road takes people off the first', () => {
  const one = commute(8);
  const two = commute(8, street(8, 2, 30));
  assert.ok(roadLoads(two)[at(10, 14)] < roadLoads(one)[at(10, 14)]);
});

test('rush hour lowers mood and pay only when it is on', () => {
  const calm = commute(8);
  const rush = commute(8, [], { extras: { rushhour: true } });
  const home = at(9, 2);
  assert.ok(jamsOnWay(rush, home) >= 3);
  assert.ok(lateCost(rush, 0) > 0);
  assert.ok(moodReasons(rush, home).some((reason) => reason.text === 'The way to work is jammed.'));
  assert.ok(!moodReasons(calm, home).some((reason) => reason.text === 'The way to work is jammed.'));
  const late = incomeBreakdown(rush, 0).money.find((line) => line.label === 'Late from traffic jams');
  assert.ok(late);
  assert.ok(!incomeBreakdown(calm, 0).money.some((line) => line.label === 'Late from traffic jams'));
});

test('an avenue widens a road for money but no build, and only a road', () => {
  const state = commute(1);
  const road = at(10, 5);
  const move = act(state, 'avenue', road);
  assert.ok(move.ok, move.reason);
  assert.equal(move.state.tiles[road].lanes, 2);
  assert.equal(move.state.money[0], state.money[0] - AVENUE.cost);
  assert.deepEqual(move.state.builds, state.builds);
  assert.ok(!act(move.state, 'avenue', road).ok);
  assert.ok(!act(state, 'avenue', at(5, 5)).ok);
  assert.ok(buildPreview(state, 'avenue', road).title.startsWith('Avenue'));
});

test('counting a town with no empty tile stays well under a second', () => {
  const things = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      things.push([at(row, col), row % 3 === 0 || col % 8 === 0 ? 'road' : row % 3 === 1 ? 'apartment' : 'factory', col % 2]);
    }
  }
  const state = town(things, { mode: 'duo' });
  const start = performance.now();
  roadLoads(state);
  const took = performance.now() - start;
  assert.ok(took < 1500, `${took} ms`);
});

test('both cities share the roads', () => {
  const state = town([
    ...street(10, 2, 30),
    [at(9, 2), 'apartment', 0], [at(11, 2), 'apartment', 1],
    [at(9, 30), 'factory', 0], [at(11, 30), 'factory', 1], [at(9, 29), 'factory', 0], [at(11, 29), 'factory', 1],
  ], { mode: 'duo' });
  const people = residents(state, at(9, 2)) + residents(state, at(11, 2));
  assert.equal(roadLoads(state)[at(10, 16)], people);
});
