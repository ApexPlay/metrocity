import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDINGS, COLS, ROWS, UPGRADES, WITHER_MONTHS,
  act, advanceMonth, buildsPerTurn, buyUpgrade, currentEvent, endTurn, homeSize, keepPlaying, milestones, newGame,
  priceOf, stats, stepsOf, upgradeProblem, wither,
  grinding, incomeBreakdown, jobsOf, reachOf, upgradeHouse,
} from '../src/game.js';
import { buildPreview } from '../src/help.js';
import { pack, unpack } from '../src/save.js';

const ROW = ROWS / 2;
const at = (row, col) => row * COLS + col;

function town(placed, state = newGame('duo')) {
  const tiles = state.tiles.slice();
  for (const [row, col, type, owner = 0] of placed) tiles[at(row, col)] = { type, owner };
  return { ...state, tiles, money: state.money.map(() => 9999) };
}
const must = (move) => { assert.ok(move.ok, move.reason); return move.state; };
const own = (state, ...ids) => ids.reduce((s, id) => must(buyUpgrade(s, id)), state);

test('each upgrade helps only the city that bought it', () => {
  const placed = [[ROW - 1, 0, 'house', 0], [ROW - 1, 30, 'house', 1], [ROW - 1, 10, 'apartment', 0], [ROW - 1, 50, 'apartment', 1]];
  const base = town(placed);
  const gardens = own(base, 'gardens');
  assert.equal(homeSize(gardens, at(ROW - 1, 0)), 5);
  assert.equal(homeSize(gardens, at(ROW - 1, 30)), 4);
  assert.equal(homeSize(gardens, at(ROW - 1, 10)), 8);
  const roof = own(base, 'rooftop');
  assert.equal(homeSize(roof, at(ROW - 1, 10)), 10);
  assert.equal(homeSize(roof, at(ROW - 1, 50)), 8);
});

test('Busy Shops and Big Shifts add jobs to their owner only', () => {
  const base = town([[ROW - 1, 0, 'house', 0], [ROW - 1, 1, 'house', 0], [ROW - 1, 2, 'house', 0], [ROW - 1, 6, 'shop', 0],
    [ROW - 1, 20, 'factory', 0], [ROW - 1, 30, 'shop', 1], [ROW - 1, 40, 'factory', 1], [ROW - 1, 45, 'market', 0]]);
  const jobs = (state, player) => stats(state, player).jobs;
  assert.equal(jobs(own(base, 'busy'), 0), jobs(base, 0) + 4); // A shop and a market.
  assert.equal(jobs(own(base, 'busy'), 1), jobs(base, 1));
  assert.equal(jobs(own(base, 'shifts'), 0), jobs(base, 0) + 3);
  assert.equal(jobs(own(base, 'shifts'), 1), jobs(base, 1));
});

test('Clean Factories take 1 person, the other city\'s still take 2', () => {
  const base = town([[ROW - 1, 0, 'house', 0], [ROW - 1, 1, 'factory', 0], [ROW - 1, 20, 'house', 0], [ROW - 1, 21, 'factory', 1]]);
  const clean = own(base, 'clean');
  assert.equal(homeSize(base, at(ROW - 1, 0)), 2);
  assert.equal(homeSize(clean, at(ROW - 1, 0)), 3);
  assert.equal(homeSize(clean, at(ROW - 1, 20)), 2);
});

test('a fork closes the other half for that city only, and undo is the earlier state', () => {
  const base = town([]);
  const state = own(base, 'gardens');
  assert.match(upgradeProblem(state, 'busy'), /closed/);
  assert.match(upgradeProblem(state, 'gardens'), /already/);
  assert.equal(upgradeProblem({ ...state, current: 1 }, 'busy'), null);
  assert.equal(upgradeProblem(base, 'busy'), null);
});

test('upgrades wait for their city level', () => {
  const state = { ...town([]), allUnlocked: false };
  assert.equal(upgradeProblem(state, 'paving'), null);
  for (const [id, { level, endless }] of Object.entries(UPGRADES)) {
    if (level === 1 || endless) continue;
    assert.match(upgradeProblem(state, id), new RegExp(`city level ${level}`));
    assert.equal(upgradeProblem({ ...state, levels: [level, 1] }, id), null);
  }
});

test('Night Crew gives a 4th build at double price, and only the 4th', () => {
  let state = own(town([]), 'night');
  assert.equal(buildsPerTurn(state), 4);
  assert.equal(state.buildsLeft, 4);
  for (let col = 0; col < 3; col++) {
    assert.equal(priceOf(state, 'house'), BUILDINGS.house.cost);
    state = must(act(state, 'house', at(ROW - 1, col)));
  }
  assert.equal(priceOf(state, 'house'), BUILDINGS.house.cost * 2);
  assert.equal(priceOf(state, 'road'), BUILDINGS.road.cost);
  assert.match(buildPreview(state, 'house', at(ROW - 1, 3)).title, /\$100/);
  const after = must(act(state, 'house', at(ROW - 1, 3)));
  assert.equal(after.money[0], state.money[0] - 100);
  assert.equal(after.buildsLeft, 0);
  const next = endTurn(after);
  assert.equal(next.buildsLeft, 3);
  assert.equal(endTurn(next).buildsLeft, 4);
});

test('the Builders\' Guild is for endless games, in three steps', () => {
  assert.match(upgradeProblem(town([]), 'guild'), /no last year/);
  let state = town([], newGame('solo', null, { endless: true }));
  state = { ...state, money: [7000] };
  state = own(state, 'guild', 'guild', 'guild');
  assert.equal(state.money[0], 0);
  assert.equal(stepsOf(state, 0, 'guild'), 3);
  assert.equal(state.buildsLeft, 6);
  assert.equal(buildsPerTurn(state), 6);
  assert.match(upgradeProblem(state, 'guild'), /already/);
  assert.deepEqual(unpack(pack({ state, monthMs: 0, scores: null, seen: [], eventYear: null })).state.upgrades, state.upgrades);
  assert.equal(keepPlaying({ ...state, over: true }).buildsLeft, 6);
});

test('a Grand Park gives 3 people, and still withers and recovers', () => {
  const base = town([[ROW - 1, 0, 'house'], [ROW - 1, 1, 'park']]);
  let state = must(act(base, 'levelup', at(ROW - 1, 1)));
  assert.equal(homeSize(state, at(ROW - 1, 0)), 6); // The old park works meanwhile.
  for (let month = 0; month < BUILDINGS.grandpark.months; month++) state = advanceMonth(state);
  assert.equal(homeSize(state, at(ROW - 1, 0)), 7);
  state = must(act({ ...state, current: 0, buildsLeft: 3 }, 'factory', at(ROW - 1, 2)));
  for (let month = 0; month <= WITHER_MONTHS; month++) state = advanceMonth(state);
  assert.equal(wither(state, at(ROW - 1, 1)), 1);
  assert.equal(homeSize(state, at(ROW - 1, 0)), 2);
  state = must(act({ ...state, current: 0, buildsLeft: 3, money: [999, 999] }, 'clear', at(ROW - 1, 2)));
  assert.equal(homeSize(state, at(ROW - 1, 0)), 7);
});

test('levelling up a withering park does not heal it', () => {
  let state = town([[ROW - 1, 0, 'factory']]);
  state = must(act(state, 'park', at(ROW - 1, 1)));
  for (let month = 0; month < 6; month++) state = advanceMonth(state);
  const before = wither(state, at(ROW - 1, 1));
  state = must(act({ ...state, current: 0, buildsLeft: 3 }, 'levelup', at(ROW - 1, 1)));
  assert.equal(wither(state, at(ROW - 1, 1)), before);
});

test('a Market keeps the festival bonus', () => {
  const state = { ...town([[ROW - 1, 0, 'market']]), year: 1901 };
  assert.equal(currentEvent(state).target, 'shop');
  assert.ok(stats(state, 0).income >= currentEvent(state).bonus);
});

test('the preview of a shop matches the result', () => {
  const state = own(town([[ROW - 1, 0, 'house'], [ROW - 1, 1, 'house']]), 'busy');
  assert.ok(buildPreview(state, 'shop', at(ROW - 1, 5)).lines.some((line) => line.startsWith('5 jobs')));
});

test('a new level is in the news, one line for each, and not when all is unlocked', () => {
  const state = { ...newGame('solo', 5), levels: [3] };
  const news = milestones(state, 0).filter(({ id }) => id.startsWith('citylevel'));
  assert.deepEqual(news.map(({ id }) => id), ['citylevel2', 'citylevel3']);
  assert.match(news[1].text, /^Level 3! New: .*Level Up\.$/);
  assert.equal(milestones(town([]), 0).length, 0);
});


const FORKS = {};
for (const [id, { fork }] of Object.entries(UPGRADES)) if (fork) (FORKS[fork] ??= []).push(id);
const NEW = ['quick', 'thrifty', 'volunteers', 'works', 'festival', 'tourist', 'grain', 'refinery'];
const spot = at(ROW - 1, 0);
const monthsFor = (state, type) => {
  const next = must(act(state, type, spot));
  return next.tiles[spot].ready - Math.floor(next.tiles[spot].start);
};

test('both halves of a fork open together at one price, close each other and use no build', () => {
  assert.equal(Object.keys(FORKS).length, 7);
  for (const ids of Object.values(FORKS)) {
    assert.equal(ids.length, 2);
    assert.equal(UPGRADES[ids[0]].level, UPGRADES[ids[1]].level);
    assert.equal(UPGRADES[ids[0]].cost, UPGRADES[ids[1]].cost);
  }
  for (const id of NEW) {
    const base = town([]);
    const state = own(base, id);
    const other = FORKS[UPGRADES[id].fork].find((half) => half !== id);
    assert.match(upgradeProblem(state, other), /closed/);
    assert.equal(state.buildsLeft, base.buildsLeft);
    assert.equal(state.money[0], base.money[0] - UPGRADES[id].cost);
    if (UPGRADES[id].level > 1) assert.match(upgradeProblem({ ...base, allUnlocked: false }, id), /city level/);
    assert.equal(upgradeProblem(base, other), null); // Undo is the earlier state.
  }
});

test('Quick Crews finish 2 months sooner, never under 1, for new work only', () => {
  const base = town([[ROW - 1, 20, 'house', 0]]);
  const building = must(act(base, 'house', at(ROW - 1, 5)));
  const quick = own(building, 'quick');
  assert.equal(quick.tiles[at(ROW - 1, 5)].ready, building.tiles[at(ROW - 1, 5)].ready);
  assert.equal(monthsFor(base, 'house'), BUILDINGS.house.months);
  assert.equal(monthsFor(quick, 'house'), 1);
  assert.equal(monthsFor(quick, 'park'), 1);
  assert.equal(monthsFor({ ...quick, current: 1 }, 'house'), BUILDINGS.house.months);
  const raise = (state) => {
    const next = must(upgradeHouse(state, at(ROW - 1, 20)));
    const tile = next.tiles[at(ROW - 1, 20)];
    return tile.ready - Math.floor(tile.start);
  };
  assert.equal(raise(quick), 1);
  assert.ok(raise(base) > 1);
  const level = (state) => {
    const next = must(act(state, 'levelup', at(ROW - 1, 20)));
    const tile = next.tiles[at(ROW - 1, 20)];
    return tile.ready - Math.floor(tile.start);
  };
  const shop = town([[ROW - 1, 20, 'shop', 0]]);
  assert.ok(level(own(shop, 'quick')) < level(shop));
});

test('Thrifty Builders and Public Works lower prices, and Night Crew doubles the lower one', () => {
  const base = town([]);
  const thrifty = own(base, 'thrifty');
  assert.equal(priceOf(thrifty, 'house'), priceOf(base, 'house') - 5);
  for (const tool of ['road', 'clear', 'levelup']) assert.equal(priceOf(thrifty, tool), priceOf(base, tool));
  const home = town([[ROW - 1, 20, 'house', 0]]);
  const spent = (state) => state.money[0] - must(upgradeHouse(state, at(ROW - 1, 20))).money[0];
  assert.equal(spent(own(home, 'thrifty')), spent(home));
  assert.equal(thrifty.money[0] - must(act(thrifty, 'house', spot)).money[0], priceOf(thrifty, 'house'));
  assert.equal(priceOf(own(thrifty, 'works'), 'fire'), 55);
  const works = own(base, 'works');
  assert.deepEqual(['fire', 'police', 'post', 'watertower', 'house'].map((id) => priceOf(base, id) - priceOf(works, id)), [40, 40, 40, 40, 0]);
  let night = own(base, 'thrifty', 'night');
  for (let col = 0; col < 3; col++) night = must(act(night, 'house', at(ROW - 1, col)));
  assert.equal(priceOf(night, 'house'), 2 * (BUILDINGS.house.cost - 5));
});

test('Volunteer Brigade reaches 1 tile farther and adds 2 people, for homes of either city', () => {
  for (const [service, distance] of [['fire', 3], ['police', 3], ['post', 3], ['watertower', 4]]) {
    const layout = (owner) => town([[ROW - 1, 10, service, owner], [ROW - 1, 10 + distance, 'house', 0], [ROW - 1, 10 - distance, 'house', 1],
      [ROW - 1, 11 + distance, 'house', 0]]);
    const near = at(ROW - 1, 10 + distance);
    const far = at(ROW - 1, 11 + distance);
    const base = layout(0);
    const wide = own(base, 'volunteers');
    assert.equal(homeSize(wide, near), homeSize(base, near) + 2, service);
    assert.equal(homeSize(wide, at(ROW - 1, 10 - distance)), homeSize(base, at(ROW - 1, 10 - distance)) + 2, service);
    assert.equal(homeSize(wide, far), homeSize(base, far), service);
    const rival = own(layout(1), 'volunteers');
    assert.equal(homeSize(rival, near), homeSize(layout(1), near), service);
    assert.ok(reachOf(wide, service, at(ROW - 1, 10), 0).includes(near));
  }
  const three = town([[ROW - 1, 10, 'house', 0], [ROW - 1, 13, 'fire', 0], [ROW - 1, 7, 'police', 0], [ROW - 2, 13, 'post', 0]]);
  const alone = town([[ROW - 1, 10, 'house', 0]]);
  assert.equal(homeSize(own(three, 'volunteers'), at(ROW - 1, 10)), homeSize(alone, at(ROW - 1, 10)) + 4);
});

test('Festival Town makes music and movies add 3 people', () => {
  const house = at(ROW - 1, 10);
  const plain = homeSize(town([[ROW - 1, 10, 'house', 0]]), house);
  const one = town([[ROW - 1, 10, 'house', 0], [ROW - 1, 12, 'bandstand', 0]]);
  assert.equal(homeSize(one, house), plain + 1);
  assert.equal(homeSize(own(one, 'festival'), house), plain + 3);
  const three = town([[ROW - 1, 10, 'house', 0], [ROW - 1, 12, 'bandstand', 0], [ROW - 1, 8, 'cinema', 0], [ROW - 2, 12, 'bandstand', 0]]);
  assert.equal(homeSize(own(three, 'festival'), house), plain + 6);
  const rival = town([[ROW - 1, 10, 'house', 0], [ROW - 1, 12, 'bandstand', 1]]);
  assert.equal(homeSize(own(rival, 'festival'), house), plain + 1);
  const mixed = town([[ROW - 1, 10, 'house', 0], [ROW - 1, 12, 'bandstand', 0], [ROW - 1, 8, 'cinema', 1]]);
  assert.equal(homeSize(own(mixed, 'festival'), house), plain + 4);
});

test('Tourist Trail adds 4 jobs to the owner\'s docks and train stations', () => {
  const state = own(town([]), 'tourist');
  assert.deepEqual(['dock', 'station'].map((id) => jobsOf(state, id, 0)), [8, 10]);
  assert.deepEqual(['dock', 'station'].map((id) => jobsOf(state, id, 1)), [4, 6]);
});

test('Grain Exchange and Ore Refinery pay each city its own rate', () => {
  const base = town([[ROW - 1, 0, 'farm', 1], [ROW - 1, 5, 'windmill', 0], [ROW - 1, 8, 'windmill', 1]]);
  const grain = own(base, 'grain');
  assert.equal(grinding(grain, 0).income, 8);
  assert.equal(grinding(grain, 1).income, 5);
  const laid = town([[ROW - 1, 0, 'mine', 1], [ROW - 1, 1, 'mine', 0], [ROW - 1, 2, 'mine', 1], [ROW - 1, 3, 'mine', 0], [ROW - 1, 10, 'factory', 0], [ROW - 1, 20, 'factory', 1]]);
  const land = laid.land.slice();
  ['coal', 'coal', 'iron', 'iron'].forEach((patch, col) => { land[at(ROW - 1, col)] = patch; });
  const mined = { ...laid, land };
  const bonusOf = (state, player) => incomeBreakdown(state, player).money.find((line) => line.label === 'Mine bonus')?.amount ?? 0;
  const refined = own(mined, 'refinery');
  assert.equal(bonusOf(refined, 0), bonusOf(mined, 0) * 1.5);
  assert.equal(bonusOf(refined, 1), bonusOf(mined, 1));
  assert.ok(bonusOf(mined, 0) + bonusOf(mined, 1) > 0);
});

test('the build preview shows the new time, price and reach', () => {
  const quick = own(town([]), 'quick');
  assert.match(buildPreview(quick, 'house', spot).title, /ready in 1 month$/);
  const cheap = own(town([]), 'thrifty');
  assert.match(buildPreview(cheap, 'house', spot).title, new RegExp(`\\$${BUILDINGS.house.cost - 5} `));
  const layout = town([[ROW - 1, 10, 'house', 0]]);
  const site = at(ROW - 1, 13);
  const wide = own(layout, 'volunteers');
  const line = 'Your homes nearby: +2 people';
  assert.ok(buildPreview(wide, 'fire', site).lines.includes(line));
  assert.ok(!buildPreview(layout, 'fire', site).lines.includes(line));
  const built = must(act(wide, 'fire', site));
  const finished = { ...built, tiles: built.tiles.map((tile) => tile && { type: tile.type, owner: tile.owner }) };
  assert.equal(homeSize(finished, at(ROW - 1, 10)), homeSize(wide, at(ROW - 1, 10)) + 2);
});

test('the new upgrades are saved, and a save without them loads', () => {
  const state = own(town([]), 'quick', 'works', 'tourist', 'refinery');
  assert.deepEqual(unpack(pack({ state })).state.upgrades, state.upgrades);
  assert.deepEqual(unpack(pack({ state: town([]) })).state.upgrades, town([]).upgrades);
});
