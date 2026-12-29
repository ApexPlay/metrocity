// The rules of Metrocity. Pure functions only: no DOM, no timers, no randomness.
// Every action returns { ok, state } or { ok: false, reason } and never changes
// the state it was given, which is what makes undo and testing simple.

import { levelOfSurprises, surpriseMonth } from './surprises.js';
import { COLS, MAIN_ROAD, RIVER_COL, ROWS, firstRoads, isWater, layoutOf } from './maps.js';
import { LINE, unpowered, unwatered } from './networks.js';
import { collect } from './garbage.js';
import { ZONE_TOOLS, growZones, starGoals, zoneAt, zoneProblem } from './zones.js';
import { AVENUE, lateCost } from './traffic.js';
import { LAND_TOOLS, hillBetween, isWaterIn, landChange, landProblem } from './terrain.js';
import { moveMonth } from './mood.js';
import { SCENARIOS, goalsOf, scenarioOf } from './scenarios.js';
import { hasTrack, joined, roadRunsDown, STOP_GAP, stopTooClose } from './transport.js';
import { tradePay } from './trade.js';
import { TAX, PUBLIC, taxOf, fundingOf, payLoan, settleLoans } from './budget.js';

export { COLS, RIVER_COL, ROWS, isWater };
export const BUILDS_PER_TURN = 3;
// Roads cost money but don't count: they can be laid even when no builds are left.
export const isRoad = (tile) => tile?.type === 'road' || tile?.type === 'highway'; // Cars can drive here.
const SHARED = ['road', 'rail', 'highway']; // These belong to no city and are laid at once.
export const RAIL_WATER_COST = 20;
export const usesBuild = (tool) => !SHARED.includes(tool) && tool !== 'clear' && tool !== 'avenue' && tool !== 'powerline' && tool !== 'busstop' && !LAND_TOOLS[tool] && !tool.startsWith('zone');
export const EFFECT_RANGE = 2;
export const START_YEAR = 1900;
export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
export const SECONDS_PER_MONTH = 5;
// Equal for both players. With monthly pay, simulated games show that extra money for player 2
// makes them win nearly always.
export const START_MONEY = 200;

export const MODES = {
  solo: { players: 1, years: 20 },
  duo: { players: 2, years: 12 },
};

// months: how long it takes to build. Until then a building does nothing.
// people: how many live in a home before parks, schools and factories change it.
// boost: how many people a mill adds to homes in reach.
// trees: how many trees must stand within EFFECT_RANGE when it is placed.
// from: this is the upgraded version of that building, and can only be made with Level Up.
// output: how many farms or mines an upgraded one counts as.
export const LEVEL_UP_COST = 100;
export const LEVEL_UP_COSTS = [LEVEL_UP_COST, 160, 240]; // to reach levels 2, 3 and 4
export const BUILDINGS = {
  road: { name: 'Road', cost: 10, months: 0, help: 'Connects new land. Shared by everyone. Does not use up a build.' },
  house: { name: 'House', cost: 50, months: 3, people: 4, help: 'Home for 4. Likes parks, dislikes factories.' },
  apartment: { name: 'Apartment', cost: 140, months: 6, people: 8, help: 'Big home for 8. Likes parks, dislikes factories.' },
  shop: { name: 'Shop', cost: 80, months: 4, jobs: 3, pay: 7, help: '3 jobs that pay $7 a year each.' },
  factory: { name: 'Factory', cost: 100, months: 6, jobs: 6, pay: 5, help: '6 jobs that pay $5 a year each. Homes nearby lose 2 people, and parks, trees and flowers next to it wither.' },
  park: { name: 'Park', cost: 40, months: 2, boost: 2, help: 'Homes nearby gain 2 people. Withers next to a factory.' },
  school: { name: 'School', cost: 90, months: 5, jobs: 2, pay: 4, help: '2 jobs ($4/yr). Homes nearby gain 1 person.' },
  library: { name: 'Library', cost: 110, months: 5, jobs: 2, pay: 5, help: '2 jobs ($5/yr). Homes nearby gain 1 person.' },
  clinic: { name: 'Clinic', cost: 160, months: 6, jobs: 3, pay: 6, help: '3 jobs ($6/yr). Homes nearby gain 1 person.' },
  townhall: { name: 'Town Hall', cost: 280, months: 8, jobs: 4, pay: 6, once: true, help: '4 jobs ($6/yr). Homes nearby gain 1 person. One for each city.' },
  windmill: { name: 'Windmill', cost: 70, months: 3, jobs: 1, pay: 6, boost: 1, help: '1 job ($6/yr). Clean power! Homes nearby gain 1 person. Grinds wheat: $5 a year extra for each farm.' },
  farm: { name: 'Farm', cost: 60, months: 3, jobs: 4, pay: 6, on: ['crops'], help: 'Goes on crops. 4 jobs that pay $6 a year each.' },
  mine: { name: 'Mine', cost: 70, months: 5, jobs: 4, pay: 5, on: ['coal', 'iron'], help: 'Goes on coal or iron. 4 jobs that pay $5 a year each. A coal mine and an iron mine together earn a factory $60 a year extra.' },
  bank: { name: 'Bank', cost: 250, months: 5, jobs: 4, pay: 5, help: '4 jobs that pay $5 a year each. Homes nearby stay the same.' },
  waterwheel: { name: 'Water Wheel', cost: 80, months: 4, jobs: 2, pay: 6, boost: 2, riverside: true, riversideHint: 'Water wheels go on land right beside the river.', help: 'Goes beside the river. Hydro power! 2 jobs that pay $6 a year each. Homes right next to it gain 2 people. Grinds wheat: $5 a year extra for each farm.' },
  solarfield: { name: 'Solar Field', cost: 120, months: 4, jobs: 1, pay: 5, help: '1 job ($5/yr). Sunshine makes power for 15 homes.' },
  pump: { name: 'Pump', cost: 60, months: 2, riverside: true, riversideHint: 'Pumps go on land right beside water.', help: 'Goes beside water. Pumps clean water for 20 homes along the roads.' },
  waterworks: { name: 'Water Works', cost: 110, months: 4, jobs: 3, pay: 5, help: '3 jobs ($5/yr). Cleans the used water of 40 homes.' },
  recycling: { name: 'Recycling Yard', cost: 70, months: 3, jobs: 3, pay: 5, help: '3 jobs ($5/yr). Picks up 15 bags a month, up to 12 road steps away.' },
  compost: { name: 'Compost Garden', cost: 50, months: 2, help: 'A leafy corner that picks up 5 bags a month, up to 6 road steps away.' },
  duplex: { name: 'Duplex', cost: 90, months: 4, people: 6, help: 'Two homes in one, for 6. Likes parks, dislikes factories.' },
  cafe: { name: 'Cafe', cost: 80, months: 3, jobs: 2, pay: 6, boost: 1, help: '2 jobs ($6/yr). Homes right next to it gain 1 person.' },
  bandstand: { name: 'Bandstand', cost: 60, months: 2, boost: 1, help: 'Music for the whole neighborhood: homes up to 3 tiles away gain 1 person.' },
  lumbermill: { name: 'Lumber Mill', cost: 80, months: 4, jobs: 4, pay: 6, trees: 4, help: 'Goes where at least 4 trees stand within 2 tiles. 4 jobs that pay $6 a year each.' },
  bakery: { name: 'Bakery', cost: 110, months: 4, jobs: 3, pay: 6, boost: 1, help: '3 jobs ($6/yr). Homes right next to it gain 1 person.' },
  fire: { name: 'Fire Station', cost: 100, months: 5, jobs: 2, pay: 5, boost: 1, help: '2 jobs ($5/yr). Homes nearby feel safe and gain 1 person. One is enough for each area.' },
  police: { name: 'Police Station', cost: 110, months: 5, jobs: 2, pay: 5, boost: 1, help: '2 jobs ($5/yr). Friendly helpers: homes nearby gain 1 person. One is enough for each area.' },
  post: { name: 'Post Office', cost: 110, months: 4, jobs: 3, pay: 5, boost: 1, help: '3 jobs ($5/yr). Letters every day: homes nearby gain 1 person. One is enough for each area.' },
  watertower: { name: 'Water Tower', cost: 60, months: 3, boost: 1, help: 'Fresh water: homes up to 3 tiles away gain 1 person. One is enough for each area.' },
  cinema: { name: 'Movie Theater', cost: 150, months: 5, jobs: 4, pay: 6, boost: 1, help: '4 jobs ($6/yr). Movie night: homes up to 3 tiles away gain 1 person.' },
  dock: { name: 'River Dock', cost: 100, months: 4, jobs: 4, pay: 6, riverside: true, riversideHint: 'River docks go on land right beside the river.', help: 'Goes beside the river. 4 jobs ($6/yr) with the river boats.' },
  rail: { name: 'Track', cost: 10, help: 'Track for trains, $20 over water. It can cross a straight road. Two stations joined by track make a train line.' },
  highway: { name: 'Highway', cost: 25, help: 'Carries 4 times a road. Buildings need a road, not a highway. It joins roads at its ends only, and homes beside it feel less happy.' },
  halt: { name: 'Small Station', cost: 80, months: 3, help: 'Beside a road and a track. Homes and jobs within 3 steps of two joined stations take the train.' },
  busstop: { name: 'Bus Stop', cost: 30, months: 1, jobs: 1, pay: 2, help: '1 job ($2/yr). Two stops on the same road make a bus line: half the trips near them leave the road. Stops stand 3 steps apart. Does not use up a build.' },
  station: { name: 'Train Station', cost: 240, months: 8, jobs: 6, pay: 7, once: true, help: '6 jobs ($7/yr). All aboard! One for each city.' },
  megaturbine: { name: 'Mega Turbine', from: 'windmill', cost: LEVEL_UP_COST, months: 4, jobs: 2, pay: 8, boost: 2, help: '2 jobs that pay $8 a year each. Homes nearby gain 2 people. Grinds wheat: $5 a year extra for each farm.' },
  hydroplant: { name: 'Hydro Plant', from: 'waterwheel', cost: LEVEL_UP_COST, months: 5, jobs: 4, pay: 7, boost: 3, help: '4 jobs that pay $7 a year each. Homes right next to it gain 3 people. Grinds wheat: $5 a year extra for each farm.' },
  deepmine: { name: 'Deep Mine', from: 'mine', cost: LEVEL_UP_COST, months: 5, jobs: 7, pay: 6, output: 2, help: '7 jobs that pay $6 a year each. Digs up as much as 2 mines.' },
  greenhouse: { name: 'Greenhouse Farm', from: 'farm', cost: LEVEL_UP_COST, months: 4, jobs: 7, pay: 7, output: 2, help: '7 jobs that pay $7 a year each. Grows as much wheat as 2 farms.' },
  market: { name: 'Market', from: 'shop', cost: LEVEL_UP_COST, months: 4, jobs: 7, pay: 7, help: '7 jobs that pay $7 a year each.' },
  grandpark: { name: 'Grand Park', from: 'park', cost: LEVEL_UP_COST, months: 3, boost: 3, help: 'Homes nearby gain 3 people. Withers next to a factory.' },
  cleanfactory: { name: 'Clean Factory', from: 'factory', cost: LEVEL_UP_COST, months: 4, jobs: 6, pay: 5, help: 'A Factory with filter caps. It makes one step less smoke. Same 6 jobs at $5 a year; homes nearby still lose 2 people and plants next to it still wither.' },
  arcade: { name: 'Shopping Arcade', from: 'market', cost: LEVEL_UP_COSTS[1], months: 6, jobs: 11, pay: 8, help: '11 jobs that pay $8 a year each.' },
  bazaar: { name: 'Grand Bazaar', from: 'arcade', cost: LEVEL_UP_COSTS[2], months: 8, jobs: 15, pay: 9, help: '15 jobs that pay $9 a year each.' },
  orchard: { name: 'Orchard Farm', from: 'greenhouse', cost: LEVEL_UP_COSTS[1], months: 6, jobs: 10, pay: 8, output: 3, help: '10 jobs that pay $8 a year each. Grows as much wheat as 3 farms.' },
  estate: { name: 'Harvest Estate', from: 'orchard', cost: LEVEL_UP_COSTS[2], months: 8, jobs: 14, pay: 9, output: 3, help: '14 jobs that pay $9 a year each. Grows as much wheat as 3 farms.' },
  twinmine: { name: 'Twin-Shaft Mine', from: 'deepmine', cost: LEVEL_UP_COSTS[1], months: 7, jobs: 10, pay: 7, output: 3, help: '10 jobs that pay $7 a year each. Digs up as much as 3 mines.' },
  grandmine: { name: 'Grand Mine', from: 'twinmine', cost: LEVEL_UP_COSTS[2], months: 9, jobs: 14, pay: 8, output: 4, help: '14 jobs that pay $8 a year each. Digs up as much as 4 mines.' },
  twinturbine: { name: 'Twin Turbines', from: 'megaturbine', cost: LEVEL_UP_COSTS[1], months: 6, jobs: 4, pay: 8, boost: 3, help: '4 jobs that pay $8 a year each. Homes nearby gain 3 people. Grinds wheat: $5 a year extra for each farm.' },
  windpark: { name: 'Wind Park', from: 'twinturbine', cost: LEVEL_UP_COSTS[2], months: 8, jobs: 7, pay: 9, boost: 3, help: '7 jobs that pay $9 a year each. Homes nearby gain 3 people. Grinds wheat: $5 a year extra for each farm.' },
  twinhydro: { name: 'Twin Hydro', from: 'hydroplant', cost: LEVEL_UP_COSTS[1], months: 7, jobs: 7, pay: 8, boost: 4, help: '7 jobs that pay $8 a year each. Homes right next to it gain 4 people. Grinds wheat: $5 a year extra for each farm.' },
  powerhouse: { name: 'River Power House', from: 'twinhydro', cost: LEVEL_UP_COSTS[2], months: 9, jobs: 10, pay: 9, boost: 4, help: '10 jobs that pay $9 a year each. Homes right next to it gain 4 people. Grinds wheat: $5 a year extra for each farm.' },
  fountainpark: { name: 'Fountain Park', from: 'grandpark', cost: LEVEL_UP_COSTS[1], months: 5, boost: 4, help: 'Homes nearby gain 4 people. Withers next to a factory.' },
  botanic: { name: 'Botanic Garden', from: 'fountainpark', cost: LEVEL_UP_COSTS[2], months: 7, boost: 5, help: 'Homes nearby gain 5 people. Withers next to a factory.' },
  // joins: made of 'tiles' of that building side by side. Each tile keeps its own share of the people or jobs.
  terrace: { name: 'Terrace', joins: 'house', tiles: 2, cost: 100, months: 3, people: 6, help: 'Two houses joined: a home for 12.' },
  twintower: { name: 'Twin Tower', joins: 'apartment', tiles: 2, cost: 150, months: 4, people: 10, help: 'Two apartments joined: a home for 20.' },
  markethall: { name: 'Market Hall', joins: 'market', tiles: 2, cost: 150, months: 3, jobs: 9, pay: 7, help: 'Two markets joined: 18 jobs that pay $7 a year each.' },
  courtyard: { name: 'Courtyard', joins: 'house', tiles: 4, cost: 200, months: 6, people: 6, help: 'Four houses joined around a garden: a home for 24.' },
  tower: { name: 'Tower', joins: 'apartment', tiles: 4, cost: 300, months: 8, people: 10, help: 'Four apartments joined: a home for 40.' },
  mall: { name: 'Mall', joins: 'market', tiles: 4, cost: 300, months: 6, jobs: 9, pay: 7, help: 'Four markets joined: 36 jobs that pay $7 a year each.' },
};
// What each building turns into when it levels up. The skill tree is a separate thing.
export const NEXT_LEVEL = Object.fromEntries(
  Object.entries(BUILDINGS).filter(([, { from }]) => from).map(([type, { from }]) => [from, type]),
);
// The building each leveled one started as, and which of its 1 to 4 levels it is.
const firstOf = (type, steps = 1) => {
  // A joined building is the kind its parts were, and has no level of its own.
  const { from, joins } = BUILDINGS[type] ?? {};
  if (joins) return [firstOf(joins)[0], 1];
  return from ? firstOf(from, steps + 1) : [type, steps];
};
const LINEAGE = Object.fromEntries(Object.keys(BUILDINGS).map((type) => [type, firstOf(type)]));
// An upgraded building still counts as the kind it was.
export const kindOf = (type) => LINEAGE[type]?.[0] ?? type;
export const levelOf = (type) => LINEAGE[type]?.[1] ?? 1;
// What leveling up this building costs. At the top level, or with no building, it is the lowest price.
export const levelUpCost = (type) => BUILDINGS[NEXT_LEVEL[type]]?.cost ?? LEVEL_UP_COST;
// What the Bulldozer charges for a building of your own, a road, and a bridge. Nothing is paid back.
export const CLEAR_COST = 10;
export const ROAD_CLEAR_COST = 5;
export const BRIDGE_CLEAR_COST = 10;

// City levels. A city's level comes from how many people live in it, and each level unlocks buildings.
// Level Up (the tool) is unlocked too. Everything not listed here is there from level 1.
export const CITY_LEVELS = [0, 12, 30, 60]; // people needed for levels 1, 2, 3, 4
export const UNLOCKS = {
  school: 2, library: 2, windmill: 2, solarfield: 2, waterworks: 2, recycling: 2, mine: 2, waterwheel: 2, duplex: 2, lumbermill: 2, bandstand: 2, bakery: 2, fire: 2, post: 2,
  factory: 3, apartment: 3, clinic: 3, townhall: 3, police: 3, watertower: 3, cinema: 3, dock: 3, levelup: 3,
  bank: 4, station: 4,
};
export const unlockLevel = (tool) => UNLOCKS[tool] ?? 1;

export const isPark = (tile) => kindOf(tile?.type) === 'park';

// Upgrades in the skill tree. Each city buys its own and keeps them for the whole game. They don't use up a build.
// level: the city level that opens it. fork: a city picks only one upgrade of each fork.
// costs: new prices for things to build. jobs, people: more of them in that kind of building.
// harm: people its factories take from a home nearby. builds: more builds every turn.
// sooner: months saved on every build. off: dollars off every new building; offKind: off some of them.
// range: tiles more its services reach. boost: more people from that kind of building, for any home in reach.
// grind: yearly pay per farm ground. supply: yearly mine bonus per factory. card: a shorter title for the card.
// prices: an upgrade that can be bought again, one price a step. endless: only in a game with no last year.
export const UPGRADES = {
  paving: { name: 'Better Paving', level: 1, cost: 75, costs: { road: 5 }, help: 'Your roads and bridges cost $5 instead of $10.' },
  quick: { name: 'Quick Crews', level: 1, cost: 60, fork: 'crews', sooner: 2, short: 'Done 2 months sooner', help: 'Your new buildings are ready 2 months sooner, but never in under 1 month.' },
  thrifty: { name: 'Thrifty Builders', level: 1, cost: 60, fork: 'crews', off: 5, short: '$5 off buildings', help: 'Your new buildings cost $5 less. Roads and Level Up stay the same.' },
  gardens: { name: 'Garden Homes', level: 2, cost: 75, fork: 'homes', people: { house: 1 }, short: '+1 person a house', help: 'Your houses have room for 1 more person.' },
  busy: { name: 'Busy Shops', level: 2, cost: 75, fork: 'homes', jobs: { shop: 2 }, short: '+2 jobs a shop', help: 'Your shops and markets have 2 more jobs.' },
  volunteers: { name: 'Volunteer Brigade', card: 'Volunteers', level: 2, cost: 90, fork: 'services', range: { fire: 1, police: 1, post: 1, watertower: 1 }, boost: { fire: 1, police: 1, post: 1, watertower: 1 }, short: '+1 reach, 2 people', help: 'Your fire station, police station, post office and water tower reach 1 tile farther and add 2 people to homes nearby, not 1.' },
  works: { name: 'Public Works', level: 2, cost: 90, fork: 'services', offKind: { fire: 40, police: 40, post: 40, watertower: 40 }, short: '$40 off services', help: 'Your fire station, police station, post office and water tower cost $40 less.' },
  clean: { name: 'Clean Factories', level: 3, cost: 100, fork: 'factory', harm: 1, short: 'Take 1 person, not 2', help: 'Your factories take 1 person, not 2, from homes nearby.' },
  shifts: { name: 'Big Shifts', level: 3, cost: 100, fork: 'factory', jobs: { factory: 3 }, short: '+3 jobs a factory', help: 'Your factories have 3 more jobs.' },
  festival: { name: 'Festival Town', level: 3, cost: 120, fork: 'visitors', boost: { bandstand: 2, cinema: 2 }, short: 'Music, movies: +3', help: 'Your bandstands and movie theaters add 3 people to homes nearby, not 1.' },
  tourist: { name: 'Tourist Trail', level: 3, cost: 120, fork: 'visitors', jobs: { dock: 4, station: 4 }, short: '+4 jobs dock, train', help: 'Your river docks and train stations have 4 more jobs.' },
  grain: { name: 'Grain Exchange', level: 3, cost: 120, fork: 'trade', grind: 8, short: 'Wheat pays $8, not $5', help: 'Your mills earn $8 a year from each farm, not $5.' },
  refinery: { name: 'Ore Refinery', level: 3, cost: 120, fork: 'trade', supply: 90, short: 'Mine bonus $90', help: 'Your factories earn $90 a year from the mines, not $60.' },
  rooftop: { name: 'Rooftop Homes', level: 4, cost: 150, fork: 'tall', people: { apartment: 2 }, short: '+2 people in each', help: 'Your apartments have room for 2 more people.' },
  night: { name: 'Night Crew', level: 4, cost: 150, fork: 'tall', builds: 1, short: '4th build at 2x price', help: 'One more build every turn, the last one at double price. Roads still don\'t use a build.' },
  guild: { name: "Builders' Guild", level: 4, cost: 1000, prices: [1000, 2000, 4000], endless: true, builds: 1, short: '+1 build every turn', help: 'One more build every turn. It has 3 steps.' },
};

const owns = (state, player, id) => Boolean(state.upgrades[player]?.includes(id));

// The most an owned upgrade gives for `field` to this kind of building.
function bonus(state, player, field, kind) {
  return (state.upgrades[player] ?? []).reduce((sum, id) => sum + (UPGRADES[id][field]?.[kind] ?? 0), 0);
}

// The months a new building of this type takes, for this city.
export function monthsOf(state, type, player = state.current) {
  return quicker(state, player, BUILDINGS[type].months);
}

// A build of this many months, after Quick Crews. It never takes under 1 month.
function quicker(state, player, months) {
  const sooner = (state.upgrades[player] ?? []).reduce((sum, id) => sum + (UPGRADES[id].sooner ?? 0), 0);
  return months && sooner ? Math.max(1, months - sooner) : months;
}

// What this player's mills earn a year from one farm.
export const grindPay = (state, player) => Math.max(GRIND_PAY, ...(state.upgrades[player] ?? []).map((id) => UPGRADES[id].grind ?? 0));

// What the mines earn this player a year for each factory they supply.
export const supplyBonus = (state, player) => Math.max(SUPPLY_BONUS, ...(state.upgrades[player] ?? []).map((id) => UPGRADES[id].supply ?? 0));

// The jobs in a building of this type, in this city.
export function jobsOf(state, type, player) {
  const { jobs } = BUILDINGS[type];
  return jobs ? jobs + bonus(state, player, 'jobs', kindOf(type)) : 0;
}

// How many times a city has bought an upgrade.
export const stepsOf = (state, player, id) => state.upgrades[player].filter((owned) => owned === id).length;

// Builds a city gets each turn.
export function buildsPerTurn(state, player = state.current) {
  return BUILDS_PER_TURN + state.upgrades[player].reduce((sum, id) => sum + (UPGRADES[id].builds ?? 0), 0);
}

// Dry land right next to the river.
export function isRiverside(index, map = null, terrain = null) {
  return !isWaterIn({ map, terrain }, index) && neighbors(index).some((n) => isWaterIn({ map, terrain }, n));
}

// Patches of land that only one kind of building fits on. count: how many are on each map.
// Scaled for a 64x64 map so both players can expand toward plenty of farms and mines.
export const LAND = {
  crops: { name: 'Crops', count: 18, hint: 'Crops grow here. A farm fits on them.' },
  coal: { name: 'Coal', count: 10, hint: 'There is coal here. A mine fits on it.' },
  iron: { name: 'Iron', count: 10, hint: 'There is iron here. A mine fits on it.' },
};
// A short tooltip for an empty resource tile: what it is and what fits on it.
export function landTip(kind) {
  if (!LAND[kind]) return '';
  return kind === 'crops' ? 'Crops: build a farm here.' : `${LAND[kind].name}: build a mine here.`;
}
// Patches are at least this many tiles from the main road.
export const PATCH_DISTANCE = 3;
// And at least this many steps from each other, so roads always fit between them.
export const PATCH_SPACING = 3;
// Extra yearly money for a factory that gets coal from one mine and iron from another.
export const SUPPLY_BONUS = 60;

// Small mountains block all building, roads too, until a player pays to demolish them.
export const MOUNTAINS = { count: 42, cost: 40 };
// One mountain in this many hides ore, which pays back part of the cost.
export const ORE_ODDS = 4;
export const ORES = {
  copper: { name: 'copper', worth: 10 },
  silver: { name: 'silver', worth: 20 },
  gold: { name: 'gold', worth: 30 },
};

// Trees and flowers that make the map prettier. They never get in the way: building there replaces them.
// count: how many tiles of each are on a new map.
export const PLANTS = {
  trees: { name: 'Trees', count: 240 },
  pines: { name: 'Pine trees', count: 140 },
  flowers: { name: 'Flowers', count: 180 },
};
// How long it takes a factory to wither what is next to it: plants fade away, parks stay but stop helping homes.
export const WITHER_MONTHS = 12;
// Yearly money a windmill or water wheel earns from each farm, by grinding its wheat.
export const GRIND_PAY = 5;
const MILLS = ['windmill', 'waterwheel'];

const FAR_RANGE = 3; // How far a bandstand, a movie theater and a water tower reach.
const HOME_SWING = 2;
// Schools, libraries and clinics each add this to nearby homes, up to MAX_EFFECTS of each kind.
export const CIVIC = ['school', 'library', 'clinic', 'townhall'];
const CIVIC_BOOST = 1;
const MAX_EFFECTS = 2;
// Each kind of town service near a home adds one person, up to SERVICE_MAX together. A second one of a kind adds nothing. Volunteer Brigade doubles what each kind adds.
export const SERVICES = ['fire', 'police', 'post', 'watertower'];
const SERVICE_MAX = 2;

// Solo star goals, in points.
export const STAR_GOALS = [300, 600, 900];
// People to reach in a game with no last year.
export const ENDLESS_GOALS = [100, 200, 400, 800];

// Small repeatable number generator (mulberry32): the same seed always gives the same map.
function generator(seed) {
  let a = seed >>> 0;
  return (below) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) % below;
  };
}

const stepsBetween = (a, b) =>
  Math.abs((a % COLS) - (b % COLS)) + Math.abs(Math.floor(a / COLS) - Math.floor(b / COLS));

// Scatters single tiles of crops, coal and iron over the dry land away from the main road.
export function makeLand(seed, map = null) {
  const { patchFits = () => true, ridges } = layoutOf(map);
  const pick = generator(seed);
  const kinds = Object.entries(LAND).flatMap(([kind, { count }]) => Array(count).fill(kind));
  for (;;) {
    const land = Array(COLS * ROWS).fill(null);
    let spots = land.map((_, index) => index)
      .filter((index) => !isWater(index, map) && Math.abs(Math.floor(index / COLS) - MAIN_ROAD) >= PATCH_DISTANCE
        && !ridges?.has(index) && patchFits(index % COLS, Math.floor(index / COLS)));
    for (const kind of kinds) {
      if (!spots.length) break;
      const spot = spots[pick(spots.length)];
      land[spot] = kind;
      spots = spots.filter((index) => stepsBetween(index, spot) >= PATCH_SPACING);
    }
    // Start over in the rare case that the first ones left no room for the rest.
    if (land.filter(Boolean).length === kinds.length) return land;
  }
}

// Can every patch get a road next to it without demolishing a mountain?
function patchesReachable(land, mountains, map) {
  const roads = new Set(firstRoads(map));
  for (const road of roads) {
    neighbors(road).filter((n) => !land[n] && !mountains[n]).forEach((n) => roads.add(n));
  }
  return land.every((kind, index) => !kind || neighbors(index).some((n) => roads.has(n)));
}

// Puts mountains on empty dry land, never touching each other. ore: what is hidden inside, if anything.
export function makeMountains(seed, land, map = null) {
  const { ridges = [], mountains: count = MOUNTAINS.count, mountainFits = () => true } = layoutOf(map);
  const pick = generator(seed + 1);
  const ores = Object.keys(ORES);
  const ore = () => (pick(ORE_ODDS) === 0 ? ores[pick(ores.length)] : null);
  const roads = new Set(firstRoads(map));
  for (;;) {
    const mountains = Array(COLS * ROWS).fill(null);
    for (const spot of ridges) mountains[spot] = { ore: ore() };
    let spots = land.map((_, index) => index)
      .filter((index) => !land[index] && !isWater(index, map) && !roads.has(index) && !mountains[index]
        && mountainFits(index % COLS, Math.floor(index / COLS)));
    for (let i = 0; i < count; i++) {
      const spot = spots[pick(spots.length)];
      mountains[spot] = { ore: ore() };
      spots = spots.filter((index) => stepsBetween(index, spot) > 1);
    }
    if (patchesReachable(land, mountains, map)) return mountains;
  }
}

// Scatters plants over the grass that is left. Each is { kind }, plus `withers`, the time it begins to wither, once a factory is near.
export function makePlants(seed, land, mountains, map = null) {
  const { plants: counts = {}, plantFits = () => true } = layoutOf(map);
  const roads = new Set(firstRoads(map));
  const pick = generator(seed ^ 0x5eed);
  const plants = Array(COLS * ROWS).fill(null);
  const free = plants.map((_, index) => index)
    .filter((index) => !isWater(index, map) && !land[index] && !mountains[index] && !roads.has(index));
  for (const [kind, { count }] of Object.entries(PLANTS)) {
    const spots = free.filter((index) => !plants[index] && plantFits(kind, index % COLS, Math.floor(index / COLS)));
    for (let i = 0; i < (counts[kind] ?? count) && spots.length; i++) {
      plants[spots.splice(pick(spots.length), 1)[0]] = { kind };
    }
  }
  return plants;
}

// Without a seed the land is all empty grass.
// endless: the game has no last year. map: the id of a named map, see LAYOUTS in maps.js.
// scenario: the id of a scenario town (see scenarios.js), which brings its own map, money and starting town.
export function newGame(mode, seed = null, { endless = false, map = null, extras = {}, salt = 0, scenario = null } = {}) {
  if (scenario !== null) return newScenario(SCENARIOS[scenario], scenario, salt);
  const { players } = MODES[mode];
  const land = seed === null ? Array(COLS * ROWS).fill(null) : makeLand(seed, map);
  const mountains = seed === null ? Array(COLS * ROWS).fill(null) : makeMountains(seed, land, map);
  const tiles = Array(COLS * ROWS).fill(null);
  for (const index of firstRoads(map)) tiles[index] = { type: 'road', owner: null };
  return {
    mode,
    endless,
    // The extra challenges picked for this game, the same for both players. Ask with hasExtra.
    extras: { ...extras },
    // Makes this game's chance its own. See chance.
    salt,
    // Which named map this is (see maps.js), or null for a random one.
    map,
    // Like the bare land, a game without a seed has every building unlocked, which keeps tests simple.
    allUnlocked: seed === null,
    // The best level each city has reached. A city keeps it, even if its people later move away. See refreshLevels.
    levels: Array(players).fill(1),
    year: START_YEAR,
    month: 0,
    current: 0,
    buildsLeft: BUILDS_PER_TURN,
    money: Array(players).fill(START_MONEY),
    // Pay too small to make a whole dollar yet, in twelfths of a dollar.
    change: Array(players).fill(0),
    // The upgrades each city owns.
    upgrades: Array.from({ length: players }, () => []),
    tiles,
    // What is in the ground. It stays there under a building.
    land,
    mountains,
    terrain: Array(COLS * ROWS).fill(null),
    lines: Array(COLS * ROWS).fill(null), // Power lines.
    plants: seed === null ? Array(COLS * ROWS).fill(null) : makePlants(seed, land, mountains, map),
    over: false,
  };
}

// A scenario is a normal 1 player game with its starting town put in.
function newScenario({ seed, map, money, extras = {}, start }, scenario, salt) {
  const game = newGame('solo', seed, { map, extras, salt });
  const [tiles, land, mountains, plants] = [game.tiles, game.land, game.mountains, game.plants].map((list) => list.slice());
  for (const [type, col, row] of start) {
    const index = row * COLS + col;
    tiles[index] = { type, owner: type === 'road' ? null : 0 };
    land[index] = mountains[index] = plants[index] = null;
  }
  // Parks, trees and flowers beside a factory have withered already.
  tiles.forEach((tile, index) => {
    if (!isFactory(tile)) return;
    for (const i of surrounding(index)) if (plants[i]) plants[i] = { ...plants[i], withers: 0 };
  });
  return refreshLevels({ ...game, scenario, money: [money], tiles, land, mountains, plants });
}

// The years a timed game lasts.
export const yearsOf = (state) => scenarioOf(state)?.years ?? MODES[state.mode].years;

export const hasExtra = (state, id) => (id === 'surprises' ? levelOfSurprises(state) !== null : state.extras?.[id] === true);

// Closed for repairs after a surprise. The building keeps its spot, but nothing works in it and nobody sleeps there.
export const isClosed = (state, tile) => !state.over && tile?.closedUntil > monthsPlayed(state);

// A number from 0 up to 1 that looks random but is not: the same game, month, tile and use always give the same one.
export function chance(state, index, use = 0) {
  let hash = (state.salt ?? 0) | 0;
  for (const part of [state.year, state.month, index, use]) {
    hash = Math.imul(hash ^ part, 0x5bd1e995);
    hash ^= hash >>> 15;
  }
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

export function neighbors(index) {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  const found = [];
  if (row > 0) found.push(index - COLS);
  if (col < COLS - 1) found.push(index + 1);
  if (row < ROWS - 1) found.push(index + COLS);
  if (col > 0) found.push(index - 1);
  return found;
}

// The tiles all around this one, corners too.
function surrounding(index) {
  const row = Math.floor(index / COLS);
  const besides = (i) => neighbors(i).filter((n) => Math.floor(n / COLS) === Math.floor(i / COLS));
  const middle = [index, row > 0 ? index - COLS : null, row < ROWS - 1 ? index + COLS : null].filter((i) => i !== null);
  return middle.flatMap((i) => [i, ...besides(i)]).filter((i) => i !== index);
}

// Months since the game began.
export const monthsPlayed = (state) => (state.year - START_YEAR) * MONTHS.length + state.month;

// Everything still being built is finished when the game ends, so a late build is never wasted.
export function isBuilt(state, tile) {
  return state.over || tile.ready === undefined || monthsPlayed(state) >= tile.ready;
}

// The type of building at work on this tile now, or null while a new one goes up.
// While it levels up, the old building keeps working.
export function working(state, tile) {
  if (!tile || isClosed(state, tile)) return null;
  return isBuilt(state, tile) ? tile.type : tile.from ?? null;
}

// The same city with everything finished and every park next to a factory withered, to preview what a build will do.
export function whenFinished(state) {
  return { ...state, tiles: state.tiles.map((tile) => tile && {
    type: tile.type, owner: tile.owner, ...(tile.block !== undefined && { block: tile.block }), ...(tile.withers === undefined ? {} : { withers: -Infinity }),
    ...(tile.lanes && { lanes: tile.lanes }), ...(tile.rail && { rail: true }), ...(tile.bags && { bags: tile.bags }), ...(tile.moved && { moved: tile.moved }), ...(tile.sad && { sad: tile.sad }), ...(tile.glad && { glad: tile.glad }),
    ...(tile.closedUntil && { closedUntil: tile.closedUntil }),
  }) };
}

// How much of a building is done, from 0 to 1. monthPart is how much of this month has gone by.
export function progress(state, tile, monthPart = 0) {
  if (isBuilt(state, tile)) return 1;
  return Math.max(0, (monthsPlayed(state) + monthPart - tile.start) / (tile.ready - tile.start));
}

// How far the plant or park here has withered, from 0 (healthy) to 1 (plants are gone, parks are bare).
export function wither(state, index, monthPart = 0) {
  const start = (state.tiles[index] ?? state.plants[index])?.withers;
  if (start === undefined) return 0;
  return Math.min(1, Math.max(0, (monthsPlayed(state) + monthPart - start) / WITHER_MONTHS));
}

// The kind of plant that can be seen here, or null.
export function plantAt(state, index) {
  return state.plants[index] && wither(state, index) < 1 ? state.plants[index].kind : null;
}

const isFactory = (tile) => kindOf(tile?.type) === 'factory';

// Whether a factory here would make any plants or parks wither that are still healthy.
export function harmsGreenery(state, index) {
  return surrounding(index).some((i) => {
    const green = isPark(state.tiles[i]) ? state.tiles[i] : state.plants[i];
    return green && green.withers === undefined;
  });
}

// The tiles and plants after `tiles[index]` changed. Whatever is built on plants replaces them. A factory makes
// the plants and parks around it wither. With no factory around, parks and the plants that are left recover.
export function spreadWither(state, changed, index, monthPart) {
  const tiles = changed.slice();
  const plants = state.plants.slice();
  const now = monthsPlayed(state) + monthPart;
  const nearFactory = (i) => surrounding(i).some((n) => isFactory(tiles[n]));
  if (tiles[index]) plants[index] = null;
  // A park starts to wither once it is ready, if a factory was there first.
  // One that levels up keeps withering from where it was.
  if (isPark(tiles[index]) && nearFactory(index)) {
    tiles[index] = { ...tiles[index], withers: state.tiles[index]?.withers ?? tiles[index].ready };
  }
  if (!isFactory(tiles[index]) && !isFactory(state.tiles[index])) return { tiles, plants };
  for (const i of surrounding(index)) {
    const park = isPark(tiles[i]);
    if (!park && (!plants[i] || wither(state, i, monthPart) === 1)) continue;
    const list = park ? tiles : plants;
    if (isFactory(tiles[index])) {
      // A park being levelled up is open already.
      list[i] = { withers: list[i].from ? now : Math.max(now, list[i].ready ?? 0), ...list[i] };
    } else if (!nearFactory(i)) {
      const { withers, ...healthy } = list[i];
      list[i] = healthy;
    }
  }
  return { tiles, plants };
}

// The tiles around this one where a building of this type changes homes.
// A water wheel, cafe and bakery only reach the tiles they touch; a bandstand, movie theater and water tower reach furthest.
export function reach(type, index, extra = 0) {
  const kind = kindOf(type);
  if (['waterwheel', 'cafe', 'bakery'].includes(kind)) return neighbors(index);
  if (['bandstand', 'cinema', 'watertower'].includes(kind)) return around(index, FAR_RANGE + extra);
  if (!['park', 'factory', ...CIVIC, 'windmill', 'fire', 'police', 'post'].includes(kind)) return [];
  return around(index, EFFECT_RANGE + extra);
}

// The reach of a building that belongs to this city: its services may reach farther.
export function reachOf(state, type, index, owner) {
  const kind = kindOf(type);
  const extra = bonus(state, owner, 'range', kind);
  const funded = PUBLIC.includes(kind) ? fundingOf(state, owner).range : null;
  return funded ? around(index, funded + extra) : reach(type, index, extra);
}

// The most any upgrade adds to a service's reach.
const WIDEST = Math.max(...Object.values(UPGRADES).flatMap(({ range }) => Object.values(range ?? {})));

// Every tile up to `range` steps away, corners too.
export function around(index, range) {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  const found = [];
  for (let r = Math.max(0, row - range); r <= Math.min(ROWS - 1, row + range); r++) {
    for (let c = Math.max(0, col - range); c <= Math.min(COLS - 1, col + range); c++) {
      if (r !== row || c !== col) found.push(r * COLS + c);
    }
  }
  return found;
}

// The working buildings of this kind that reach a tile: upgraded ones too, but no parks that have withered.
// The building's own city decides how far a service reaches.
function nearby(state, index, kind) {
  const service = PUBLIC.includes(kind);
  return (service ? around(index, FAR_RANGE + WIDEST) : reach(kind, index)).filter((n) => {
    const type = wither(state, n) < 1 && working(state, state.tiles[n]);
    return type && kindOf(type) === kind && (!service || reachOf(state, kind, n, state.tiles[n].owner).includes(index));
  });
}

export const countNearby = (state, index, kind) => nearby(state, index, kind).length;

// Factories whose smoke reaches this tile: a raised hill in between stops it.
export const smokeAt = (state, index) => nearby(state, index, 'factory').filter((n) => !hillBetween(state, n, index)).length;

// People added by the best parks, mills, cafes or bandstands in reach, up to a limit. Kinds given together share it.
function millBoost(state, index, ...kinds) {
  return best(kinds.flatMap((kind) => nearby(state, index, kind)).map((n) => {
    const type = working(state, state.tiles[n]);
    return BUILDINGS[type].boost + bonus(state, state.tiles[n].owner, 'boost', kindOf(type));
  }));
}

// Only the strongest few of one kind count.
const best = (amounts) => amounts.sort((a, b) => b - a).slice(0, MAX_EFFECTS).reduce((sum, amount) => sum + amount, 0);

// People the factories in reach take from a home. A city with Clean Factories has gentler ones.
function factoryHarm(state, index) {
  return best(reach('factory', index)
    .filter((n) => !hillBetween(state, n, index))
    .map((n) => state.tiles[n])
    .filter((tile) => kindOf(working(state, tile)) === 'factory')
    .map((tile) => (owns(state, tile.owner, 'clean') ? UPGRADES.clean.harm : HOME_SWING)));
}

export const isHome = (tile) => Boolean(tile && BUILDINGS[tile.type].people);

// How many people the home here has room for, also while it is still being built.
export function homeSize(state, index) {
  const tile = state.tiles[index];
  if (!isHome(tile)) return 0;
  // Buildings being joined are still the old ones.
  const type = tile.block !== undefined && !isBuilt(state, tile) ? tile.from : tile.type;
  const civic = CIVIC.reduce((sum, kind) => sum + Math.min(MAX_EFFECTS, countNearby(state, index, kind)), 0);
  // Each kind of service counts once, for the most it adds, and only SERVICE_MAX kinds count.
  const services = SERVICES.map((kind) => Math.max(0, ...nearby(state, index, kind)
    .map((n) => 1 + bonus(state, state.tiles[n].owner, 'boost', kind))))
    .sort((x, y) => y - x).slice(0, SERVICE_MAX).reduce((sum, amount) => sum + amount, 0);
  const size = Math.max(0, BUILDINGS[type].people + bonus(state, tile.owner, 'people', kindOf(type))
    + millBoost(state, index, 'park') - factoryHarm(state, index)
    + civic * CIVIC_BOOST + millBoost(state, index, 'windmill') + millBoost(state, index, 'waterwheel')
    + millBoost(state, index, 'cafe', 'bakery') + millBoost(state, index, 'bandstand', 'cinema') + services);
  // With Moving homes, a family may have moved out of an unhappy home, or one more into a happy one.
  if (hasExtra(state, 'moving')) return Math.max(0, size + (tile.moved ?? 0));
  // Without Moving homes, a high tax leaves room for one person less, but never an empty home.
  return size > 1 ? size - taxOf(state, tile.owner).fewer : size;
}

export function residents(state, index) {
  const tile = state.tiles[index];
  return isHome(tile) && !isClosed(state, tile) && (tile.block !== undefined || isBuilt(state, tile)) ? homeSize(state, index) : 0;
}

// Adds up the working buildings of this kind. Some upgraded ones count as more than one.
function output(state, kind, matches = () => true) {
  return state.tiles.reduce((sum, tile, index) => {
    const type = working(state, tile);
    return type && kindOf(type) === kind && matches(tile, index) ? sum + (BUILDINGS[type].output ?? 1) : sum;
  }, 0);
}

// How many trees that still stand are close enough for a lumber mill here.
export const treesNear = (state, index) => around(index, EFFECT_RANGE)
  .filter((n) => ['trees', 'pines'].includes(state.plants[n]?.kind) && isBuilt(state, state.plants[n]) && wither(state, n) < 1).length;

// Working coal and iron mines on the whole map (a deep mine counts as 2), and how many of this player's factories get both.
// Cities share what they mine: each pair of mines supplies one factory in every city.
export function supply(state, player) {
  const coal = output(state, 'mine', (_, index) => state.land[index] === 'coal');
  const iron = output(state, 'mine', (_, index) => state.land[index] === 'iron');
  const factories = output(state, 'factory', (tile) => tile.owner === player);
  return { coal, iron, supplied: Math.min(coal, iron, factories) };
}

// True when one more factory for this player would get both coal and iron, and so earn the supply bonus.
export function nextFactorySupplied(state, player) {
  const { coal, iron } = supply(state, player);
  return Math.min(coal, iron) > output(state, 'factory', (tile) => tile.owner === player);
}

// Working farms on the whole map (a greenhouse farm counts as 2), and what this player's mills earn a year by grinding their wheat.
// Cities share the wheat: every mill grinds for every farm, whoever owns them.
export function grinding(state, player) {
  const farms = output(state, 'farm');
  const mills = state.tiles
    .filter((tile) => tile?.owner === player && MILLS.includes(kindOf(working(state, tile)))).length;
  return { farms, mills, income: farms * mills * grindPay(state, player) };
}

// Better paid jobs fill up first.
const WORKPLACES = Object.values(BUILDINGS).filter(({ jobs }) => jobs).sort((a, b) => b.pay - a.pay);

// The last tally of each map. Paying a month, checking levels and drawing the cards all ask about the same city.
const tallies = new WeakMap();

// Everything income and score are made of, as labelled parts. Yearly income is the sum of the money parts, points the sum of the score parts.
// Everything besides the tiles and the land that can change what a city earns. Kept in one place for the cache below.
export function tallyKey(state) {
  return `${state.year}:${state.month}:${state.over}:${state.upgrades.join(';')}:${JSON.stringify(state.extras ?? {})}:${JSON.stringify(state.budget ?? '')}:${JSON.stringify(state.deals ?? '')}:${JSON.stringify(state.weather ?? '')}`;
}

export function incomeBreakdown(state, player) {
  const when = tallyKey(state);
  let last = tallies.get(state.tiles);
  const parts = [state.land, state.plants, state.mountains, state.terrain, state.lines];
  if (last?.when !== when || parts.some((part, i) => part !== last.parts[i])) tallies.set(state.tiles, last = { when, parts, players: [] });
  return (last.players[player] ??= tally(state, player));
}

function tally(state, player) {
  let people = 0;
  const ev = currentEvent(state);
  const open = new Map(WORKPLACES.map((building) => [building, 0]));
  let eventBonus = 0;
  let services = 0;
  let darkPeople = 0;
  const darkJobs = new Map();
  const dryJobs = new Map(); // Farms without water, unless they are already dark.
  state.tiles.forEach((tile, index) => {
    const type = working(state, tile);
    if (!type || tile.owner !== player) return;
    people += residents(state, index);
    if (PUBLIC.includes(kindOf(type))) services++;
    const building = BUILDINGS[type];
    if (building.jobs) open.set(building, open.get(building) + jobsOf(state, type, player));
    if (unpowered(state, index)) {
      darkPeople += residents(state, index);
      if (building.jobs) darkJobs.set(building, (darkJobs.get(building) ?? 0) + jobsOf(state, type, player));
    } else if (kindOf(type) === 'farm' && unwatered(state, index)) {
      dryJobs.set(building, (dryJobs.get(building) ?? 0) + jobsOf(state, type, player));
    }
    if (ev && kindOf(type) === ev.target) eventBonus += ev.bonus;
  });
  let jobs = 0;
  let workers = 0;
  const pay = new Map();
  let darkPay = 0;
  let dryPay = 0;
  for (const [building, count] of open) {
    const hired = Math.min(people - workers, count);
    jobs += count;
    workers += hired;
    if (hired) pay.set(building.name, (pay.get(building.name) ?? 0) + hired * building.pay);
    if (hired) darkPay += hired * building.pay * ((darkJobs.get(building) ?? 0) / count);
    if (hired) dryPay += hired * building.pay * ((dryJobs.get(building) ?? 0) / count);
  }
  const tax = taxOf(state, player);
  const funding = fundingOf(state, player);
  const money = [{ label: tax === TAX.normal ? 'Taxes from homes' : `Taxes from homes (${tax.name.toLowerCase()} tax)`, amount: Math.floor(people * tax.perPerson) }];
  for (const [name, amount] of pay) money.push({ label: `Pay from ${name} jobs`, amount });
  money.push(
    { label: 'Mine bonus', amount: supply(state, player).supplied * supplyBonus(state, player) },
    { label: 'Grinding wheat', amount: grinding(state, player).income },
    { label: ev ? ev.title : 'Event bonus', amount: eventBonus },
    { label: funding.yearly > 0 ? 'Saved on services' : 'Full service funding', amount: services * funding.yearly },
  );
  money.push({ label: 'Trade with neighbors', amount: tradePay(state, player) });
  // A building without power pays half.
  money.push({ label: 'Buildings without power', amount: -Math.floor((darkPeople * tax.perPerson + darkPay) / 2) });
  if (hasExtra(state, 'water')) money.push({ label: 'Farms without water', amount: -Math.floor(dryPay / 2) });
  if (hasExtra(state, 'rushhour')) {
    // Never more than the jobs pay.
    const paid = [...pay.values()].reduce((sum, amount) => sum + amount, 0);
    money.push({ label: 'Late from traffic jams', amount: -Math.min(lateCost(state, player), paid - Math.floor(darkPay / 2) - Math.floor(dryPay / 2)) });
  }
  const score = [
    { label: 'People x10', amount: people * 10 },
    { label: 'Workers x5', amount: workers * 5 },
  ];
  return {
    people, jobs, workers,
    money: money.filter(({ amount }) => amount),
    score: score.filter(({ amount }) => amount),
    income: money.reduce((sum, { amount }) => sum + amount, 0),
    points: score.reduce((sum, { amount }) => sum + amount, 0),
  };
}

export function stats(state, player) {
  const { people, jobs, workers, income, points } = incomeBreakdown(state, player);
  return { people, jobs, workers, income, score: points };
}

// owned: the upgrades of the city that pays.
export function costOf(tool, owned = []) {
  if (tool === 'clear') return CLEAR_COST;
  if (tool === 'levelup') return LEVEL_UP_COST;
  if (ZONE_TOOLS[tool]) return ZONE_TOOLS[tool].cost;
  if (tool === 'avenue') return AVENUE.cost;
  if (tool === 'powerline') return LINE.cost;
  const upgrade = owned.find((id) => UPGRADES[id].costs?.[tool] !== undefined);
  const cost = upgrade ? UPGRADES[upgrade].costs[tool] : BUILDINGS[tool].cost;
  if (SHARED.includes(tool)) return cost;
  const off = owned.reduce((sum, id) => sum + (UPGRADES[id].off ?? 0) + (UPGRADES[id].offKind?.[tool] ?? 0), 0);
  return off ? Math.max(10, cost - off) : cost;
}

// Night Crew adds a build, and the last one of the turn costs double.
const atNight = (state) => state.buildsLeft === 1 && owns(state, state.current, 'night');

// The Bulldozer takes a power line first, unless a building stands there.
export const lineOnTop = (state, index) => Boolean(state.lines?.[index]) && (!state.tiles[index] || state.tiles[index].type === 'road');

// What the Bulldozer charges on this tile.
function clearCost(state, index) {
  if (state.mountains[index]) return MOUNTAINS.cost;
  if (lineOnTop(state, index)) return LINE.cost;
  if (!state.tiles[index] && zoneAt(state, index)) return 0; // Taking a zone away is free.
  if (!SHARED.includes(state.tiles[index]?.type)) return CLEAR_COST * blockOf(state, index).length;
  return isWaterIn(state, index) ? BRIDGE_CLEAR_COST : ROAD_CLEAR_COST;
}

// What the current player pays for this tool now. The Bulldozer's price depends on the tile.
export function priceOf(state, tool, index) {
  if (LAND_TOOLS[tool]) return LAND_TOOLS[tool].cost;
  if (tool === 'clear' && index !== undefined) return clearCost(state, index);
  if (tool === 'rail' && index !== undefined && isWaterIn(state, index)) return RAIL_WATER_COST;
  const cost = tool === 'levelup' && index !== undefined
    ? levelUpCost(state.tiles[index]?.type)
    : costOf(tool, state.upgrades[state.current]);
  return cost * (usesBuild(tool) && atNight(state) ? 2 : 1);
}

export function canAfford(state, tool, index) {
  return state.money[state.current] >= priceOf(state, tool, index);
}

// How much more money the current player needs to buy this tool (0 when they can already).
export function moneyShort(state, tool) {
  return Math.max(0, priceOf(state, tool) - state.money[state.current]);
}

// Every building keeps a road beside it. The type of a building (of either city, finished or not)
// that has no other road than this one, or null when the road can go.
export function roadIsNeeded(state, index) {
  const isRoad = (n) => state.tiles[n]?.type === 'road';
  const stuck = neighbors(index).find((n) => state.tiles[n] && !isRoad(n)
    && !blockOf(state, n).some((part) => neighbors(part).some((m) => m !== index && isRoad(m))));
  return stuck === undefined ? null : state.tiles[stuck].type;
}

// Why the current player can't buy this upgrade, or null if they can.
// What the next step of this upgrade costs the current player.
export function upgradePrice(state, id) {
  const { cost, prices } = UPGRADES[id];
  return prices ? prices[Math.min(stepsOf(state, state.current, id), prices.length - 1)] : cost;
}

// Has the current player got all there is of this upgrade?
export function upgradeOwned(state, id) {
  return stepsOf(state, state.current, id) >= (UPGRADES[id].prices?.length ?? 1);
}

// The other half of a fork, if this city has picked it.
export function upgradeRival(state, id) {
  const { fork } = UPGRADES[id];
  return (fork && state.upgrades[state.current].find((other) => other !== id && UPGRADES[other].fork === fork)) || null;
}

export function upgradeProblem(state, id) {
  if (state.over) return 'The game is over.';
  const { name, level, endless } = UPGRADES[id];
  if (upgradeOwned(state, id)) return `You already have ${name}.`;
  const rival = upgradeRival(state, id);
  if (rival) return `You picked ${UPGRADES[rival].name}, so ${name} is closed for this game.`;
  if (endless && !state.endless) return `${name} is only for a game with no last year.`;
  if (cityLevel(state, state.current) < level) {
    return `${name} unlocks at city level ${level}, when ${CITY_LEVELS[level - 1]} people live in your city.`;
  }
  const price = upgradePrice(state, id);
  if (state.money[state.current] < price) return `You need $${price} for ${name}.`;
  return null;
}

export function buyUpgrade(state, id) {
  const reason = upgradeProblem(state, id);
  if (reason) return { ok: false, reason };
  const money = state.money.slice();
  money[state.current] -= upgradePrice(state, id);
  const upgrades = state.upgrades.slice();
  upgrades[state.current] = [...upgrades[state.current], id];
  // An extra build is there right away.
  return { ok: true, state: { ...state, money, upgrades, buildsLeft: state.buildsLeft + (UPGRADES[id].builds ?? 0) } };
}

// The level of a player's city, from 1 up to CITY_LEVELS.length.
// A city never loses a level: refreshLevels raises state.levels when the people grow, and this just reads it.
export function cityLevel(state, player) {
  return state.allUnlocked ? CITY_LEVELS.length : state.levels[player];
}

// Works out each city's level from its people (one scan of the map per city), keeping the best so far.
export function refreshLevels(state) {
  const levels = state.levels.map((best, player) => {
    const { people } = stats(state, player);
    return Math.max(best, CITY_LEVELS.filter((needed) => people >= needed).length);
  });
  return levels.every((level, player) => level === state.levels[player]) ? state : { ...state, levels };
}

// Why a player can't use this tool yet because their city is too small, or null.
export function lockedReason(state, tool, player = state.current) {
  const need = unlockLevel(tool);
  if (cityLevel(state, player) >= need) return null;
  const name = tool === 'levelup' ? 'Level Up' : BUILDINGS[tool].name;
  return `${name} unlocks at city level ${need}, when ${CITY_LEVELS[need - 1]} people live in your city.`;
}

// Simple R/C/I demand levels (0-100) showing what a city needs most, counting what is still being built.
export function demand(state, player) {
  const { people, jobs } = stats(whenFinished(state), player);
  let shops = 0;
  let factories = 0;
  state.tiles.forEach((tile) => {
    if (tile?.owner !== player) return;
    if (['shop', 'cafe', 'bakery'].includes(kindOf(tile.type))) shops++;
    if (kindOf(tile.type) === 'factory') factories++;
  });
  const clamp = (n) => Math.max(15, Math.min(100, Math.round(n)));
  if (people === 0 && jobs === 0) return { homes: 85, shops: 45, factories: 40 };
  const gap = jobs - people;
  const homes = clamp(55 + gap * 8);
  const shopsNeed = clamp(55 - gap * 7 + (factories - shops) * 14);
  const factoriesNeed = clamp(50 - gap * 7 + (shops - factories) * 12);
  return { homes, shops: shopsNeed, factories: factoriesNeed };
}

// Why this move is not allowed, or null if it is fine.
export function problemWith(state, tool, index) {
  if (state.over) return 'The game is over.';
  if (state.mountains[index]) {
    const hill = state.mountains[index].hill;
    if (tool !== 'clear') return `A ${hill ? 'hill' : 'mountain'} is in the way. The Bulldozer can ${hill ? 'level' : 'demolish'} it for $${MOUNTAINS.cost}.`;
    if (state.money[state.current] < MOUNTAINS.cost) return `${hill ? 'Leveling a hill' : 'Demolishing a mountain'} costs $${MOUNTAINS.cost}.`;
    return null; // Fine without builds left, because it does not use one.
  }
  if (state.buildsLeft < 1 && usesBuild(tool)) return 'No builds left. You get more next year. Roads are still fine.';
  if (tool === 'avenue') {
    const tile = state.tiles[index];
    if (tile?.type !== 'road') return 'Pick a road to widen.';
    if (tile.lanes === 2) return 'This road is already an avenue.';
    if (isWaterIn(state, index)) return 'A bridge is too narrow for an avenue. Pick a road on land.';
    if (!canAfford(state, tool)) return `You need $${priceOf(state, tool)} for that.`;
    return null;
  }
  const tile = state.tiles[index];

  if (ZONE_TOOLS[tool]) return zoneProblem(state, tool, index);
  const zone = !tile && zoneAt(state, index);
  if (zone && zone.owner !== state.current) return 'That spot is zoned for the other city.';
  if (zone && tool === 'clear' && !lineOnTop(state, index)) return null;

  if ((tool === 'powerline' || tool === 'solarfield') && !hasExtra(state, 'power')) return 'That is part of the Power and lights challenge.';
  if ((tool === 'pump' || tool === 'waterworks') && !hasExtra(state, 'water')) return 'That is part of the Water and pipes challenge.';
  if ((tool === 'recycling' || tool === 'compost') && !hasExtra(state, 'garbage')) return 'That is part of the Clean streets challenge.';
  if (tool === 'powerline') {
    if (state.lines?.[index]) return 'There is a power line here already.';
    if (isWaterIn(state, index)) return 'Power lines need dry land.';
    if (tile && tile.type !== 'road') return 'That spot is taken. Power lines go on empty land or over roads.';
    return canAfford(state, tool) ? null : `You need $${LINE.cost} for that.`;
  }
  if (tool === 'clear' && lineOnTop(state, index)) return canAfford(state, tool, index) ? null : `Clearing this costs $${LINE.cost}.`;
  if (state.lines?.[index] && (tool === 'pond' || tool === 'hill' || (BUILDINGS[tool] && tool !== 'road'))) return 'A power line is here. The Bulldozer takes it down.';

  if (LAND_TOOLS[tool]) {
    const problem = landProblem(state, tool, index, (type) => BUILDINGS[type].riverside);
    if (problem) return problem;
    const { cost } = LAND_TOOLS[tool];
    return state.money[state.current] < cost ? `This costs $${cost}.` : null;
  }

  // A road or highway beside a level crossing, on the track's side, would make a junction of it.
  if ((tool === 'road' || tool === 'highway') && !tile && neighbors(index).some((n) => state.tiles[n]?.rail
    && roadRunsDown(state.tiles, n) === (Math.abs(n - index) !== COLS))) return 'A level crossing needs a straight road. Try another spot.';
  if (tool === 'rail' || tool === 'highway') {
    if (tool === 'rail' && tile?.type === 'road' && !tile.rail) {
      if (isWaterIn(state, index)) return 'A bridge is too narrow for a level crossing. Cross on land.';
      const col = index % COLS;
      const down = isRoad(state.tiles[index - COLS]) || isRoad(state.tiles[index + COLS]);
      const across = (col > 0 && isRoad(state.tiles[index - 1])) || (col < COLS - 1 && isRoad(state.tiles[index + 1]));
      if (down === across) return 'Track can only cross a straight road.';
    } else {
      if (tool === 'rail' && hasTrack(tile)) return 'There is track here already.';
      if (tile) return 'That spot is taken.';
      if (tool === 'highway' && isWaterIn(state, index)) return 'A highway needs dry land.';
      if (state.land[index]) return LAND[state.land[index]].hint;
    }
    return canAfford(state, tool, index) ? null : `You need $${priceOf(state, tool, index)} for that.`;
  }

  if (tool === 'clear') {
    if (!tile) return 'There is nothing to clear here.';
    if (tile.rail) {
      // Only the track comes off a level crossing.
    } else if (tile.type === 'road') {
      const needs = roadIsNeeded(state, index);
      if (needs) return `The ${BUILDINGS[needs].name.toLowerCase()} needs this road. Build another road beside it first.`;
      if (state.tiles.filter((other) => other?.type === 'road').length === 1) return 'This is the last road on the map, so it stays.';
    } else if (!SHARED.includes(tile.type) && tile.owner !== state.current) return 'That belongs to the other player.';
    if (!canAfford(state, tool, index)) return `Clearing this costs $${priceOf(state, tool, index)}.`;
    return null;
  }

  if (tool === 'levelup') {
    const locked = lockedReason(state, tool);
    if (locked) return locked;
    if (BUILDINGS[tile?.type]?.joins) return 'This is as big as it gets.';
    if (!NEXT_LEVEL[kindOf(tile?.type)]) return 'Only a windmill, water wheel, mine, farm, shop, park or factory can level up.';
    if (tile.owner !== state.current) return 'That belongs to the other player.';
    if (!isBuilt(state, tile)) return 'Wait until this is finished.';
    if (isClosed(state, tile)) return 'This is closed for repairs. Repair it first, or wait.';
    if (!NEXT_LEVEL[tile.type]) return 'This is already at the top level.';
    // Levels 3 and 4 open later than the first level up.
    if (levelOf(tile.type) >= 2 && cityLevel(state, state.current) < 4) return 'This level up opens at city level 4.';
    if (!canAfford(state, tool, index)) return `Leveling up costs $${priceOf(state, tool, index)}.`;
    return null;
  }

  const building = BUILDINGS[tool];
  if (!building || building.from || building.joins) return 'Pick something to build first.';
  const locked = lockedReason(state, tool);
  if (locked) return locked;
  if (building.once && state.tiles.some((other) => other?.type === tool && other.owner === state.current)) return `Your city has its ${building.name} already.`;
  if (tile) return 'That spot is taken.';
  if (building.riverside && !isRiverside(index, state.map, state.terrain)) return building.riversideHint;
  if (isWaterIn(state, index) && tool !== 'road') return 'Build a road here for a bridge.';
  const kind = state.land[index];
  if (building.on && !building.on.includes(kind)) {
    return tool === 'farm' ? 'Farms go on crops.' : 'Mines go on coal or iron.';
  }
  if (kind && !building.on) return LAND[kind].hint;
  // A new road may also lead on from the end of a highway.
  const leadsOn = (n) => state.tiles[n]?.type === 'road' || (tool === 'road' && state.tiles[n]?.type === 'highway' && joined(state.tiles.with(index, { type: 'road' }), index, n));
  if (!neighbors(index).some(leadsOn)) {
    return building.on ? 'Build a road to this patch first.' : 'Build next to a road.';
  }
  if (tool === 'halt' && !neighbors(index).some((n) => hasTrack(state.tiles[n]))) return 'Build next to a track too.';
  if (tool === 'busstop' && stopTooClose(state, index)) return `Bus stops stand at least ${STOP_GAP} steps apart. Try a little farther along.`;
  if (building.trees && treesNear(state, index) < building.trees) return `A ${building.name} needs ${building.trees} trees within ${EFFECT_RANGE} tiles. Here: ${treesNear(state, index)}.`;
  if (!canAfford(state, tool)) return `You need $${priceOf(state, tool)} for that.`;
  return null;
}

const SEASON_TIPS = [
  'Winter: a quiet month. Plan roads for the spring.', 'Winter: save a little money for new homes.',
  'Spring: the best time to start a new farm.', 'Spring: parks and trees look their best now.',
  'Spring: shops do well when homes are close by.', 'Summer: warm days. Keep homes and jobs in balance.',
  'Summer: a library or school helps your city grow.', 'Summer: wheat is almost ready for the windmill.',
  'Autumn: harvest time. Farms and windmills pay well.', 'Autumn: upgrade a house to fit more people.',
  'Autumn: check that every home has a job nearby.', 'Winter is coming: spend your builds before the year ends.',
];

// A short, current hint for the status line, picked from the city's state: jobs first, then the next level, then the season.
// Pure, so the same state always gives the same words.
export function statusTip(state, player = state.current) {
  const { people, jobs } = stats(state, player);
  const level = cityLevel(state, player);
  if (people > 0 && jobs === 0) return 'Jobs: 0. Homes need work nearby. Build a shop, farm or factory.';
  if (people > 0 && people > jobs + 4) return `${people - jobs} people have no job. A shop, farm or factory by the road gives them work.`;
  if (level < CITY_LEVELS.length && people >= CITY_LEVELS[level] - 5) {
    const left = CITY_LEVELS[level] - people;
    return `Only ${left} more ${left === 1 ? 'person' : 'people'} to reach city level ${level + 1}!`;
  }
  if (people === 0) return 'Build a house beside the road to start your city.';
  return SEASON_TIPS[state.month % MONTHS.length];
}

// Fun town-newspaper milestones unlocked by a player's city.
export function milestones(state, player) {
  const { people } = stats(state, player);
  const open = state.tiles.filter((t) => t?.owner === player).map((t) => working(state, t)).filter(Boolean);
  const has = (kind) => open.some((type) => kindOf(type) === kind);
  const found = [];
  if (!state.allUnlocked) {
    for (let n = 2; n <= cityLevel(state, player); n++) {
      const opens = Object.keys(UNLOCKS).filter((id) => UNLOCKS[id] === n).map((id) => (id === 'levelup' ? 'Level Up' : BUILDINGS[id].name));
      found.push({ id: `citylevel${n}`, text: `Level ${n}! New: ${opens.join(', ')}.` });
    }
  }
  if (people >= 10) found.push({ id: 'pop10', text: 'Town News: 10 people live in the city!' });
  if (people >= 25) found.push({ id: 'pop25', text: 'Town News: 25 residents! The town is buzzing.' });
  // With no last year, a lone city has bigger goals to grow towards after the stars.
  if (state.endless && state.mode === 'solo') {
    for (const goal of ENDLESS_GOALS) {
      if (people >= goal) found.push({ id: `pop${goal}`, text: `Town News: ${goal} people now call your city home!` });
    }
  }
  if (has('shop')) found.push({ id: 'shop', text: 'Town News: First shop opened for business!' });
  if (has('cafe')) found.push({ id: 'cafe', text: 'Town News: The new cafe pours its first cup of cocoa!' });
  if (has('bakery')) found.push({ id: 'bakery', text: 'Town News: The new bakery smells of fresh bread!' });
  if (has('fire')) found.push({ id: 'fire', text: 'Town News: The fire station polishes its shiny new engine!' });
  if (has('police')) found.push({ id: 'police', text: 'Town News: The police station opens. Officers wave hello!' });
  if (has('post')) found.push({ id: 'post', text: 'Town News: The first letters arrive at the post office!' });
  if (has('watertower')) found.push({ id: 'watertower', text: 'Town News: The water tower is full to the top!' });
  if (has('cinema')) found.push({ id: 'cinema', text: 'Town News: The movie theater shows its first film!' });
  if (has('dock')) found.push({ id: 'dock', text: 'Town News: The first boat ties up at the dock!' });
  if (has('station')) found.push({ id: 'station', text: 'Town News: All aboard! The first train rolls in!' });
  if (has('bandstand')) found.push({ id: 'bandstand', text: 'Town News: The band plays its first tune!' });
  if (has('lumbermill')) found.push({ id: 'lumbermill', text: 'Town News: The lumber mill cuts its first planks!' });
  if (has('school')) found.push({ id: 'school', text: 'Town News: First school welcomed students!' });
  if (has('library')) found.push({ id: 'library', text: 'Town News: The new library lends its first book!' });
  if (has('townhall')) found.push({ id: 'townhall', text: 'Town News: The Town Hall clock strikes for the first time!' });
  if (has('clinic')) found.push({ id: 'clinic', text: 'Town News: The clinic opens its doors to keep everyone well!' });
  if (has('windmill')) found.push({ id: 'windmill', text: 'Town News: Clean windmill power is online!' });
  if (has('waterwheel')) found.push({ id: 'waterwheel', text: 'Town News: Hydro power from the river is online!' });
  if (open.some((type) => BUILDINGS[type].from)) found.push({ id: 'levelup', text: 'Town News: The first building has leveled up!' });
  if (grinding(state, player).income) found.push({ id: 'wheat', text: 'Town News: The first wheat is ground into flour!' });
  if (state.tiles.some((t, i) => t?.type === 'road' && isWaterIn(state, i) && i !== MAIN_ROAD * COLS + RIVER_COL)) {
    found.push({ id: 'bridge', text: 'Town News: A new bridge crosses the river!' });
  }
  return found;
}

// Turns a mountain into empty land. found is the ore that was inside, or null.
function demolish(state, index) {
  const found = ORES[state.mountains[index].ore] ?? null;
  const mountains = state.mountains.slice();
  mountains[index] = null;
  const money = state.money.slice();
  money[state.current] += (found?.worth ?? 0) - MOUNTAINS.cost;
  return { ok: true, state: { ...state, mountains, money }, found };
}

// monthPart is how much of this month has gone by, from 0 to 1.
export function act(state, tool, index, monthPart = 0) {
  const reason = problemWith(state, tool, index);
  if (reason) return { ok: false, reason };
  if (state.mountains[index]) return demolish(state, index);
  if (ZONE_TOOLS[tool]) {
    const zones = state.zones?.slice() ?? Array(COLS * ROWS).fill(null);
    zones[index] = { kind: ZONE_TOOLS[tool].kind, owner: state.current };
    const money = state.money.slice();
    money[state.current] -= ZONE_TOOLS[tool].cost;
    return { ok: true, state: { ...state, zones, money } };
  }
  // Anything that takes the spot takes its zone away too. Trees and filling leave it.
  if (zoneAt(state, index) && !['trees', 'fill'].includes(tool)) {
    const zones = state.zones.slice();
    zones[index] = null;
    if (tool === 'clear' && !state.tiles[index] && !lineOnTop(state, index)) return { ok: true, state: { ...state, zones } };
    state = { ...state, zones };
  }
  if (LAND_TOOLS[tool]) {
    const money = state.money.slice();
    money[state.current] -= LAND_TOOLS[tool].cost;
    const now = monthsPlayed(state) + monthPart;
    const nearFactory = surrounding(index).some((i) => isFactory(state.tiles[i]));
    return { ok: true, state: { ...state, ...landChange(state, tool, index, now, nearFactory), money } };
  }
  if (tool === 'powerline' || (tool === 'clear' && lineOnTop(state, index))) {
    const lines = state.lines?.slice() ?? Array(COLS * ROWS).fill(null);
    lines[index] = tool === 'powerline' ? true : null;
    const money = state.money.slice();
    money[state.current] -= LINE.cost;
    return { ok: true, state: { ...state, lines, money } };
  }
  const clearing = tool === 'clear';
  const tiles = state.tiles.slice();
  if (tool === 'avenue') {
    tiles[index] = { ...tiles[index], lanes: 2 };
    const money = state.money.slice();
    money[state.current] -= priceOf(state, tool);
    return { ok: true, state: { ...state, tiles, money } };
  }
  // Track over a road makes a level crossing, and the Bulldozer takes the track off again.
  if ((tool === 'rail' && tiles[index]) || (clearing && tiles[index]?.rail)) {
    const { rail, ...road } = tiles[index];
    tiles[index] = clearing ? road : { ...road, rail: true };
    const money = state.money.slice();
    money[state.current] -= priceOf(state, tool, index);
    return { ok: true, state: { ...state, tiles, money } };
  }
  // A joined building goes all at once.
  if (clearing) for (const part of blockOf(state, index)) tiles[part] = null;
  const from = tool === 'levelup' ? state.tiles[index].type : null;
  const type = from ? NEXT_LEVEL[from] : tool;
  if (!clearing) tiles[index] = { type, owner: SHARED.includes(tool) ? null : state.current };
  if (from) tiles[index].from = from;
  const months = BUILDINGS[type] && monthsOf(state, type);
  if (months) {
    // Buildings open on the first of a month, so the month they start in counts as one.
    const now = monthsPlayed(state);
    tiles[index].start = now + monthPart;
    tiles[index].ready = now + months;
  }
  const money = state.money.slice();
  money[state.current] -= priceOf(state, tool, index);
  return { ok: true, state: { ...state, ...spreadWither(state, tiles, index, monthPart), money, buildsLeft: state.buildsLeft - (usesBuild(tool) ? 1 : 0) } };
}

// Players share each year equally: a solo turn is 12 months, a 2 player turn is 6.
const turnLength = (mode) => MONTHS.length / MODES[mode].players;

// Months until the current turn ends, counting the one being played.
export function monthsLeft(state) {
  return turnLength(state.mode) * (state.current + 1) - state.month;
}

// Every city gets a twelfth of its yearly income each month, also while the other player builds.
function payMonth(state) {
  const owed = state.change.map((change, player) => change + stats(state, player).income);
  return {
    ...state,
    money: state.money.map((money, player) => Math.max(0, money + Math.floor(owed[player] / MONTHS.length))),
    change: owed.map((twelfths) => ((twelfths % MONTHS.length) + MONTHS.length) % MONTHS.length),
  };
}

// How many people had no job this month, for each city. Next month's moods read it.
const noteJobs = (state) => ({
  ...state,
  lastJobs: state.money.map((_, player) => {
    const { people, jobs } = stats(state, player);
    return Math.max(0, people - jobs);
  }),
});

export function advanceMonth(state) {
  if (state.over) return state;
  const paid = collect(noteJobs(refreshLevels(moveMonth(payMonth(state)))));
  return surpriseMonth(growZones(monthsLeft(paid) > 1 ? { ...paid, month: paid.month + 1 } : endTurn(paid)));
}

export function endTurn(before) {
  if (before.over) return before;
  // A loan is paid at the end of its own city's turn, so both players get the same time for it.
  const state = payLoan(before, before.current);
  const { players } = MODES[state.mode];
  const years = yearsOf(state);
  const current = (state.current + 1) % players;
  const year = current === 0 ? state.year + 1 : state.year;
  // A game only ends when a year does, so both players have had the same number of turns.
  if (current === 0 && (state.finishing || (!state.endless && year >= START_YEAR + years))) {
    return { ...settleLoans(state), buildsLeft: 0, over: true };
  }
  const month = current * turnLength(state.mode);
  return { ...state, current, year, month, buildsLeft: buildsPerTurn(state, current) };
}

// Asks an endless 2 player game to end after Red's turn.
export function finishGame(state) {
  if (state.over || !state.endless || state.mode !== 'duo') return state;
  return { ...state, finishing: true };
}

// Carries on with a finished game, with no last year. The stars or the winner stay in `record`,
// the next year starts in January, and what was still being built when the game ended stays finished.
export function keepPlaying(state) {
  if (!state.over) return state;
  const { weather, ...calm } = state;
  const tiles = state.tiles.map((tile) => {
    if (tile?.ready === undefined && tile?.closedUntil === undefined) return tile;
    const { start, ready, from, closedUntil, ...done } = tile;
    return done;
  });
  const { stars, winner } = result(state);
  return refreshLevels({
    ...calm, tiles, over: false, endless: true, finishing: false,
    record: state.record ?? (state.mode === 'solo' ? { stars } : { winner }),
    year: state.year + 1, month: 0, current: 0, buildsLeft: buildsPerTurn(state, 0),
  });
}

export function result(state) {
  const scores = state.money.map((_, player) => stats(state, player).score);
  // A scenario gives one star for each goal, not for points.
  if (state.scenario) return { scores, stars: goalsOf(state).filter(({ done }) => done).length };
  if (state.mode === 'solo') {
    return { scores, stars: starGoals(state).filter((goal) => scores[0] >= goal).length };
  }
  const winner = scores[0] === scores[1] ? null : scores[0] > scores[1] ? 0 : 1;
  return { scores, winner };
}

export const MAP_SEEDS = [
  { id: 'random', label: 'Random', seed: null },
  { id: 'valley', label: 'Twin Valley', seed: 279 },
  { id: 'creek', label: 'Quiet Creek', seed: 338 },
  { id: 'crossing', label: 'Busy Crossing', seed: 338 },
];

export const EVENTS = [
  { id: 'festival', title: 'Sunny Festival', target: 'shop', bonus: 20, text: 'Sunny Festival! Every shop earns +$20/yr.' },
  { id: 'harvest', title: 'Bumper Harvest', target: 'farm', bonus: 20, text: 'Bumper Harvest! Every farm earns +$20/yr.' },
  { id: 'windy', title: 'Windy Year', target: 'windmill', bonus: 20, text: 'Windy Year! Every windmill earns +$20/yr.' },
];

// Friendly seasonal event every 3rd year starting in Year 2 (1901).
export function currentEvent(state) {
  const offset = state.year - START_YEAR;
  if (offset < 1 || (offset - 1) % 3 !== 0) return null;
  return EVENTS[Math.floor((offset - 1) / 3) % EVENTS.length];
}

export const UPGRADE_COST = BUILDINGS.apartment.cost - BUILDINGS.house.cost;
export const houseUpgradePrice = (state) => UPGRADE_COST * (atNight(state) ? 2 : 1);

export function upgradeHouse(state, index, monthPart = 0) {
  if (state.over) return { ok: false, reason: 'The game is over.' };
  if (state.buildsLeft < 1) return { ok: false, reason: 'No builds left this turn.' };
  const tile = state.tiles[index];
  if (!tile || tile.type !== 'house' || !isBuilt(state, tile) || isClosed(state, tile)) {
    return { ok: false, reason: 'Only a finished house can upgrade.' };
  }
  if (tile.owner !== state.current) return { ok: false, reason: 'That belongs to the other player.' };
  const price = houseUpgradePrice(state);
  if (state.money[state.current] < price) return { ok: false, reason: `Upgrading costs $${price}.` };
  const tiles = state.tiles.slice();
  const now = monthsPlayed(state);
  const extraMonths = quicker(state, state.current, Math.max(1, BUILDINGS.apartment.months - BUILDINGS.house.months));
  // The family stays through the works, so its mood counters and bags come along.
  tiles[index] = {
    type: 'apartment', owner: state.current, start: now + monthPart, ready: now + extraMonths,
    ...(tile.moved && { moved: tile.moved }), ...(tile.sad && { sad: tile.sad }), ...(tile.glad && { glad: tile.glad }), ...(tile.bags && { bags: tile.bags }),
  };
  const money = state.money.slice();
  money[state.current] -= price;
  return { ok: true, state: { ...state, tiles, money, buildsLeft: state.buildsLeft - 1 } };
}

// Level Up for several buildings at once. A group is only the single moves made
// one after another, so it costs the same and ends the same.

// Which single move a tile takes in a group: a house turns into apartments,
// the others level up. null if this kind of tile never does either.
export function groupStep(state, index) {
  const type = state.tiles[index]?.type;
  if (type === 'house') return 'house';
  return NEXT_LEVEL[type] ? 'levelup' : null;
}

const groupPrice = (state, index) => (groupStep(state, index) === 'house' ? UPGRADE_COST : levelUpCost(state.tiles[index].type));

// Dearest first, so that Night Crew's double price falls on the cheapest one.
const groupOrder = (state, indexes) =>
  [...new Set(indexes)].sort((a, b) => groupPrice(state, b) - groupPrice(state, a) || a - b);

// All of them or none: { ok: true, state, cost, builds } or { ok: false, reason, at }.
export function groupLevelUp(state, indexes, monthPart = 0) {
  const order = groupOrder(state, indexes);
  if (!order.length) return { ok: false, reason: 'Pick a building first.', at: null };
  const locked = lockedReason(state, 'levelup', state.current);
  if (locked) return { ok: false, reason: locked, at: order[0] };
  let next = state;
  for (const index of order) {
    const step = groupStep(next, index);
    if (!step) return { ok: false, reason: 'Pick a windmill, water wheel, mine, farm, shop, park, factory or house.', at: index };
    const move = step === 'house' ? upgradeHouse(next, index, monthPart) : act(next, 'levelup', index, monthPart);
    if (!move.ok) return { ok: false, reason: move.reason, at: index };
    next = move.state;
  }
  return { ok: true, state: next, cost: state.money[state.current] - next.money[state.current], builds: order.length };
}

// Why this tile cannot join the tiles already picked, or null if it can.
export function groupProblem(state, indexes, index) {
  const all = groupOrder(state, [...indexes, index]);
  if (groupStep(state, index) && !state.over) {
    const builds = state.buildsLeft;
    if (builds > 0 && all.length > builds) {
      return `You have ${builds} build${builds === 1 ? '' : 's'} left, so pick up to ${builds}.`;
    }
    const night = all.length === builds && owns(state, state.current, 'night');
    const cost = all.reduce((sum, i) => sum + groupPrice(state, i), 0) + (night ? groupPrice(state, all.at(-1)) : 0);
    if (all.length > 1 && cost > state.money[state.current]) return 'That one would cost more than you have.';
  }
  const result = groupLevelUp(state, all);
  return result.ok ? null : result.reason;
}

// Joining: two buildings side by side, or four in a square, become one. Each tile stays a tile and keeps
// its share; 'block' holds the top left tile. A join uses one build and cannot be split again.

// The tiles of the building here: one, or all of a joined one.
export function blockOf(state, index) {
  const block = state.tiles[index]?.block;
  if (block === undefined) return [index];
  return [block, block + 1, block + COLS, block + COLS + 1].filter((n) => state.tiles[n]?.block === block);
}

export const joinType = (type, count) =>
  Object.keys(BUILDINGS).find((id) => BUILDINGS[id].joins === type && BUILDINGS[id].tiles === count) ?? null;

export const joinPrice = (state, type) => BUILDINGS[type].cost * (atNight(state) ? 2 : 1);

// The joined building these tiles would make, or null: they must be side by side or a square, all the same
// finished building of the current player, and not joined already.
export function joinOf(state, indexes) {
  const [a, b, c, d] = [...indexes].sort((x, y) => x - y);
  const right = (n) => (n % COLS < COLS - 1 ? n + 1 : -1);
  const square = indexes.length === 4 && b === right(a) && c === a + COLS && d === c + 1;
  const pair = indexes.length === 2 && (b === right(a) || b === a + COLS);
  if (!square && !pair) return null;
  const type = state.tiles[a]?.type;
  if (!type) return null;
  const fits = indexes.every((n) => {
    const tile = state.tiles[n];
    return tile?.type === type && tile.owner === state.current && tile.block === undefined && isBuilt(state, tile) && !isClosed(state, tile);
  });
  return fits ? joinType(type, indexes.length) : null;
}

// Every way the building here can be joined now, squares first, then pairs, top left first.
export function joinSpots(state, index) {
  const row = Math.floor(index / COLS);
  const col = index % COLS;
  const spots = [];
  for (const [wide, high] of [[2, 2], [2, 1], [1, 2]]) {
    for (let top = row - high + 1; top <= row; top++) {
      for (let left = col - wide + 1; left <= col; left++) {
        if (top < 0 || left < 0 || top + high > ROWS || left + wide > COLS) continue;
        const spot = [];
        for (let y = top; y < top + high; y++) for (let x = left; x < left + wide; x++) spot.push(y * COLS + x);
        if (joinOf(state, spot)) spots.push(spot);
      }
    }
  }
  return spots;
}

// Why these tiles cannot be joined now, or null if they can.
export function joinProblem(state, indexes) {
  if (state.over) return 'The game is over.';
  const locked = lockedReason(state, 'levelup');
  if (locked) return locked;
  const type = joinOf(state, indexes);
  if (!type) return 'Pick two side by side, or a square of four: your own finished houses, apartments or markets, all the same.';
  if (state.buildsLeft < 1) return 'No builds left. You get more next year. Roads are still fine.';
  if (state.money[state.current] < joinPrice(state, type)) return `Joining costs $${joinPrice(state, type)}.`;
  return null;
}

export function join(state, indexes, monthPart = 0) {
  const reason = joinProblem(state, indexes);
  if (reason) return { ok: false, reason };
  const type = joinOf(state, indexes);
  const block = Math.min(...indexes);
  const now = monthsPlayed(state);
  const ready = now + monthsOf(state, type);
  const tiles = state.tiles.slice();
  for (const index of indexes) {
    const { type: from, owner, moved, sad, glad, bags } = tiles[index];
    // The old buildings keep working until the big one is ready.
    tiles[index] = { type, from, owner, block, start: now + monthPart, ready, ...(moved && { moved }), ...(sad && { sad }), ...(glad && { glad }), ...(bags && { bags }) };
  }
  const cost = joinPrice(state, type);
  const money = state.money.slice();
  money[state.current] -= cost;
  return { ok: true, type, cost, builds: 1, state: { ...state, tiles, money, buildsLeft: state.buildsLeft - 1 } };
}
