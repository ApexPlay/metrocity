import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findJunctions, findRoutes, giveWay, PATIENCE, placeOnRoutes, poseAt, roadSpeed, timeRoute } from '../src/traffic.js';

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
