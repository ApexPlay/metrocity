// Where the cars drive. Each car goes round and round a closed route over the roads: it keeps to the right,
// follows corners and turns around at a dead end, so it never has to vanish. Only for show: no rules in here.
// Points are in tile units (x along the columns, y along the rows). Headings are in degrees: 0 right, 90 down.

const LANE = 0.11; // How far right of the middle of the road a car drives.
const BEND = 0.25; // How far before the corner of its lane a car starts to turn.
const SLOWEST = 0.5; // Tiles a second on the shortest roads.
const PER_TILE = 0.12; // Each tile of a straight road adds this much speed, up to the view's top speed.
const TURN_SPEED = 0.9;
const U_TURN_SPEED = 0.55;
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // Up, right, down, left.
const HEADING = [-90, 0, 90, 180];

export const roadSpeed = (length, top) => Math.min(top, Math.max(SLOWEST, length * PER_TILE));

const wrap = (degrees) => ((((degrees + 180) % 360) + 360) % 360) - 180;

// Which way to leave a tile, arriving in direction `d`. Never back the way it came, except at a dead end.
// The choices pair each way in with a different way out, which is what makes every route close into a loop.
function wayOut(open, d) {
  const [ahead, right, left] = [d, (d + 1) % 4, (d + 3) % 4].map((way) => open[way]);
  if (ahead && right && left) return d;
  if (right) return (d + 1) % 4;
  if (ahead) return d;
  if (left) return (d + 3) % 4;
  return (d + 2) % 4;
}

// The points a car passes on one tile, coming in driving direction `d` and leaving in direction `out`.
// `run` is the length of the straight road the car came along; `bend` marks the parts of a turn.
function tilePoints(col, row, d, out, run) {
  const [ax, ay] = STEPS[d];
  const [bx, by] = STEPS[out];
  const [cx, cy] = [col + 0.5, row + 0.5];
  if (d === out) return [{ x: cx - ay * LANE, y: cy + ax * LANE, h: HEADING[d], run }];
  if (out === (d + 2) % 4) {
    // Half a circle to the other lane.
    return [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const turned = (i * Math.PI) / 6;
      const side = Math.cos(turned) * LANE;
      const along = 0.2 + Math.sin(turned) * LANE;
      return { x: cx - ay * side + ax * along, y: cy + ax * side + ay * along, h: HEADING[d] - i * 30, run, bend: i ? 'u' : '' };
    });
  }
  // A rounded corner between the two lanes.
  const [px, py] = [cx - (ay + by) * LANE, cy + (ax + bx) * LANE];
  const [sx, sy, ex, ey] = [px - ax * BEND, py - ay * BEND, px + bx * BEND, py + by * BEND];
  return [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const [u, v] = [1 - t, t];
    const dx = u * ax + v * bx;
    const dy = u * ay + v * by;
    return {
      x: u * u * sx + 2 * u * v * px + v * v * ex,
      y: u * u * sy + 2 * u * v * py + v * v * ey,
      h: (Math.atan2(dy, dx) * 180) / Math.PI,
      run,
      bend: t ? 'turn' : '',
    };
  });
}

// Every route on a cols by rows map. `isRoad(col, row)` says where the roads are. Roads of one or two tiles
// get no car. Each route ends on the point it starts on.
export function findRoutes(isRoad, cols, rows) {
  const road = (col, row) => col >= 0 && row >= 0 && col < cols && row < rows && isRoad(col, row);
  const open = (col, row) => STEPS.map(([x, y]) => road(col + x, row + y));
  const runLength = (col, row, d) => {
    const [x, y] = STEPS[d];
    let length = 1;
    for (const way of [1, -1]) for (let i = 1; road(col + x * i * way, row + y * i * way); i++) length++;
    return length;
  };
  const seen = new Set();
  const routes = [];
  for (let startRow = 0; startRow < rows; startRow++) {
    for (let startCol = 0; startCol < cols; startCol++) {
      if (!road(startCol, startRow)) continue;
      for (let startDir = 0; startDir < 4; startDir++) {
        if (!open(startCol, startRow)[startDir] || seen.has((startRow * cols + startCol) * 4 + startDir)) continue;
        let [col, row, d] = [startCol, startRow, startDir];
        const points = [];
        const tiles = new Set();
        do {
          seen.add((row * cols + col) * 4 + d);
          tiles.add(row * cols + col);
          const run = runLength(col, row, d);
          col += STEPS[d][0];
          row += STEPS[d][1];
          const out = wayOut(open(col, row), d);
          points.push(...tilePoints(col, row, d, out, run));
          d = out;
        } while (col !== startCol || row !== startRow || d !== startDir);
        tiles.add(startRow * cols + startCol);
        if (tiles.size < 3) continue;
        // Close the loop, turn the headings the short way from point to point, and drop points in the middle of a straight.
        points.push({ ...points[0], run: runLength(startCol, startRow, startDir), bend: '' });
        for (let i = 1; i < points.length; i++) points[i].h = points[i - 1].h + wrap(points[i].h - points[i - 1].h);
        routes.push(points.filter((p, i) => {
          const next = points[i + 1];
          return !i || !next || p.bend || next.bend || next.run !== p.run || next.h !== p.h || points[i - 1].h !== p.h;
        }));
      }
    }
  }
  return routes;
}

// When a car gets to each point, in seconds, going at most `top` tiles a second.
export function timeRoute(points, top) {
  let at = 0;
  let length = 0;
  const dists = [];
  const times = points.map((p, i) => {
    if (i) {
      const far = Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
      const speed = roadSpeed(p.run, top);
      length += far;
      at += far / (p.bend ? Math.min(speed, p.bend === 'u' ? U_TURN_SPEED : TURN_SPEED) : speed);
    }
    dists.push(length);
    return at;
  });
  return { points, times, dists, seconds: at, length };
}

// The stretch of `stops` (times or distances, going up) that `value` falls in, and how far through it.
function stretch(stops, value) {
  const end = stops[stops.length - 1];
  const at = ((value % end) + end) % end;
  let lo = 0;
  let hi = stops.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (stops[mid] <= at) lo = mid;
    else hi = mid;
  }
  return [lo, hi, (at - stops[lo]) / (stops[hi] - stops[lo] || 1)];
}
const between = (list, [lo, hi, part]) => list[lo] + (list[hi] - list[lo]) * part;

// Where a car is this many seconds into its route.
export function poseAt({ points, times }, time) {
  const [lo, hi, part] = stretch(times, time);
  const mix = (key) => points[lo][key] + (points[hi][key] - points[lo][key]) * part;
  return { x: mix('x'), y: mix('y'), h: mix('h') };
}

// Crossroads and T-junctions: road tiles with three or more ways out. Only one car at a time gets to be in each.
export function findJunctions(isRoad, cols, rows) {
  const road = (col, row) => col >= 0 && row >= 0 && col < cols && row < rows && isRoad(col, row);
  const junctions = new Set();
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (road(col, row) && STEPS.filter(([x, y]) => road(col + x, row + y)).length > 2) junctions.add(`${col},${row}`);
    }
  }
  return junctions;
}

const LOOK = 0.2; // Tiles of road a car claims in front of its bumper.
const GAP = 0.12; // Tiles kept between a car and the one in front.
export const PATIENCE = 8; // Seconds a car waits at most, so that cars can never be stuck for good.

// Says which cars may drive on and which wait, setting `go` on each. A car is { id, route, time, half } (`half` its
// length from the middle, in tiles) and keeps `waited` and `holds` from the last call. `ahead` is how many seconds
// of driving to check, `passed` how many went by since the last call.
export function giveWay(routes, cars, junctions, ahead, passed) {
  const dist = (car, time) => between(routes[car.route].dists, stretch(routes[car.route].times, time));
  // The junctions under a car, and just in front of it.
  const covered = (car, time) => {
    const { points, dists } = routes[car.route];
    const at = dist(car, time);
    const tiles = new Set();
    for (let d = at - car.half; ; d += 0.1) {
      const spot = stretch(dists, Math.min(d, at + car.half + LOOK));
      const [lo, hi, part] = spot;
      const tile = `${Math.floor(points[lo].x + (points[hi].x - points[lo].x) * part)},${Math.floor(points[lo].y + (points[hi].y - points[lo].y) * part)}`;
      if (junctions.has(tile)) tiles.add(tile);
      if (d >= at + car.half + LOOK) return tiles;
    }
  };
  const holders = new Map();
  const claim = (car, tile) => {
    car.holds.add(tile);
    if (!holders.has(tile)) holders.set(tile, new Set());
    holders.get(tile).add(car);
  };
  const moves = cars.map((car) => {
    const next = covered(car, car.time + ahead);
    const now = covered(car, car.time);
    const before = car.holds ?? new Set();
    car.holds = new Set();
    for (const tile of now) claim(car, tile);
    for (const tile of before) if (next.has(tile)) claim(car, tile);
    return { car, next, at: dist(car, car.time) };
  });
  // Whoever has waited longest goes first.
  moves.sort((a, b) => (b.car.waited ?? 0) - (a.car.waited ?? 0) || a.car.id - b.car.id);
  for (const { car, next, at } of moves) {
    const { length } = routes[car.route];
    const taken = [...next].some((tile) => !car.holds.has(tile) && holders.get(tile)?.size);
    // Two cars share a lane only when they are on the same route.
    const queued = moves.some((other) => {
      if (other.car === car || other.car.route !== car.route) return false;
      const gap = (((other.at - at) % length) + length) % length;
      return gap < car.half + other.car.half + GAP && (gap > 1e-6 || other.car.id < car.id);
    });
    const blocked = taken || queued;
    car.go = !blocked || car.waited >= PATIENCE;
    car.waited = !blocked ? 0 : (car.waited ?? 0) + (car.go ? 0 : passed);
    if (car.go) for (const tile of next) claim(car, tile);
  }
}

// The route and time that are where `pose` is, facing the same way, or null when that road is gone.
function locate(routes, pose) {
  let best = null;
  let near = 0.15;
  routes.forEach((route, index) => {
    const { points, times } = route;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const [dx, dy] = [points[i].x - a.x, points[i].y - a.y];
      const part = Math.min(1, Math.max(0, ((pose.x - a.x) * dx + (pose.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      const far = Math.hypot(pose.x - a.x - dx * part, pose.y - a.y - dy * part);
      if (far < near && Math.abs(wrap(pose.h - a.h - (points[i].h - a.h) * part)) < 50) {
        near = far;
        best = { route: index, time: times[i - 1] + (times[i] - times[i - 1]) * part };
      }
    }
  });
  return best;
}

// Which cars go where: one for about every `spacing` tiles of route. Cars that were already driving stay where they
// are when their road is still there, and new ones go in the widest gaps. `old` is a list of { x, y, h, car }.
export function placeOnRoutes(routes, old, spacing, most = 90) {
  const kept = routes.map(() => []);
  for (const { car, ...pose } of old) {
    const spot = locate(routes, pose);
    if (spot) kept[spot.route].push({ ...spot, car });
  }
  const placed = [];
  routes.forEach((route, index) => {
    const want = Math.max(1, Math.round(route.length / spacing));
    const here = kept[index].slice(0, Math.ceil(want * 1.5));
    while (here.length < want && placed.length + here.length < most) {
      let time = (index * 0.37 * route.seconds) % route.seconds;
      if (here.length) {
        const times = here.map((c) => c.time).sort((a, b) => a - b);
        let widest = 0;
        times.forEach((t, i) => {
          const gap = i + 1 < times.length ? times[i + 1] - t : times[0] + route.seconds - t;
          if (gap > widest) {
            widest = gap;
            time = (t + gap / 2) % route.seconds;
          }
        });
      }
      here.push({ route: index, time, car: null });
    }
    placed.push(...here);
  });
  return placed;
}
