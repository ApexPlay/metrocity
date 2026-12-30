// Draws the game and turns clicks and key presses into moves.
// All rules live in game.js.

import { firstRoads, layoutOf } from './maps.js';
import {
  BUILDINGS, CITY_LEVELS, COLS, LAND, LEVEL_UP_COSTS, kindOf, levelOf, levelUpCost, MAP_SEEDS, MODES, yearsOf, MONTHS, MOUNTAINS, NEXT_LEVEL, PLANTS, RIVER_COL, ROAD_CLEAR_COST, ROWS, SECONDS_PER_MONTH, START_YEAR, UNLOCKS, UPGRADES, usesBuild, lineOnTop,
  buildsPerTurn, monthsOf, reachOf, supplyBonus, houseUpgradePrice, isPark, jobsOf, priceOf, stepsOf, upgradeOwned, upgradePrice, upgradeRival,
  act, advanceMonth, buyUpgrade, finishGame, keepPlaying, canAfford, cityLevel, costOf, currentEvent, demand, grinding, incomeBreakdown, harmsGreenery, homeSize, isBuilt, isClosed, isHome, lockedReason, monthsPlayed, milestones, monthsLeft, newGame, plantAt, problemWith, progress, residents, result, stats, supply, groupLevelUp, groupProblem, groupStep, blockOf, join, joinOf, joinPrice, joinProblem, joinSpots, upgradeHouse, whenFinished, wither, working, moneyShort, statusTip, unlockLevel, landTip, nextFactorySupplied,
  tallyKey, hasExtra,
} from './game.js';
import { LAND_TOOLS, isWaterIn } from './terrain.js';
import { ZONE_KINDS, ZONE_LIMIT, ZONE_TOOLS, emptyZones, sideOfTown, starGoals, zoneAt } from './zones.js';
import { PILED, bagsAt, garbageStarted } from './garbage.js';
import { REPAIR_COST, levelOfSurprises, repair, surpriseNews } from './surprises.js';
import { BOARDS, SURPRISE_ICONS } from './art.js';
import { LINE, powerOf, sewageOf, unpowered, unwatered, waterOf } from './networks.js';
import {
  ISO, bridgeDeck, bridgeIso, extraOf, houseCoat, isoPicture, isBig, bigPicture, isoPoint, isoSlab, lampIso, land, landIso, meadow, meadowIso, menuDiorama, mountainIso, mountainPicture, parkEdge, parkEdgeIso, facing, isoFacing, isoRiver, picture, plants, tilePicture, plantsIso, resourceBadge, sign, waterIso, waterPicture, FACES, FOR_RENT, NO_POWER, NO_WATER, bagPile, cloudyWater, wires, wiresIso, zoneMark,
} from './art.js';
import { cityMood, faceOf, forRent, landValue, moodOf, moodTip } from './mood.js';
import { DEMAND_NOTES, demandHint, demandMood, shortClock } from './hud.js';
import { buildPreview, buildingCounts, demandAdvice, homeSpot, spotFade, urgentTab } from './help.js';
import { createHints } from './hint.js';
import { createHold } from './hold.js';
import { addScore, chartSeries, growthChart, newScoreLog } from './chart.js';
import { NAME_MAX, STARS_KEY, bestStars, cleanName, pack, readStars, unpack } from './save.js';
import { SCENARIOS, goalsOf } from './scenarios.js';
import { goalList, scenarioCards, starRow } from './scenario-menu.js';
import { createPeople } from './people.js';
import { bubbleFor, demandFact, mayorMood, mayorPicture, neighbourLine, nextGoal, personCard, quoteFor } from './town-talk.js';
import { createSmoke } from './motion.js';
import { budgetOf, setBudget, takeLoan } from './budget.js';
import { TOWNS, townAt, takeDeal, setEnergy } from './trade.js';
import { budgetHtml, budgetReport, signed } from './budget-card.js';
import { VIEW_GROUPS, viewsFor, comingSoon, nextView, viewById, viewText } from './views.js';
import { wellbeingTip } from './wellbeing.js';
import { SPEEDS, SPEED_KEY, parseSpeed } from './speed.js';
import { rotateCell, rotateLinks, rotatePoint, unrotateCell, unrotateDir, unrotatePoint } from './rotate.js';
import { findJunctions, findRoutes, giveWay, placeOnRoutes, poseAt, paceRoutes, trafficLevel, AVENUE } from './traffic.js';
import { busRoutes, hasTrack, joined, linesOf, railJoined, roadRunsDown, trainPath, trainRoute } from './transport.js';
import { isMuted, playBuild, playTurn, playUndo, playWin, setMuted, setWind } from './sound.js';
import { breezeHtml, breezeOn, windGain } from './breeze.js';

const $ = (id) => document.getElementById(id);
const CITY_NAMES = ['Blue City', 'Red City'];
const TICK_MS = 250;
const MONTH_MS = SECONDS_PER_MONTH * 1000;
const SAVE_KEY = 'metrocity-save';
// Roads are free of the build limit, so Undo needs a limit of its own to keep a month quick to work out.
const UNDO_STEPS = 30;
const LENGTH_KEY = 'metrocity-length';
const TRAFFIC_WORDS = ['none', 'quiet', 'busy', 'jammed'];
const LAND_IDS = ['clear', 'avenue', 'powerline', ...Object.keys(LAND_TOOLS), ...Object.keys(ZONE_TOOLS)]; // Tools with no city level and no building.
const EXTRA_KEYS = { u: 'levelup', Backspace: 'clear' }; // Level Up and Clear also keep their own keys.
const TOOL_NAMES = { clear: 'Bulldozer', levelup: 'Level Up', avenue: AVENUE.name, powerline: LINE.name };
const toolName = (id) => TOOL_NAMES[id] ?? ZONE_TOOLS[id]?.name ?? LAND_TOOLS[id]?.name ?? BUILDINGS[id].name;
// One word under each build card. A card without an entry uses its own name.
const CARD_NAMES = { halt: 'Halt', clear: 'Dozer', townhall: 'Hall', levelup: 'Upgrade', waterwheel: 'Wheel', lumbermill: 'Lumber', fire: 'Fire', police: 'Police', post: 'Post', watertower: 'Tower', cinema: 'Movies', dock: 'Dock', station: 'Station', busstop: 'Bus', powerline: 'Line', solarfield: 'Solar', pump: 'Pump', waterworks: 'Works', recycling: 'Recycle', compost: 'Compost', zonehome: 'Homes', zoneshop: 'Shops', zonework: 'Work', trees: 'Trees', pond: 'Pond', fill: 'Fill', hill: 'Hill' };
const cardName = (id) => CARD_NAMES[id] ?? toolName(id);
const TOOL_TABS = [
  { id: 'town', label: 'Town', tools: ['road', 'house', 'duplex', 'apartment', 'shop', 'cafe', 'bakery', 'bank'] },
  { id: 'work', label: 'Work', tools: ['factory', 'farm', 'mine', 'windmill', 'waterwheel', 'lumbermill', 'levelup', 'solarfield', 'pump'] },
  { id: 'civic', label: 'Civic', tools: ['school', 'library', 'clinic', 'townhall', 'fire', 'police', 'post', 'watertower', 'waterworks'] },
  { id: 'fun', label: 'Fun', tools: ['park', 'bandstand', 'cinema'] },
  { id: 'travel', label: 'Travel', tools: ['road', 'avenue', 'busstop', 'rail', 'halt', 'highway', 'station', 'dock'] },
  { id: 'land', label: 'Land', tools: ['clear', 'trees', 'pond', 'fill', 'hill', 'powerline', 'recycling', 'compost'] },
  { id: 'zones', label: 'Zones', tools: Object.keys(ZONE_TOOLS) }, // Only with Growing zones.
  { id: 'upgrades', label: 'Upgrades', tools: [] }, // Shows the skill tree instead.
];
// Upgraded buildings have no button of their own: the Level Up tool makes them.
// The cards stand in the order of the tabs, so their numbers run from left to right.
// Road stands in two tabs, but has one card.
const TOOLS = [...new Set(TOOL_TABS.flatMap((t) => t.tools))];
// Tools of an extra challenge are hidden while it is off. They stand last in their tab, so numbers stay.
const TOOL_EXTRA = { powerline: 'power', solarfield: 'power', pump: 'water', waterworks: 'water', recycling: 'garbage', compost: 'garbage', ...Object.fromEntries(Object.keys(ZONE_TOOLS).map((id) => [id, 'zones'])) };
const toolOn = (id) => !TOOL_EXTRA[id] || hasExtra(state, TOOL_EXTRA[id]);
// A tool's number is its place in its tab, so the keys follow the cards in view, from 1 to at most 9.
const toolNumber = (id) => {
  const tab = TOOL_TABS.find((t) => t.tools.includes(id));
  return tab ? tab.tools.indexOf(id) + 1 : '';
};
// The first tab a tool stands in.
const TAB_OF = Object.fromEntries(TOOL_TABS.flatMap((t) => t.tools.map((id) => [id, t.id])).reverse());
const inTab = (id, tab) => Boolean(TOOL_TABS.find((t) => t.id === tab)?.tools.includes(id));
const CAR_COLORS = ['#c0674a', '#8da586', '#6b7f9e', '#ece3c8', '#d3a24e']; // Terracotta, sage, slate, cream, ochre.
const CAR_SPACE = 0.55; // Tiles to keep between people and the middle of a car. Fits a semi-truck.
const SEMI_CHANCE = 0.15; // The rest of the traffic is cars.

const SEASONS = [
  { id: 'winter', label: 'Winter' },
  { id: 'winter', label: 'Winter' },
  { id: 'spring', label: 'Spring' },
  { id: 'spring', label: 'Spring' },
  { id: 'spring', label: 'Spring' },
  { id: 'summer', label: 'Summer' },
  { id: 'summer', label: 'Summer' },
  { id: 'summer', label: 'Summer' },
  { id: 'autumn', label: 'Autumn' },
  { id: 'autumn', label: 'Autumn' },
  { id: 'autumn', label: 'Autumn' },
  { id: 'winter', label: 'Winter' },
];

let state = null;
let history = [];
let endless = false; // The start screen choice: a game with no last year.
let tool = 'house';
let activeTab = 'town';
let view = 'iso';
let turn = 0; // Quarter turns the 2.5D camera has moved. Only the drawing turns, never the game (see rotate.js).
let focused = 0;
let hovered = null;
let peeked = null; // The spot a press and hold is previewing on a touch screen.
let marked = null; // The spot the Bulldozer will clear on the next tap.
let lastPointer = 'mouse';
let fresh = []; // Tiles that just changed, which pop into view.
let bounced = [];
let carsKey = '';
let traffic = []; // Each car: its route, when it started on it, its element and drive animation.
let barsHtml = '';
let message = '';
let idleMessage = ''; // The last status text nobody has replaced yet; it is refreshed each month.
let paused = false; // The player pressed Pause.
let held = true; // A new game waits for the first building (or Pause/Resume) before the timer runs.
let speed = 1; // Game speed (1x, 2x, 3x), kept in localStorage. Both players share the one screen, so nothing is sent anywhere.
let monthMs = 0; // How much of the current month has gone by.
let lastTick = 0;
let scoreLog = null;
let seenMilestones = new Set();
let newsTimer = null;
let turnTimer = null;
let selectedMap = MAP_SEEDS[0];
let night = false;
let selectedHouse = null;
let cardTile = null; // The tile the info card is about.
let tileCardTimer = 0;
let boatsKey = '';
let weatherSeason = '';
let lastEventYear = null;
const drawn = []; // The HTML now inside each tile.
const placed = []; // The view each tile's position was last set for.
const sprites = []; // The 2.5D picture of the building on each finished tile: nearer ones hide people behind them.
const labelled = []; // The aria-label now on each tile.
const skipped = new Uint8Array(COLS * ROWS); // Tiles left out of the last render because they were far off screen.
// The art depends only on what it is given, so each picture is built once and reused.
const pictures = new Map();
const AROUND = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]; // The eight tiles around a tile.
const BRIDGE_ISO = [bridgeIso(), bridgeIso([true, false, true, false])]; // The deck crosses the river, so it turns with the map.
// Where a point of the game (x along the columns, y along the rows, in tiles) lands in the 2.5D picture, with the camera turned.
const project = (x, y) => {
  const [rx, ry] = rotatePoint(x, y, turn, COLS);
  return isoPoint(rx, ry);
};
// How far to the front a point is in the 2.5D picture, which sets what covers what.
const depthOf = (x, y) => {
  const [rx, ry] = rotatePoint(x, y, turn, COLS);
  return rx + ry;
};
// The game tile one step from `index` in a game direction (0 up, 1 right, 2 down, 3 left), or -1 off the map.
const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]];
function beside(index, dir) {
  const row = Math.floor(index / COLS) + DIRS[dir][0];
  const col = (index % COLS) + DIRS[dir][1];
  return row < 0 || row >= ROWS || col < 0 || col >= COLS ? -1 : row * COLS + col;
}
// picture() takes the upgrade's extra where the others take the river.
const ghostPicture = (type, links, size, face, river, coat, extra) => picture(type, links, size, face, extra);
// The look of a house. Only its tile decides it, so a house looks the same after a turn of the map or a reload.
const coatOf = (type, index) => (type === 'house' ? houseCoat(index % COLS, Math.floor(index / COLS)) : 0);
function cached(kind, make, type, links, size, face = 'front', river = '', coat = 0, extra = '') {
  // Only roads draw differently for each set of links; a building depends on its facing alone.
  const key = `${kind}|${type}|${['road', 'rail', 'highway'].includes(type) ? links.map(Number).join('') : '-'}|${size}|${face}|${river}|${coat}|${extra}`;
  let found = pictures.get(key);
  if (found === undefined) {
    found = make(type, links, size, face, river || undefined, coat, extra);
    pictures.set(key, found);
  }
  return found;
}
const withers = []; // How withered the plants or park on each tile look now.

$('game-version').textContent = $('version').textContent;
$('menu-scene').innerHTML = menuDiorama();
$('iso-slab').innerHTML = isoSlab(COLS, ROWS);

const tiles = Array.from({ length: COLS * ROWS }, (_, index) => {
  const tile = document.createElement('button');
  tile.type = 'button';
  tile.addEventListener('click', () => {
    if (hold.swallowClick() || justDragged) return;
    tapTile(index);
  });
  tile.addEventListener('focus', () => {
    moveFocus(index);
    setHovered(index);
  });
  tile.addEventListener('pointerenter', () => setHovered(index));
  tile.addEventListener('pointerleave', () => {
    if (hovered === index && peeked !== index) setHovered(null);
  });
  tile.addEventListener('pointerdown', (event) => {
    lastPointer = event.pointerType;
    if (event.pointerType === 'touch') hold.down(index, event.clientX, event.clientY);
    else if (event.button === 0) startLine(index);
  });
  $('map').append(tile);
  return tile;
});
// Only what can be seen is drawn and animated: the rest is marked data-off (see styles.css). Where each tile is on
// screen follows from the scroll position and the zoom, so there is nothing to ask the browser about the tiles themselves.
tiles.forEach((tile, index) => { tile.tileIndex = index; });
let sight = null; // The part of the map in view and a little around it, as fractions of its width and height.
function lookAround() {
  const frame = $('map-frame');
  const wrap = frame.querySelector('.map-wrap');
  const [width, height] = [wrap.offsetWidth, wrap.offsetHeight];
  if (!width || !height) return null;
  // Tall buildings just out of view still reach into it, and the spare covers the scrolling until the next look.
  const room = Math.max(160, tilePx * 4) + CULL_STEP;
  const left = frame.scrollLeft - wrap.offsetLeft;
  const top = frame.scrollTop - wrap.offsetTop;
  return {
    left: (left - room) / width,
    right: (left + frame.clientWidth + room) / width,
    top: (top - room) / height,
    bottom: (top + frame.clientHeight + room) / height,
  };
}
function inSight(index) {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  let box = [col / COLS, row / ROWS, 1 / COLS, 1 / ROWS];
  if (view === 'iso') {
    const [rx, ry] = rotatePoint(col + 0.5, row + 0.5, turn, COLS);
    const pt = isoPoint(rx - 0.5, ry - 0.5);
    box = [(pt.x - ISO.tw / 2) / ISO.viewW, pt.y / ISO.viewH, ISO.tw / ISO.viewW, ISO.th / ISO.viewH];
  }
  const [x, y, w, h] = box;
  return x + w >= sight.left && x <= sight.right && y + h >= sight.top && y <= sight.bottom;
}
// Scrolling looks again only after this many pixels, so tiles come in by the strip and not a few on every frame.
const CULL_STEP = 100;
let culledAt = { left: 0, top: 0 };
function cullAfterScroll() {
  const { scrollLeft, scrollTop } = $('map-frame');
  // While the map is moving, tiles are only brought in: taking the others out waits until it rests.
  if (Math.abs(scrollLeft - culledAt.left) >= CULL_STEP || Math.abs(scrollTop - culledAt.top) >= CULL_STEP) cull(false);
  else smoke.refresh(200); // Its canvas still follows the view.
  clearTimeout(restTimer);
  restTimer = setTimeout(cull, 400);
}
let restTimer = null;
function cull(hide = true) {
  culledAt = { left: $('map-frame').scrollLeft, top: $('map-frame').scrollTop };
  sight = lookAround();
  if (!sight) return;
  tiles.forEach((tile, index) => {
    // A joined building is drawn from one of its tiles, so it stays while any of them is in sight.
    const off = !(state ? blockOf(state, index) : [index]).some(inSight);
    if (off === tile.hasAttribute('data-off') || (off && !hide)) return;
    tile.toggleAttribute('data-off', off);
    // A tile that was skipped while off screen (see renderTiles) is brought up to date as it comes into view.
    if (!off && state && skipped[index]) renderTile(tile, index);
  });
  placeCars();
  smoke.refresh(hide ? 60 : 200);
}
$('map').addEventListener('pointerleave', () => {
  if (peeked === null) setHovered(null);
});

// Touch screens: press and hold a bright spot to see what it would give. A tap still builds at once.
const hold = createHold({
  onHold(index) {
    if (!state) return false;
    if (picking) {
      startLine(index, true);
      if (!line) return false;
      line.used = true;
      addPick(index);
      return true;
    }
    if (!buildPreview(state, tool, index)) return false;
    peeked = index;
    if (tool === 'clear') {
      marked = index;
      startLine(index, true);
    }
    if (tool === 'rail' || tool === 'highway') startLine(index, true);
    setHovered(index);
    renderTile(tiles[index], index);
    updateRangeHighlight();
    updateMapTip();
    return true;
  },
});
function clearPeek() {
  if (peeked === null) return;
  const index = peeked;
  peeked = null;
  if (hovered === index) setHovered(null);
}
$('map-frame').addEventListener('pointerdown', clearPeek, true);

// Level Up for several: tiles are picked first and nothing is built until Level up is pressed.
let picking = false;
let picks = []; // Tile numbers, in the order they were picked. Never saved.
// Why a tile can't be picked. Level Up has its limits, but anything that can be joined may be picked up to a square of four.
function pickProblem(list, index) {
  const reason = groupProblem(state, list.filter((i) => groupStep(state, i)), index);
  return reason && list.length < Math.max(4, state.buildsLeft) && joinSpots(state, index).length ? null : reason;
}
const canPick = (index) => picks.includes(index) || !pickProblem(picks, index);
function endPicking() {
  picking = false;
  picks = [];
}
function say(text) {
  message = text;
  render();
}
function setPicking(on) {
  clearPeek();
  endPicking();
  picking = on;
  selectedHouse = null;
  $('report').hidden = true;
  say(on ? 'Pick the buildings to level up, then press Level up.' : helpFor('levelup'));
}
function pickedWords() {
  const group = groupLevelUp(state, picks);
  if (group.ok) return `${picks.length} of ${state.buildsLeft}, $${group.cost}.`;
  const type = joinOf(state, picks);
  return type ? `Ready to join into ${withArticle(BUILDINGS[type].name)}.` : `${picks.length} picked.`;
}
function addPick(index, dragged = false) {
  if (picks.includes(index)) return;
  const reason = pickProblem(picks, index);
  if (reason) {
    // A dragged line passes over anything else without a word, and only says when it reaches a limit.
    if (!dragged || !pickProblem([], index)) say(reason);
    return;
  }
  picks = [...picks, index];
  say(`${BUILDINGS[state.tiles[index].type].name} picked. ${pickedWords()}`);
}
function togglePick(index) {
  if (!picks.includes(index)) {
    addPick(index);
    return;
  }
  picks = picks.filter((i) => i !== index);
  say(`${BUILDINGS[state.tiles[index].type].name} taken out. ${picks.length ? pickedWords() : 'Nothing picked.'}`);
}
// Months pass while picking, so every pick is checked again before anything is built.
function levelUpPicks() {
  const kept = [];
  let reason = null;
  for (const index of picks) {
    const problem = pickProblem(kept, index);
    if (problem) reason = problem;
    else kept.push(index);
  }
  if (reason) {
    picks = kept;
    say(`Some picks were taken out. ${reason}`);
    return;
  }
  const move = groupLevelUp(state, kept, monthMs / MONTH_MS);
  if (!move.ok) {
    say(move.reason);
    return;
  }
  // One Undo takes back the whole group.
  history = [...history, state].slice(-UNDO_STEPS);
  bounced = changedHomes(state, move.state);
  state = move.state;
  held = false;
  fresh = kept;
  endPicking();
  message = kept.length === 1 ? '1 building is leveling up.' : `${kept.length} buildings are leveling up.`;
  if (!state.buildsLeft) message += ' No builds left, but you can still lay roads.';
  playBuild('levelup');
  render();
}
// The squares of four around the tile picked last.
const squaresHere = () => (picks.length ? joinSpots(state, picks.at(-1)).filter((spot) => spot.length === 4) : []);
const samePicks = (spot) => spot.length === picks.length && spot.every((i) => picks.includes(i));
// Picks the whole square, and the next one there is when pressed again.
function pickSquare() {
  const from = picks.at(-1);
  const squares = squaresHere();
  if (!squares.length) return;
  const spot = squares[(squares.findIndex(samePicks) + 1) % squares.length];
  picks = [...spot.filter((i) => i !== from), from];
  say(`Square of 4 picked. ${pickedWords()}`);
}
// What a join gives: "24 people instead of 16".
function joinGain(type) {
  const { joins, tiles: count, people, jobs } = BUILDINGS[type];
  const word = people ? 'people' : 'jobs';
  return `${(people ?? jobs) * count} ${word} instead of ${BUILDINGS[joins][word] * count}`;
}
function joinPicks() {
  const move = join(state, picks, monthMs / MONTH_MS);
  if (!move.ok) {
    say(move.reason);
    return;
  }
  history = [...history, state].slice(-UNDO_STEPS);
  bounced = [];
  state = move.state;
  held = false;
  fresh = [...picks];
  const tile = state.tiles[picks[0]];
  endPicking();
  message = `Joining into ${withArticle(BUILDINGS[move.type].name)}. It will be ready in ${readyMonth(tile)}.`;
  if (!state.buildsLeft) message += ' No builds left, but you can still lay roads.';
  playBuild('levelup');
  render();
}
function renderPickUi() {
  if (picking && (state.over || tool !== 'levelup')) endPicking();
  const button = $('pick-btn');
  button.hidden = tool !== 'levelup' || state.over || Boolean(lockedReason(state, 'levelup'));
  button.setAttribute('aria-pressed', picking);
  $('game').classList.toggle('picking', picking);
  $('pick-bar').hidden = !picking;
  if (!picking) return;
  const group = picks.length ? groupLevelUp(state, picks) : null;
  const count = picks.length;
  $('pick-count').textContent = group?.ok
    ? `${count} picked, $${group.cost}, ${count} build${count === 1 ? '' : 's'}`
    : `${count} picked`;
  const notes = [];
  const houses = group?.ok ? picks.filter((index) => groupStep(state, index) === 'house') : [];
  if (houses.length) {
    const home = group.state.tiles[houses[0]];
    const months = home.ready - home.start;
    notes.push(`${houses.length} home${houses.length === 1 ? '' : 's'} will be empty for ${months} month${months === 1 ? '' : 's'}`);
  } else if (group && !group.ok && picks.every((index) => groupStep(state, index))) {
    const builds = state.buildsLeft;
    notes.push(builds && count > builds ? `Level up takes up to ${builds}, the builds you have left` : group.reason.replace(/\.$/, ''));
  }
  const type = count ? joinOf(state, picks) : null;
  const joinButton = $('pick-join');
  joinButton.hidden = !type;
  if (type) {
    const trial = join(state, picks);
    const months = monthsOf(state, type);
    joinButton.textContent = `Join into ${withArticle(BUILDINGS[type].name)}, $${joinPrice(state, type)}, 1 build`;
    joinButton.disabled = !trial.ok;
    notes.push(trial.ok ? `Join: ${joinGain(type)}, ready in ${months} months` : joinProblem(state, picks).replace(/\.$/, ''));
  }
  $('pick-note').textContent = notes.join('. ');
  $('pick-go').disabled = !group?.ok;
  $('pick-square').hidden = !squaresHere().length;
}

// Holding and dragging draws a line. The Bulldozer clears a line of roads (only roads, so a slip costs no
// building), and picking for Level Up adds the buildings it crosses.
let line = null;
function startLine(index, touch = false) {
  line = null;
  if (!state || state.over) return;
  if (tool === 'clear' && ['road', 'rail', 'highway'].includes(state.tiles[index]?.type)) line = { kind: 'clear', last: index, used: false, saved: false, touch };
  else if (!picking && ZONE_TOOLS[tool] && !problemWith(state, tool, index)) line = { kind: 'zone', last: index, used: false, saved: false, touch };
  else if (picking && canPick(index)) line = { kind: 'pick', last: index, used: false, touch };
  else if (tool === 'rail' || tool === 'highway') line = { kind: 'lay', tool, last: index, used: false, saved: false, count: 0, spent: 0, touch };
}
function dragLine(index) {
  let [row, col] = [Math.floor(line.last / COLS), line.last % COLS];
  const [toRow, toCol] = [Math.floor(index / COLS), index % COLS];
  const visit = line.kind === 'pick' ? (i) => addPick(i, true) : line.kind === 'lay' ? layTile : line.kind === 'zone' ? paintZone : clearRoad;
  if (!line.used) visit(line.last);
  line.used = true;
  // One step at a time, so a quick drag leaves no gaps.
  while (row !== toRow || col !== toCol) {
    if (Math.abs(toRow - row) >= Math.abs(toCol - col)) row += Math.sign(toRow - row);
    else col += Math.sign(toCol - col);
    visit(row * COLS + col);
  }
  line.last = index;
}
// Track or highway under a dragged finger or mouse, with a running price.
function layTile(index) {
  const move = act(state, line.tool, index, monthMs / MONTH_MS);
  if (!move.ok) {
    // A line passes over taken spots without a word, and only says when the money runs out.
    if (canAfford(state, line.tool, index) || message === move.reason) return;
    message = move.reason;
    render();
    return;
  }
  // One Undo takes the whole line back.
  if (!line.saved) history = [...history, state].slice(-UNDO_STEPS);
  line.saved = true;
  line.count += 1;
  line.spent += priceOf(state, line.tool, index);
  state = move.state;
  held = false;
  fresh = [index];
  message = `${BUILDINGS[line.tool].name} laid: ${line.count} ${line.count === 1 ? 'tile' : 'tiles'}, $${line.spent}.`;
  playBuild('road');
  render();
}
function clearRoad(index) {
  if (!['road', 'rail', 'highway'].includes(state.tiles[index]?.type)) return;
  dragMove('clear', index, 'Road cleared.');
}
// A dragged zone passes over taken spots without a word, and only says when it reaches a limit.
function paintZone(index) {
  const problem = problemWith(state, tool, index);
  if (problem && !/empty zoned tiles|costs/.test(problem)) return;
  dragMove(tool, index, `${ZONE_TOOLS[tool].name} marked.`);
}
function dragMove(id, index, done) {
  const move = act(state, id, index, monthMs / MONTH_MS);
  if (!move.ok) {
    if (message === move.reason) return;
    message = move.reason;
    render();
    return;
  }
  // One Undo brings the whole line back.
  if (!line.saved) history = [...history, state].slice(-UNDO_STEPS);
  line.saved = true;
  bounced = changedHomes(state, move.state);
  state = move.state;
  held = false;
  fresh = [index];
  marked = null;
  message = done;
  playBuild(id === 'clear' ? 'clear' : 'road');
  render();
}
window.addEventListener('pointermove', (event) => {
  if (!line) return;
  const under = document.elementFromPoint(event.clientX, event.clientY)?.closest('.tile');
  const index = under ? tiles.indexOf(under) : -1;
  if (index >= 0 && index !== line.last) dragLine(index);
});
for (const type of ['pointerup', 'pointercancel']) {
  window.addEventListener(type, () => {
    if (line?.used) {
      justDragged = true;
      setTimeout(() => { justDragged = false; }, 0);
    }
    line = null;
  });
}
// A held finger that draws a line must not scroll the map too. A touch keeps aiming at the piece it started on,
// and the preview redraws that piece, so listen on the piece itself and not on the map around it.
function stopScroll(event) {
  if (line?.touch) event.preventDefault();
}
// Also on the map, so that the browser knows from the start that a move here may be stopped.
$('map-frame').addEventListener('touchmove', stopScroll, { passive: false });
$('map-frame').addEventListener('touchstart', (event) => {
  event.target.addEventListener('touchmove', stopScroll, { passive: false });
}, { passive: true });
$('map-frame').addEventListener('pointermove', (event) => hold.move(event.clientX, event.clientY));
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, hold.cancel);
$('map-frame').addEventListener('scroll', hold.cancel, { passive: true });
$('map').addEventListener('contextmenu', (event) => {
  if (hold.active() || peeked !== null) event.preventDefault();
});
// Inside the map, so that buildings in front can cover people in 2.5D.
const peopleLayer = document.createElement('div');
peopleLayer.className = 'people-layer';
peopleLayer.setAttribute('aria-hidden', 'true');
$('map').append(peopleLayer);
$('map').append($('cars')); // Also inside the map, after the tiles, so 2.5D buildings in front can cover cars and trucks.
const people = createPeople(peopleLayer, roadIsClear, { frame: $('map-frame'), sprites: (index) => sprites[index] ?? '',
  pickBubble: (person) => (state && !state.over ? bubbleFor(state, state.tiles[person.home]?.owner ?? 0, person) : null) });
const smoke = createSmoke($('map'), {
  frame: $('map-frame'),
  game: $('game'),
  source: () => tiles.flatMap((element, index) => (
    !element.hasAttribute('data-off') && drawn[index]?.includes('chimney-puff')
    && ($('game').dataset.season !== 'winter' || index % 3 === 2) // Winter smoke comes from every third tile.
      ? [{ element, html: drawn[index] }] : [])),
});
if ('ResizeObserver' in window) {
  const resized = new ResizeObserver(() => cull());
  resized.observe($('map-frame'));
  resized.observe($('map-frame').querySelector('.map-wrap'));
}
$('game').style.setProperty('--cols', COLS);
$('game').style.setProperty('--rows', ROWS);

const hints = createHints($('game'));
// A key is only worth naming where there may be a keyboard.
const HAS_KEYS = !window.matchMedia('(pointer: coarse)').matches;

const tabButtons = TOOL_TABS.map((tab) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.role = 'tab';
  button.className = 'tool-tab';
  button.textContent = tab.label;
  button.addEventListener('click', () => {
    activeTab = tab.id;
    if (tab.id === 'upgrades') sortUpgrades();
    message = tabMessage(tab.id);
    $('message').textContent = message;
    renderTabs();
    $('tools').scrollLeft = 0;
    $('upgrades').scrollLeft = 0;
  });
  $('tool-tabs').append(button);
  return button;
});

const toolButtons = TOOLS.map((id, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tool';
  button.dataset.tool = id;
  button.dataset.hintKey = `tool-${id}`;
  // The picture, one word and the price: the full name and the rest are in the hover text, see renderTool.
  button.innerHTML = `<kbd class="keycap" aria-hidden="true">${toolNumber(id)}</kbd>${ZONE_TOOLS[id] ? zoneMark(ZONE_TOOLS[id].kind, false) : id === 'avenue' ? picture('road', undefined, 4, 'front', 'avenue') : picture(id)}<b class="tool-name" aria-hidden="true">${cardName(id)}</b><small></small><i class="have" aria-hidden="true" hidden></i>`;
  button.addEventListener('click', () => pickTool(id));
  $('tools').append(button);
  return button;
});

const upgradeIcon = (id) => ({
  paving: () => picture('road'),
  gardens: () => picture('house', undefined, 4, 'front', 'gardens'),
  busy: () => picture('shop', undefined, 4, 'front', 'busy'),
  clean: () => picture('factory', undefined, 4, 'front', 'clean'),
  shifts: () => picture('factory', undefined, 4, 'front', 'shifts'),
  rooftop: () => picture('apartment', undefined, 4, 'front', 'rooftop'),
  night: () => picture('night'),
  guild: () => picture('guild'),
  quick: () => picture('house'),
  thrifty: () => picture('shop'),
  volunteers: () => picture('fire'),
  works: () => picture('watertower'),
  festival: () => picture('bandstand'),
  tourist: () => picture('dock'),
  grain: () => picture('windmill'),
  refinery: () => picture('factory'),
})[id]();

function upgradeButton(id) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'upgrade';
  button.dataset.upgrade = id;
  button.addEventListener('click', () => buy(id));
  return button;
}

// One card for each upgrade, or one for both halves of a fork.
const upgradeCards = [...new Set(Object.entries(UPGRADES).map(([id, { fork }]) => fork ?? id))].map((key) => {
  const ids = Object.keys(UPGRADES).filter((id) => (UPGRADES[id].fork ?? id) === key);
  const item = document.createElement('li');
  const buttons = ids.map(upgradeButton);
  let box = null;
  if (ids.length > 1) {
    item.className = 'fork-item';
    item.innerHTML = '<div class="fork" role="group"><p class="fork-top"><span></span><span></span></p><div class="fork-halves"></div></div>';
    box = item.querySelector('.fork');
    buttons.forEach((button, i) => {
      button.innerHTML = `${upgradeIcon(ids[i])}<span><strong>${UPGRADES[ids[i]].card ?? UPGRADES[ids[i]].name}</strong><span></span></span>`;
      item.querySelector('.fork-halves').append(button);
    });
  } else {
    const { name, help } = UPGRADES[ids[0]];
    buttons[0].innerHTML = `${upgradeIcon(ids[0])}<span><strong>${name}</strong><span>${help}</span></span><small></small>`;
    item.append(buttons[0]);
  }
  $('upgrade-list').append(item);
  return { ids, item, box, buttons };
});

// What a card shows: 'can' be bought, 'too-costly', 'locked' behind a city level, or 'picked'.
function cardState({ ids }) {
  if (ids.some((id) => upgradeRival(state, id)) || ids.every((id) => upgradeOwned(state, id))) return 'picked';
  if (cityLevel(state, state.current) < UPGRADES[ids[0]].level) return 'locked';
  return state.money[state.current] < upgradePrice(state, ids[0]) ? 'too-costly' : 'can';
}

// Only when the tab opens and when a turn starts, so a card never moves under the finger.
function sortUpgrades() {
  const order = ['can', 'too-costly', 'locked', 'picked'];
  [...upgradeCards]
    .sort((a, b) => order.indexOf(cardState(a)) - order.indexOf(cardState(b)))
    .forEach(({ item }) => $('upgrade-list').append(item));
}

const monthMarks = MONTHS.map((name) => {
  const mark = document.createElement('span');
  mark.textContent = name[0];
  $('months').append(mark);
  return mark;
});

const mapButtons = MAP_SEEDS.map((m) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'map-opt';
  button.textContent = m.label;
  button.setAttribute('aria-pressed', m === selectedMap);
  button.addEventListener('click', () => {
    selectedMap = m;
    mapButtons.forEach((b, i) => b.setAttribute('aria-pressed', MAP_SEEDS[i] === selectedMap));
  });
  $('map-picker').append(button);
  return button;
});

// The extra challenges, all off to begin with. Each gets a checkbox on the start screen and applies to both players.
const EXTRAS = [{ id: 'surprises', name: 'Surprises', help: 'Now and then a storm, a heat wave or a lucky find. A forecast comes first, and nobody is ever hurt.' }, { id: 'zones', name: 'Growing zones', help: 'Mark land for homes, shops or work, and buildings go up there free while the town has call for them. Star goals are higher.' }, { id: 'garbage', name: 'Clean streets', help: 'Homes, shops and factories make bags of garbage. Recycling yards and compost gardens pick them up.' }, { id: 'water', name: 'Water and pipes', help: 'Buildings need water from pumps and water towers, and a growing town needs a water works.' }, { id: 'power', name: 'Power and lights', help: 'Buildings need power from windmills, water wheels and solar fields. Without it they pay half.' }, { id: 'rushhour', name: 'Rush hour', help: 'A jammed way to work makes a home less happy, and late workers earn less.' }, { id: 'moving', name: 'Moving homes', help: 'Families move out of homes that stay unhappy, and come back when things get better.' }];
const chosenExtras = {};
for (const { id, name, help } of EXTRAS) {
  const label = document.createElement('label');
  label.className = 'extra';
  label.innerHTML = `<input type="checkbox"> <span><strong>${name}</strong> ${help}</span>`;
  const box = label.querySelector('input');
  $('extra-list').append(label);
  if (id !== 'surprises') {
    box.addEventListener('change', () => { chosenExtras[id] = box.checked; });
    continue;
  }
  // Surprises also asks how often.
  const often = document.createElement('select');
  often.className = 'extra-often';
  often.setAttribute('aria-label', 'How often surprises come');
  often.innerHTML = '<option value="gentle">Gentle: one every 4 years</option><option value="lively">Lively: one every 2 years</option>';
  const pick = () => { chosenExtras[id] = box.checked && often.value; };
  box.addEventListener('change', pick);
  often.addEventListener('change', () => { box.checked = true; pick(); });
  $('extra-list').append(often);
}
$('extras').hidden = !EXTRAS.length;

function start(mode, noEnd = endless, name = $('town-name').value, extras = { ...chosenExtras }) {
  const seed = selectedMap.seed ?? Math.floor(Math.random() * 2 ** 32);
  const game = newGame(mode, seed, { extras, endless: noEnd, map: selectedMap.seed === null ? null : selectedMap.id, salt: Math.floor(Math.random() * 2 ** 32) });
  open({ state: game, monthMs: 0, scores: newScoreLog(game.money.length), seen: [], eventYear: null, name: cleanName(name) });
}

function startScenario(id) {
  const game = newGame('solo', 1, { scenario: id, salt: Math.floor(Math.random() * 2 ** 32) });
  const { name, story } = SCENARIOS[id];
  open({ state: game, monthMs: 0, scores: newScoreLog(1), seen: [], eventYear: null, name });
  message = story;
  render();
}

function readBest() {
  try { return readStars(localStorage.getItem(STARS_KEY)); } catch { return {}; }
}

function openScenarios() {
  $('scenario-cards').innerHTML = scenarioCards(readBest());
  $('scenario-list').showModal();
}

// Puts a new or a saved game on the screen.
function open(game, saved = false) {
  state = game.state;
  cityName = game.name ?? '';
  $('town-name').value = '';
  $('person-card').hidden = true;
  hideTileCard();
  monthMs = Math.min(game.monthMs, MONTH_MS - 1);
  // A saved city waits for Resume, so nothing happens before the player has had a look.
  paused = saved && !state.over;
  held = !saved;
  history = [];
  tool = 'house';
  activeTab = 'town';
  hovered = null;
  peeked = null;
  marked = null;
  selectedHouse = null;
  fresh = [];
  bounced = [];
  carsKey = '';
  dataView = 'normal';
  dataKey = [];
  fillViewPicker();
  moodSeen = moodTrouble();
  moodNewsSeason = '';
  surpriseSeen = '';
  drawn.length = 0; // The whole map is drawn again, even the tiles that were off screen.
  people.clear();
  boatsKey = '';
  weatherSeason = '';
  lastEventYear = game.eventYear;
  scoreLog = game.scores;
  yearBook = game.yearBook?.earned?.length === state.money.length ? game.yearBook : newYearBook(state);
  $('report').hidden = true;
  seenMilestones = new Set(game.seen);
  // Levels a saved city has already are old news.
  state.money.forEach((_, player) => {
    for (let n = 2; n <= cityLevel(state, player); n++) seenMilestones.add(`${player}:citylevel${n}`);
  });
  sortUpgrades();
  clearTimeout(newsTimer);
  clearTimeout(turnTimer);
  $('news').hidden = true;
  $('turn-banner').hidden = true;
  $('upgrade-btn').hidden = true;
  endPicking();
  $('pops').innerHTML = '';
  message = 'Pick a building, then tap a bright spot beside the road.';
  if (window.matchMedia('(pointer: coarse)').matches) message = 'Tap a bright spot to build. Hold it to see what it gives.';
  if (saved) message = state.over ? 'Here is your finished city.' : 'Welcome back! Press Resume when you are ready.';
  $('menu').hidden = true;
  $('game').hidden = false;
  $('budget-card').hidden = true;
  syncBreeze();
  moveFocus((ROWS / 2 - 1) * COLS + Math.max(0, RIVER_COL - 1));
  render();
  setTilePx(window.innerWidth < 720 ? 52 : 68, false);
  requestAnimationFrame(centerOnHome);
}

function readSave() {
  try { return localStorage.getItem(SAVE_KEY); } catch { return null; }
}

// The Town money panel always shows the city whose turn it is.
let budgetStart = 0; // What a year brought in when the panel was opened.

function openBudget() {
  if (state.over) {
    message = 'The game is over.';
    render();
    return;
  }
  $('report').hidden = true;
  budgetStart = stats(state, state.current).income;
  $('budget-card').hidden = false;
  renderBudget();
  $('budget-card').querySelector('.budget-close').focus();
}

function closeBudget() {
  if ($('budget-card').hidden) return;
  const inside = $('budget-card').contains(document.activeElement);
  $('budget-card').hidden = true;
  if (inside) ($('bar-menu').offsetParent ? $('bar-menu') : $('budget-open')).focus();
}

function renderBudget() {
  const card = $('budget-card');
  if (card.hidden) return;
  if (state.over) { card.hidden = true; return; }
  const button = card.contains(document.activeElement) && document.activeElement.closest('button');
  const focus = button && (['tax', 'funding', 'loan', 'deal', 'power', 'water'].filter((key) => button.dataset[key]).map((key) => `[data-${key}="${button.dataset[key]}"]`)[0] ?? '.budget-close');
  card.innerHTML = budgetHtml(state, budgetStart);
  if (state.mode === 'duo') card.querySelector('h2 span').textContent = ` · ${CITY_NAMES[state.current]}`;
  if (focus) (card.querySelector(`${focus}:not([disabled])`) ?? card.querySelector('.budget-close')).focus();
}

function changeBudget(move, said) {
  if (move.ok) {
    history.push(state);
    state = move.state;
    message = said;
    playBuild('road');
  } else {
    message = move.reason;
  }
  render();
}

// Keeps this city on the device. A city nothing has happened to yet is not worth replacing an older one for.
function save() {
  if (!state || $('game').hidden) return;
  if (held && !history.length && state.year === START_YEAR && state.month === 0 && state.current === 0) return;
  try {
    localStorage.setItem(SAVE_KEY, pack({ state, monthMs, scores: scoreLog, seen: [...seenMilestones], eventYear: lastEventYear, yearBook, name: cityName }));
  } catch { /* storage may be blocked or full */ }
}

function continueGame() {
  const game = unpack(readSave());
  if (!game) {
    showMenu();
    return;
  }
  open(game, true);
  if (state.over) showResult();
}

let cityName = ''; // The name of the town in a 1 player game, or '' for none.
const DEFAULT_NAME = 'Your city';

function renameTown() {
  ask({
    title: 'Name your town',
    body: `<input id="rename-input" class="name-input" maxlength="${NAME_MAX}" placeholder="${DEFAULT_NAME}" aria-label="Town name" autocomplete="off">`,
    ok: 'Save',
    cancel: 'Cancel',
    onOk: () => {
      cityName = cleanName($('rename-input').value);
      render();
      save();
      townButton.focus();
    },
  });
  const input = $('rename-input');
  input.value = cityName;
  input.select();
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    $('dialog-ok').click();
  });
}

// The town's name in the top bar of a 1 player game. Tapping it renames the town.
const townButton = document.createElement('button');
townButton.type = 'button';
townButton.title = 'Rename your town';
townButton.addEventListener('click', renameTown);

function renderTownName() {
  if (state.mode === 'duo') {
    $('bar-town').replaceChildren();
    return;
  }
  const name = cityName || DEFAULT_NAME;
  if (townButton.textContent !== name) townButton.textContent = name; // as text, never as markup
  if (!townButton.isConnected) $('bar-town').append(townButton);
}

// Play from the start screen: asks first if a saved city would be replaced.
function newFromMenu(mode) {
  replaceSave(() => start(mode));
}

function replaceSave(begin) {
  if (!unpack(readSave())) {
    begin();
    return;
  }
  ask({
    title: 'Start a new game?',
    body: '<p>Your saved city will be replaced.</p>',
    ok: 'New game',
    cancel: 'Keep my city',
    onOk: () => {
      try { localStorage.removeItem(SAVE_KEY); } catch { /* storage may be blocked */ }
      begin();
    },
  });
}

function setLength(noEnd, remember = true) {
  endless = noEnd;
  if (remember) { try { localStorage.setItem(LENGTH_KEY, noEnd ? 'endless' : 'timed'); } catch { /* storage may be blocked */ } }
  document.querySelectorAll('#length [data-length]').forEach((button) => {
    button.setAttribute('aria-pressed', String((button.dataset.length === 'endless') === noEnd));
  });
  $('goal-step').innerHTML = noEnd
    ? '<strong>Grow your town</strong> for as long as you like.'
    : `<strong>Grow your town</strong> for ${MODES.solo.years} years and earn up to 3 stars.`;
  $('duo-note').textContent = noEnd
    ? 'Take turns on this screen. Finish when you like, and the bigger city wins.'
    : `Take turns on this screen. The bigger city after ${MODES.duo.years} years wins.`;
}

function showMenu() {
  hideTileCard();
  $('budget-card').hidden = true;
  $('game').hidden = true;
  $('menu').hidden = false;
  syncBreeze();
  const text = readSave();
  const game = text && unpack(text);
  $('continue').hidden = !game;
  $('save-note').hidden = !text || Boolean(game);
  if (game) {
    const year = game.state.year - START_YEAR + 1;
    const when = game.state.over ? 'Your finished city'
      : game.state.endless ? `Year ${year}, keep going` : `Year ${year} of ${yearsOf(game.state)}`;
    $('continue-note').textContent = game.state.mode === 'solo' && game.name ? `${game.name} · ${when}` : when;
  }
  $(game ? 'continue' : 'play').focus({ preventScroll: true });
}

// What the info box says after switching tabs. It only talks about the cards in view.
const TAB_PROMPT = { town: 'Pick a road, home, shop or bank to place.', work: 'Pick a workplace to build.', civic: 'Pick a civic building to place.', fun: 'Fun: parks, music and movies.', travel: 'Travel: roads, avenues, bus stops, trains and boats.', land: 'Clear with the bulldozer, or plant trees, dig ponds, fill water or raise hills.', upgrades: 'Pick an upgrade for your city.' };
function tabMessage(tab) {
  if (!state || state.over) return message;
  if (inTab(tool, tab)) return helpFor(tool);
  return TAB_PROMPT[tab];
}

function nameOf(type) {
  return BUILDINGS[type].name.toLowerCase();
}

function helpFor(id) {
  if (id === 'clear') {
    return `Clears your own building for $10, a road for $${ROAD_CLEAR_COST}, a bridge for $10 or a mountain for $${MOUNTAINS.cost}. It does not use up a build, and no money comes back.`;
  }
  if (id === 'levelup') {
    const list = Object.keys(NEXT_LEVEL).filter((type) => levelOf(type) === 1).map(nameOf);
    return `Tap a finished ${list.slice(0, -1).join(', ')} or ${list.at(-1)} to level it up for $${LEVEL_UP_COSTS[0]} and 1 build. Levels 3 and 4 open at city level 4 and cost more. The old one keeps working until the new one is ready. Pick several (G) does more than one at once, and joins two or four of a kind.`;
  }
  if (LAND_TOOLS[id]) return LAND_TOOLS[id].help;
  if (ZONE_TOOLS[id]) return ZONE_TOOLS[id].help;
  if (id === 'powerline') return LINE.help;
  if (id === 'avenue') return AVENUE.help;
  const { help } = BUILDINGS[id];
  const months = monthsOf(state, id);
  return months ? `${help} Takes ${months} months to build.` : help;
}

function pickTool(id) {
  if (!toolOn(id)) return;
  clearPeek();
  marked = null;
  tool = id;
  if (id !== 'levelup') endPicking();
  if (!inTab(id, activeTab)) activeTab = TAB_OF[id] ?? activeTab;
  const locked = !LAND_IDS.includes(id) && !state.over && lockedReason(state, id);
  message = locked ? `${locked} You have ${stats(state, state.current).people}.` : helpFor(id);
  message = `${toolName(id)}, ${toolPrice(id)}. ${message}`; // The cards show no names, so this line does.
  render();
  // On a phone the cards scroll sideways: bring one picked with a key into view.
  const row = $('tools').getBoundingClientRect();
  const card = toolButtons[TOOLS.indexOf(id)].getBoundingClientRect();
  if (card.left < row.left) $('tools').scrollLeft += card.left - row.left;
  else if (card.right > row.right) $('tools').scrollLeft += card.right - row.right;
}

function renderTabs() {
  if (activeTab === 'zones' && !hasExtra(state, 'zones')) activeTab = TOOL_TABS[0].id;
  tabButtons.forEach((button, i) => {
    button.hidden = TOOL_TABS[i].id === 'zones' && !hasExtra(state, 'zones');
    button.setAttribute('aria-selected', TOOL_TABS[i].id === activeTab);
    const wanted = TOOL_TABS[i].id === wantedTab;
    button.classList.toggle('wanted', wanted && TOOL_TABS[i].id !== activeTab);
    if (wanted) button.title = $('demand-pill').textContent;
    else button.removeAttribute('title');
  });
  const allowedTools = new Set(TOOL_TABS.find((t) => t.id === activeTab)?.tools ?? []);
  toolButtons.forEach((button, i) => {
    button.hidden = !allowedTools.has(TOOLS[i]) || !toolOn(TOOLS[i]);
  });
  $('tools').hidden = activeTab === 'upgrades';
  $('upgrades').hidden = activeTab !== 'upgrades';
}

function setHovered(index) {
  if (hovered === index) return;
  const before = hovered;
  hovered = index;
  // Only the tile under the pointer or focus draws its ghost preview, so a redraw stays cheap.
  if (state) [before, index].forEach((i) => i != null && renderTile(tiles[i], i));
  updateRangeHighlight();
  updateMapTip();
}

// One small tooltip, shared by all tiles: what building here would give, or what a resource patch is for.
function updateMapTip() {
  const tip = $('map-tip');
  const preview = state && hovered != null && !state.over && !picking ? buildPreview(state, tool, hovered) : null;
  const kind = state && hovered != null && !state.tiles[hovered] && !state.mountains[hovered] ? state.land[hovered] : null;
  if (!preview && !kind) {
    tip.hidden = true;
    return;
  }
  const text = preview ? [preview.title, ...preview.lines].join('\n') : landTip(kind);
  if (tip.textContent !== text) tip.textContent = text;
  tip.classList.toggle('preview', Boolean(preview));
  tip.hidden = false;
  // Placed by what is on screen: under the spot, so the building preview stays clear, unless the panel is there.
  const wrap = tip.parentElement.getBoundingClientRect();
  const box = tiles[hovered].getBoundingClientRect();
  const half = tip.offsetWidth / 2 + 4;
  const x = Math.min(Math.max(box.left + box.width / 2, half), window.innerWidth - half);
  const floor = document.querySelector('.game > .panel').getBoundingClientRect().top;
  const below = box.bottom + 6 + tip.offsetHeight < floor;
  tip.style.left = `${x - wrap.left}px`;
  tip.style.top = `${(below ? box.bottom + 6 : box.top - box.height - tip.offsetHeight - 6) - wrap.top}px`;
}

// The tiles that show a range highlight or a badge now, so clearing them does not touch all 4096 tiles.
let highlighted = [];

function updateRangeHighlight() {
  highlighted.forEach((el) => {
    el.classList.remove('range-good', 'range-bad', 'gain-glow', 'harm-glow', 'doomed');
    el.querySelectorAll('.delta-badge').forEach((b) => b.remove());
  });
  highlighted = [];
  if (!state || state.over || hovered == null) return;
  // Stripes mark what the Bulldozer would take away.
  if (tool === 'clear' && act(state, tool, hovered).ok) {
    tiles[hovered].classList.add('doomed');
    highlighted.push(tiles[hovered]);
  }
  const type = tool === 'levelup' ? NEXT_LEVEL[state.tiles[hovered]?.type] : tool;
  if (!reachOf(state, type, hovered, state.current).length) return;
  const preview = act(state, tool, hovered);
  if (!preview.ok) return;
  // The badges show what happens once everything is ready.
  const without = whenFinished(state);
  const withIt = whenFinished(preview.state);

  // A factory that would get both coal and iron earns the supply bonus: say so on the tile being pointed at.
  if (tool === 'factory' && nextFactorySupplied(state, state.current)) {
    const bonus = document.createElement('span');
    bonus.className = 'delta-badge good bonus';
    bonus.setAttribute('aria-hidden', 'true');
    bonus.textContent = `Coal + iron: +$${supplyBonus(state, state.current)}/yr`;
    tiles[hovered].append(bonus);
    highlighted.push(tiles[hovered]);
  }
  const cls = tool === 'factory' ? 'range-bad' : 'range-good';
  for (const idx of reachOf(state, type, hovered, state.current)) {
    tiles[idx].classList.add(cls);
    highlighted.push(tiles[idx]);
    if (!isHome(state.tiles[idx])) continue;
    const diff = homeSize(withIt, idx) - homeSize(without, idx);
    if (diff === 0) continue;
    const badge = document.createElement('span');
    badge.className = `delta-badge ${diff > 0 ? 'good' : 'bad'}`;
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = diff > 0 ? `+${diff}` : `${diff}`;
    tiles[idx].classList.add(diff > 0 ? 'gain-glow' : 'harm-glow');
    tiles[idx].append(badge);
  }
}

// The Bulldozer is careful: on a touch screen the first tap only marks the spot, and big buildings ask first.
function tapTile(index) {
  if (picking) {
    togglePick(index);
    return;
  }
  const preview = tool === 'clear' && !state.over ? buildPreview(state, tool, index) : null;
  if (!preview) {
    marked = null;
    build(index);
    return;
  }
  if (lastPointer === 'touch' && marked !== index) {
    marked = index;
    peeked = index;
    setHovered(index);
    message = `${preview.title}. Tap again to clear it.`;
    render();
    return;
  }
  marked = null;
  const type = state.tiles[index]?.type;
  if (!state.mountains[index] && !lineOnTop(state, index) && BUILDINGS[type].months >= 4) {
    const name = BUILDINGS[type].name;
    ask({
      title: `Clear the ${name}?`,
      body: `It took ${monthsOf(state, type)} months to build. Clearing it costs $${priceOf(state, 'clear', index)}, and no money comes back.`,
      ok: 'Clear it',
      cancel: 'Keep it',
      onOk: () => build(index),
    });
    return;
  }
  build(index);
}

function build(index) {
  $('report').hidden = true;
  const parts = tool === 'clear' ? blockOf(state, index).length : 1;
  if (parts > 1 && !problemWith(state, tool, index)
    && !window.confirm(`Clear the whole ${BUILDINGS[state.tiles[index].type].name} for $${priceOf(state, tool, index)}?`)) return;
  const move = act(state, tool, index, monthMs / MONTH_MS);
  if (move.ok) {
    const before = stats(state, state.current);
    const after = stats(move.state, state.current);
    const earlier = state;
    const demolished = Boolean(state.mountains[index]);
    const hill = Boolean(state.mountains[index]?.hill);
    // No going back past a demolished mountain, or players could peek inside for free.
    if (demolished && !hill) {
      history = [];
    } else {
      history = [...history, state].slice(-UNDO_STEPS);
    }
    state = move.state;
    held = false;
    fresh = [index];
    bounced = changedHomes(earlier, state);
    const tile = state.tiles[index];
    if (demolished) {
      message = move.found
        ? `There was ${move.found.name} in the Mountain! Earned $${move.found.worth} from it.`
        : `The ${hill ? 'hill' : 'mountain'} is gone. This land is free now.`;
      if (move.found) showPop(index, `+$${move.found.worth}`);
    } else {
      message = tile && !isBuilt(state, tile)
        ? `${tile.from ? 'Leveling up to' : 'Building'} ${withArticle(nameOf(tile.type))}. It will be ready in ${readyMonth(tile)}.`
        : `Done${describeChange(before, after)}.`;
    }
    if (!demolished && usesBuild(tool) && !state.buildsLeft) message += ' No builds left, but you can still lay roads.';
    if (tool === 'factory' && harmsGreenery(earlier, index)) message += ' Parks, trees and flowers next to it will slowly wither.';
    if (isPark(tile) && tile.withers !== undefined && tool !== 'clear') message += ' The factory next to it will make it wither.';
    if (ZONE_TOOLS[tool]) message = `${toolName(tool)} marked. ${emptyWords()}`;
    playBuild(tool === 'avenue' || tool === 'powerline' || ZONE_TOOLS[tool] ? 'road' : tool);
    hideTileCard();
    save(); // A tab that is closed for using too much memory gets no chance to save.
  } else {
    fresh = [];
    bounced = [];
    const existing = state.tiles[index];
    selectedHouse = existing && existing.owner === state.current && (isClosed(state, existing) || (existing.type === 'house' && isBuilt(state, existing))) ? index : null;
    message = existing && !['clear', 'levelup', 'avenue', 'powerline'].includes(tool) ? inspectTile(index) : move.reason;
    if (state.mountains[index] && tool !== 'clear') message += ' It is under Land.';
  }
  render();
  if (!move.ok) {
    if (hasCard(index) && !['clear', 'levelup', 'avenue', 'powerline'].includes(tool)) showTileCard(index, 8000);
    else hideTileCard();
  }
}

const emptyWords = () => `${emptyZones(state, state.current)} of ${ZONE_LIMIT} empty zoned tiles used.`;

function buy(id) {
  $('report').hidden = true;
  const move = buyUpgrade(state, id);
  fresh = [];
  bounced = [];
  if (move.ok) {
    history.push(state);
    state = move.state;
    message = `You got ${UPGRADES[id].name}! ${UPGRADES[id].help}`;
    playBuild('road');
  } else {
    message = move.reason;
  }
  render();
}

function inspectTile(index) {
  const thoughts = neighbourLine(state, index);
  const value = dataView === 'value' ? landValue(state, index) : 0;
  const dark = unpowered(state, index) ? ' No power, so it pays half. A windmill, solar field or power line would help.' : '';
  const dry = unwatered(state, index) ? ' No water. A pump or water tower on this road would help.' : '';
  const bags = bagsAt(state, index);
  const rubbish = bags ? ` ${bags} ${bags === 1 ? 'bag' : 'bags'} waiting. A recycling yard or compost garden on a road nearby would help.` : '';
  return aboutTile(index) + rubbish + dry + dark + (thoughts ? ` ${thoughts}` : '') + (value ? ` Land value: ${value} ${value === 1 ? 'coin' : 'coins'}.` : '');
}

function aboutTile(index) {
  const tile = state.tiles[index];
  if (!tile) return 'Empty land.';
  const b = BUILDINGS[tile.type];
  if (isClosed(state, tile)) return `${b.name}: closed for repairs. It opens by itself in ${tile.closedUntil - monthsPlayed(state)} month(s), free, or repair it for $${REPAIR_COST}.`;
  if (!isBuilt(state, tile) && tile.from) return `${BUILDINGS[tile.from].name}: becoming ${withArticle(nameOf(tile.type))}, ready in ${readyMonth(tile)}. It keeps working until then.`;
  if (!isBuilt(state, tile)) return `${b.name}: being built, ready in ${readyMonth(tile)}.`;
  if (isHome(tile)) {
    const people = residents(state, index);
    const kind = tile.owner != null && state.mode === 'duo' ? `${CITY_NAMES[tile.owner]}'s ` : '';
    const rent = forRent(state, index) ? ' For rent until a family moves back.' : '';
    return `${kind}${b.name}: ${people} people living here (${b.help}) ${moodTip(state, index)} ${wellbeingTip(state, index)}${rent}`;
  }
  if (kindOf(tile.type) === 'factory') {
    const extra = supply(state, tile.owner).supplied > 0 ? ` Coal & iron bonus +$${supplyBonus(state, tile.owner)}/yr!` : '';
    const upgrade = tile.type === 'factory' && tile.owner === state.current && !state.over ? ` Level it up to a Clean Factory for $${levelUpCost(tile.type)}.` : '';
    const clean = tile.type === 'cleanfactory' ? ' It makes less smoke.' : '';
    return `${b.name}: ${jobsOf(state, kindOf(tile.type), tile.owner)} jobs at $${b.pay}/yr.${clean}${extra}${upgrade}`;
  }
  if (isPark(tile) && tile.withers !== undefined) {
    return wither(state, index) < 1
      ? 'Park: withering, because a factory is next to it. Soon it will not help homes.'
      : 'Park: withered, so it does not help homes. It grows back if the factory next to it is cleared.';
  }
  if (tile.type === 'busstop') {
    const line = linesOf(state).find((l) => l.stops.includes(index));
    return `${b.name}: ${line ? `On a bus line with ${line.stops.length} stops.` : 'Put another stop beside the same road to make a line.'}`;
  }
  if (tile.type === 'halt' || tile.type === 'station') {
    const line = linesOf(state).find((l) => l.kind === 'rail' && l.stops.includes(index));
    const words = line ? `On a train line with ${line.stops.length} stations.` : 'Join it by track to another station to make a train line.';
    if (tile.type === 'halt') return `${b.name}: ${words}`;
  }
  if (tile.type === 'road' && tile.rail) return `Level crossing: a road and a track. Traffic: ${TRAFFIC_WORDS[trafficLevel(state, index)]}.`;
  if (tile.type === 'highway') return `${b.name}: ${b.help} Traffic: ${TRAFFIC_WORDS[trafficLevel(state, index)]}.`;
  if (tile.type === 'road') {
    const traffic = TRAFFIC_WORDS[trafficLevel(state, index)];
    return `${tile.lanes === 2 ? `${AVENUE.name}: ${AVENUE.help}` : `${b.name}: ${b.help}`} Traffic: ${traffic}.`;
  }
  const next = NEXT_LEVEL[tile.type];
  const canUpgrade = next && tile.owner === state.current && !state.over;
  return `${b.name}: ${b.help}${canUpgrade ? ` Level it up to ${withArticle(nameOf(next))} for $${levelUpCost(tile.type)}.` : ''}${levelOf(tile.type) > 1 ? ` Level ${levelOf(tile.type)} of 4.` : ''}`;
}

// Homes that were there already and got bigger or smaller.
function changedHomes(before, after) {
  return tiles.map((_, index) => index).filter((index) => {
    const tile = before.tiles[index];
    return isHome(tile) && isBuilt(before, tile) && after.tiles[index]
      && residents(after, index) !== residents(before, index);
  });
}

const withArticle = (noun) => `${/^[aeiou]/.test(noun) ? 'an' : 'a'} ${noun}`;

const readyMonth = (tile) => MONTHS[tile.ready % MONTHS.length];

function describeChange(before, after) {
  const signed = (n) => (n > 0 ? `+${n}` : `${n}`);
  const changes = [];
  if (after.people !== before.people) changes.push(`${signed(after.people - before.people)} people`);
  if (after.jobs !== before.jobs) changes.push(`${signed(after.jobs - before.jobs)} jobs`);
  if (after.people < after.jobs) changes.push('some jobs need more people');
  else if (after.people > after.jobs) changes.push('some people need jobs');
  return changes.length ? `: ${changes.join(', ')}` : '';
}

function undo() {
  if (!history.length) return;
  state = history.pop();
  clearPeek(); // A road that is back must not come back marked for the Bulldozer.
  marked = null;
  picks = [];
  fresh = [];
  bounced = [];
  message = 'Took that back.';
  playUndo();
  render();
}

function toggleSound() {
  const muted = setMuted(!isMuted());
  const btn = $('sound-toggle');
  btn.textContent = muted ? 'Muted' : 'SFX';
  btn.setAttribute('aria-pressed', !muted);
  syncBreeze();
}

// The breeze: one overlay of drifting leaves plus a very quiet wind sound. Both rest when nobody sees the game.
let breezeSeason = '';
function syncBreeze() {
  const game = $('game');
  const inGame = !game.hidden;
  const hidden = document.hidden;
  const layer = $('breeze');
  const season = game.dataset.season || 'summer';
  if (inGame && season !== breezeSeason) {
    breezeSeason = season;
    layer.innerHTML = breezeHtml(season);
  }
  layer.dataset.on = String(breezeOn({ inGame, hidden, far: game.dataset.far === 'true' }));
  setWind(windGain({ muted: isMuted(), inGame, hidden }));
}
document.addEventListener('visibilitychange', syncBreeze);

function toggleView() {
  view = view === 'iso' ? 'flat' : 'iso';
  const btn = $('view-toggle');
  btn.textContent = view === 'iso' ? '2.5D' : 'Flat';
  btn.setAttribute('aria-pressed', view === 'iso');
  $('rotate-controls').hidden = view !== 'iso';
  carsKey = '';
  render();
  sizeIso();
  centerOnBridge();
}

// Turns the 2.5D camera a quarter turn (1 clockwise, -1 counterclockwise) and keeps the same part of the map in the middle.
function rotateMap(dir) {
  if (view !== 'iso' || $('game').hidden) return;
  const frame = $('map-frame');
  const wrap = frame.querySelector('.map-wrap');
  const inWrap = wrap.offsetWidth > 0 && wrap.offsetHeight > 0;
  // The game point in the middle of the screen now (the inverse of isoPoint, then of the turn).
  let middle = null;
  if (inWrap) {
    const x = ((frame.scrollLeft + frame.clientWidth / 2 - wrap.offsetLeft) / wrap.offsetWidth) * ISO.viewW;
    const y = ((frame.scrollTop + frame.clientHeight / 2 - wrap.offsetTop) / wrap.offsetHeight) * ISO.viewH;
    const [sum, diff] = [(y - ISO.originY) / (ISO.th / 2), (x - ISO.originX) / (ISO.tw / 2)];
    middle = unrotatePoint((sum + diff) / 2, (sum - diff) / 2, turn, COLS);
  }
  turn = (turn + dir + 4) % 4;
  carsKey = '';
  render();
  if (middle) {
    const pt = project(...middle);
    frame.scrollLeft = Math.max(0, wrap.offsetLeft + (pt.x / ISO.viewW) * wrap.offsetWidth - frame.clientWidth / 2);
    frame.scrollTop = Math.max(0, wrap.offsetTop + (pt.y / ISO.viewH) * wrap.offsetHeight - frame.clientHeight / 2);
  }
  renderMinimap();
}

function showPayoutPop(player, paid) {
  if (paid <= 0) return;
  const targets = [];
  state.tiles.forEach((tile, idx) => {
    if (tile?.owner === player && (isHome(tile) || BUILDINGS[tile.type].jobs)) {
      targets.push(idx);
    }
  });
  const anchor = targets.length ? targets[Math.floor(targets.length / 2)] : Math.floor(ROWS / 2) * COLS + Math.floor(COLS / 2);
  showPop(anchor, `+$${paid}`);
}

// Floats a short text up from a tile.
function showPop(index, text) {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  const pop = document.createElement('span');
  pop.className = 'float-pop';
  pop.textContent = text;
  if (view === 'iso') {
    const pt = project(col + 0.5, row + 0.2);
    pop.style.left = `${(pt.x / ISO.viewW) * 100}%`;
    pop.style.top = `${(pt.y / ISO.viewH) * 100}%`;
  } else {
    pop.style.left = `${((col + 0.5) / COLS) * 100}%`;
    pop.style.top = `${((row + 0.35) / ROWS) * 100}%`;
  }
  pop.addEventListener('animationend', () => pop.remove());
  $('pops').append(pop);
}

// Time stands still in the menu, behind a dialog, and while the page is out of sight.
function tick() {
  const now = performance.now();
  // A device waking from sleep can report a huge gap, which should not skip months.
  const passed = Math.min(now - lastTick, 1000);
  lastTick = now;
  if (!state || state.over || $('game').hidden || $('dialog').open || document.hidden) return;
  if (paused || held) return;
  if ($('report').getClientRects().length) return; // The clock waits while the Mayor's Report is on screen.
  if (!$('budget-card').hidden) return; // And while Town money is open.
  monthMs += passed * speed;
  if (monthMs >= MONTH_MS) {
    monthMs -= MONTH_MS;
    nextMonth();
  } else {
    renderClock();
    renderProgress();
  }
}

function setSpeed(value, save = true) {
  speed = parseSpeed(value);
  if (save) { try { localStorage.setItem(SPEED_KEY, String(speed)); } catch { /* storage may be blocked */ } }
  document.querySelectorAll('#speed [data-speed]').forEach((button) => {
    const on = Number(button.dataset.speed) === speed;
    button.setAttribute('aria-checked', String(on));
    button.tabIndex = on ? 0 : -1;
  });
  if (state) renderClock();
}

function togglePause() {
  if (!state || state.over) return;
  held = false;
  paused = !paused;
  renderClock();
}

function nextMonth() {
  const turnEnds = monthsLeft(state) === 1;
  const before = state;
  state = advanceMonth(state);
  const opened = describeOpenings(before);
  state.money.forEach((money, player) => {
    showPayoutPop(player, money - before.money[player]);
    yearBook.earned[player] += money - before.money[player];
  });
  const levelled = state.levels.findIndex((level, player) => level > before.levels[player]);
  if (levelled >= 0) people.wave(levelled);
  if (!turnEnds) {
    // Undo must not turn back the clock or keep pay from a building that was taken back,
    // so the months also pass in the cities it can go back to.
    history = history.map(advanceMonth);
    if (opened) message = opened;
    else if (message === idleMessage || !message) message = idleMessage = statusTip(state);
    render();
    return;
  }
  history = [];
  hovered = null;
  endPicking();
  closeBudget();
  // A loan payment is not part of what the city earned.
  const paid = (budgetOf(before, before.current).loan?.owed ?? 0) - (budgetOf(state, before.current).loan?.owed ?? 0);
  yearBook.earned[before.current] += paid;
  message = state.mode === 'duo'
    ? `${CITY_NAMES[state.current]}, your turn. You have ${buildsPerTurn(state)} new builds.`
    : `Happy ${state.year}! You have ${buildsPerTurn(state)} new builds.`;
  sortUpgrades();
  if (opened) message += ` ${opened}`;
  idleMessage = message; // Replaced by a tip a month later, if nothing else has been said.
  if (state.over) {
    message = state.endless ? 'The game is finished!' : 'That was the last year. Everything is finished!';
    scoreLog = addScore(scoreLog, result(state).scores);
    playWin();
  } else {
    if (state.mode === 'solo' || state.current === 0) {
      scoreLog = addScore(scoreLog, result(state).scores);
    }
    if (state.mode === 'duo') {
      showTurnBanner(state.current);
      requestAnimationFrame(centerOnHome);
    }
    playTurn();
  }
  if (state.over) $('report').hidden = true;
  else showReport(before.current, paid);
  render();
  save();
  if (state.over) showResult();
}

// What has happened since each city's last report: money earned (before anything was spent) and the people it had then.
let yearBook = newYearBook();
function newYearBook(from) {
  return { earned: (from?.money ?? [0, 0]).map(() => 0), people: (from?.money ?? [0, 0]).map((_, player) => (from ? stats(from, player).people : 0)) };
}

// The Mayor's Report: a postcard in the corner after every turn. The clock waits while it is up, so nobody misses a
// month by reading. It leaves by itself, goes away with the next tap or build, and can be turned off in the menu.
const REPORT_KEY = 'metrocity-report';
let reportsOn = true;
try { reportsOn = localStorage.getItem(REPORT_KEY) !== 'off'; } catch { /* storage may be blocked */ }
let reportTimer = 0;
function showReport(player, paid = 0) {
  const { people: now } = stats(state, player);
  const grown = now - yearBook.people[player];
  const earned = Math.round(yearBook.earned[player]);
  yearBook.people[player] = now;
  yearBook.earned[player] = 0;
  people.wave(player);
  if (!reportsOn) return;
  const quote = quoteFor(state, player);
  const card = $('report');
  card.dataset.player = player;
  const town = state.mode === 'duo' ? CITY_NAMES[player] : cityName;
  card.innerHTML = `<span class="mayor-face">${mayorPicture(mayorMood(state, player), newSeason())}</span>
    <h2>Mayor's Report<span class="report-town"></span>${state.mode === 'duo' ? '' : ` ${state.year - 1}`}</h2>
    <button type="button" class="report-close" aria-label="Close the report">×</button>
    <p class="report-sums"><b>${signed(earned)}</b> earned <b>${grown < 0 ? '−' : '+'}${Math.abs(grown)}</b> people</p>
    ${budgetReport(state, player, paid) ? `<p class="report-budget">${budgetReport(state, player, paid)}</p>` : ''}
    <p class="report-goal"><b>Next:</b> ${nextGoal(state, player)}</p>
    ${quote ? `<p class="report-quote">“${quote.text}” <span>${quote.name}</span></p>` : ''}
    <p class="report-wait">The clock waits while you read.</p>`;
  if (town) card.querySelector('.report-town').textContent = ` · ${town}`;
  card.hidden = false;
  clearTimeout(reportTimer);
  reportTimer = setTimeout(() => { card.hidden = true; }, 9000);
}

// A small toast for town news: it fades away by itself, or the × puts it away at once.
function showNews(text, ms, icon) {
  const toast = $('news');
  const words = document.createElement('span');
  words.textContent = text;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'news-close';
  close.setAttribute('aria-label', 'Close the news');
  close.textContent = '×';
  close.addEventListener('click', () => { toast.hidden = true; });
  toast.replaceChildren(words, close);
  if (icon) toast.insertAdjacentHTML('afterbegin', `<span class="news-icon" aria-hidden="true">${icon}</span>`);
  toast.classList.remove('leaving');
  toast.hidden = false;
  clearTimeout(newsTimer);
  // Time only counts while the news can be seen: on a phone it waits behind the Mayor's Report.
  let left = ms;
  const tick = () => {
    if (getComputedStyle(toast).visibility !== 'hidden') left -= 250;
    if (left > 0) {
      newsTimer = setTimeout(tick, 250);
      return;
    }
    toast.classList.add('leaving');
    newsTimer = setTimeout(() => { toast.hidden = true; }, 600);
  };
  newsTimer = setTimeout(tick, 250);
}

// The season that began this month, or ''. The Mayor dresses up for that month.
const newSeason = () => (SEASONS[state.month].id !== SEASONS[(state.month + 11) % 12].id ? SEASONS[state.month].id : '');

function carryOn() {
  if (!state?.over) return;
  state = keepPlaying(state);
  history = [];
  monthMs = 0;
  paused = false;
  held = false;
  message = state.mode === 'solo'
    ? 'On you go! Your stars are yours to keep.'
    : `On you go! ${state.record.winner === null ? 'The first game was a tie.' : `${CITY_NAMES[state.record.winner]} keeps its win.`} ${CITY_NAMES[0]} starts.`;
  idleMessage = message;
  render();
  save();
}

function askToFinish() {
  ask({
    title: 'Finish this game?',
    body: `<p>${state.current === 0 ? 'Each city gets one more turn' : `${CITY_NAMES[1]} finishes this turn`}, then the bigger city wins.</p>`,
    ok: 'Finish game',
    cancel: 'Not yet',
    onOk: () => {
      state = finishGame(state);
      history = history.map(finishGame); // Undo does not take this back.
      message = `The game ends after ${CITY_NAMES[1]}'s turn.`;
      render();
      save();
    },
  });
}

function finishTurn() {
  if (!state || state.over) return;
  monthMs = 0;
  const remaining = monthsLeft(state);
  for (let i = 0; i < remaining; i++) {
    nextMonth();
    if (state.over) break;
  }
}

function showTurnBanner(player) {
  const banner = $('turn-banner');
  banner.textContent = `${CITY_NAMES[player]}'s turn!`;
  banner.dataset.player = player;
  banner.hidden = false;
  clearTimeout(turnTimer);
  turnTimer = setTimeout(() => { banner.hidden = true; }, 1900);
}

function describeWithered(before) {
  const count = state.tiles.filter((tile, index) => isPark(tile) && wither(state, index) === 1 && wither(before, index) < 1).length;
  return count ? `${count === 1 ? 'A park' : `${count} parks`} next to a factory withered and cannot help homes now.` : '';
}

// Says which buildings were finished since the earlier state, and pops them into view.
function describeOpenings(before) {
  bounced = changedHomes(before, state);
  fresh = tiles.map((_, index) => index).filter((index) => {
    const tile = state.tiles[index];
    return tile && isBuilt(state, tile) && !isBuilt(before, tile);
  });
  state.money.forEach((_, player) => people.inspect(player, fresh.filter((index) => state.tiles[index].owner === player && state.tiles[index].type !== 'road')));
  return state.money.map((_, player) => {
    const names = fresh
      .filter((index) => state.tiles[index].owner === player && (state.tiles[index].block ?? index) === index)
      .map((index) => BUILDINGS[state.tiles[index].type].name.toLowerCase());
    const more = supply(state, player).supplied - supply(before, player).supplied;
    // Mines are shared, so a city can get this bonus from what the other one opened.
    const wheat = grinding(state, player).income - grinding(before, player).income;
    const bonuses = [];
    if (more > 0) bonuses.push(`Coal and iron now reach ${state.mode === 'duo' ? `${CITY_NAMES[player]}'s` : 'your'} factory: +$${more * supplyBonus(state, player)} a year!`);
    if (wheat > 0) bonuses.push(`${state.mode === 'duo' ? `${CITY_NAMES[player]}'s mills` : 'Your mills'} grind more wheat: +$${wheat} a year!`);
    const bonus = bonuses.join(' ');
    if (!names.length) return bonus;
    const whose = state.mode === 'duo' ? `${CITY_NAMES[player]}'s` : 'Your';
    const what = names.length === 1 ? `${names[0]} is` : `${names.slice(0, -1).join(', ')} and ${names.at(-1)} are`;
    const ready = `${whose} ${what} ready${describeChange(stats(before, player), stats(state, player))}.`;
    return bonus ? `${ready} ${bonus}` : ready;
  }).concat(describeWithered(before)).filter(Boolean).join(' ');
}

function showResult() {
  const { scores, stars, winner } = result(state);
  const chart = growthChart(chartSeries(scoreLog, scores), CITY_NAMES, state.mode);
  let title;
  let body;
  if (state.scenario) {
    try { localStorage.setItem(STARS_KEY, JSON.stringify(bestStars(readBest(), state.scenario, stars))); } catch { /* storage may be blocked */ }
    title = ['A good first try!', 'One goal done!', 'Two goals done!', 'Every goal done!'][stars];
    body = `<p class="stars">${starRow(stars)}</p>${goalList(state)}<p>You scored ${scores[0]} points.</p>${chart}`;
  } else if (state.mode === 'solo') {
    title = ['A good first try!', 'A lovely town!', 'A busy city!', 'A superstar city!'][stars];
    const goals = starGoals(state);
    const next = goals[stars];
    body = `
      <p class="stars" role="img" aria-label="${stars} of ${goals.length} stars">${
        goals.map((_, i) => `<span class="${i < stars ? 'won' : ''}">★</span>`).join('')}</p>
      <p>You scored ${scores[0]} points.${next ? ` The next star is at ${next}.` : ''}</p>${chart}`;
  } else {
    title = winner === null ? 'It is a tie!' : `${CITY_NAMES[winner]} wins!`;
    body = `<p>${CITY_NAMES.map((name, i) => `${name}: ${scores[i]} points`).join('<br>')}</p>${chart}`;
  }
  const played = EXTRAS.filter(({ id }) => hasExtra(state, id)).map((extra) => extra.name);
  if (played.length) body += `<p>Extra challenges: ${played.join(', ')}</p>`;
  ask({
    title, body, ok: 'Play again', cancel: 'Look at the map', onOk: () => (state.scenario ? startScenario(state.scenario) : start(state.mode, state.endless, cityName, state.extras)),
    extra: 'Keep playing', onExtra: carryOn,
  });
}

// extra: a third choice, if there is one.
function ask({ title, body, ok, cancel, onOk, extra, onExtra }) {
  $('dialog-title').textContent = title;
  $('dialog-body').innerHTML = body;
  $('dialog-ok').textContent = ok;
  $('dialog-cancel').hidden = !cancel;
  $('dialog-cancel').textContent = cancel ?? '';
  $('dialog-ok').onclick = () => {
    $('dialog').close();
    onOk();
  };
  $('dialog-extra').hidden = !extra;
  $('dialog-extra').textContent = extra ?? '';
  $('dialog-extra').onclick = () => {
    $('dialog').close();
    onExtra?.();
  };
  $('dialog').showModal();
}

// Back to the start screen. The city is saved, and Play asks before replacing it.
function quit() {
  save();
  showMenu();
}

// Only one tile is in the tab order; arrow keys move between tiles.
function moveFocus(index) {
  tiles[focused].tabIndex = -1;
  focused = index;
  tiles[focused].tabIndex = 0;
}

function onMapKey(event) {
  // Arrows go the way they point on screen, so with the 2.5D map turned they turn the game's directions.
  const dir = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(event.key);
  if (dir < 0) return;
  event.preventDefault();
  const next = beside(focused, view === 'iso' ? unrotateDir(dir, turn) : dir);
  if (next < 0) return;
  // A tile out of view is not on the page until it is brought back, so it could not take the focus.
  if (tiles[next].hasAttribute('data-off')) {
    tiles[next].removeAttribute('data-off');
    if (skipped[next]) renderTile(tiles[next], next);
  }
  tiles[next].focus();
}

// Stacking order of a car in 2.5D: the z-index of the tile it is on (row + col + 2, see updateTile). The drive animation
// slides it along its route, so buildings nearer the camera cover it and it covers the road behind.
const isoDepth = (depth) => Math.round(depth + 1.5);

// Tiles a second at most, and tiles of route for each car, in each view.
const CAR_PACE = { iso: { top: 3, spacing: 32 }, flat: { top: 1.1, spacing: 11 } };
let routes = []; // The loops the cars drive, see traffic.js.
let junctions = new Set();
let nextCar = 0;
const BUS_HALF = 0.3;
const TRAINS_MAX = 4;
let trains = [];
const isPaved = (tile) => tile?.type === 'road' || tile?.type === 'highway';
const CAR_HALF = 0.19; // Half the length of a car and of a semi-truck, in tiles.
const SEMI_HALF = 0.35;
const TICK = 100; // Milliseconds between looks at who has to wait.

const now = () => document.timeline.currentTime ?? 0;
// How far a car is into its route, in seconds. A waiting car stays where it stopped.
const carTime = (car) => car.stopped ?? (now() - car.start) / 1000;
// Where a car is this many seconds from now.
const carPose = (car, later = 0) => poseAt(routes[car.route], carTime(car) + later);

// Runs or holds a car's animation. Cars that wait, or are out of view, are paused.
function runCar(car) {
  if (car.stopped !== null) {
    car.drive.pause();
    car.drive.currentTime = car.stopped * 1000;
  } else if (car.element.hasAttribute('data-off')) {
    car.drive.pause();
  } else {
    // Setting the start time again picks up where the car would be by now, so cars keep their spacing.
    car.drive.startTime = car.start;
    if ('paused' in car.drive) car.drive.paused = false;
  }
}

// Stops cars before a junction that is taken, or behind a car that waits, and starts them again.
let lookedAt = 0;
function steerCars() {
  if (document.hidden || !traffic.length) return;
  const passed = Math.min(0.5, (now() - lookedAt) / 1000);
  lookedAt = now();
  for (const car of traffic) car.time = carTime(car);
  giveWay(routes, traffic, junctions, (TICK * 2) / 1000, passed);
  for (const car of traffic) {
    if (car.go === (car.stopped === null)) continue;
    if (car.go) car.start = now() - car.stopped * 1000;
    car.stopped = car.go ? null : car.time;
    runCar(car);
  }
}
setInterval(steerCars, TICK);

// The drive animation of one car: along its route and facing the way it goes on screen.
function driveFrames({ points, times, seconds }) {
  let angle = null;
  return points.map((p, i) => {
    let at;
    let heading = p.h;
    if (view === 'iso') {
      const along = (p.h * Math.PI) / 180;
      const a = project(p.x, p.y);
      const b = project(p.x + Math.cos(along) * 0.1, p.y + Math.sin(along) * 0.1);
      heading = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      at = [a.x / ISO.viewW, a.y / ISO.viewW];
    } else {
      at = [p.x / COLS, p.y / ROWS];
    }
    angle = angle === null ? heading : angle + ((((heading - angle + 180) % 360) + 360) % 360) - 180;
    // cqw (the map's width) lets the cars move with `translate`, which does not redo the page layout every frame.
    return { offset: i === points.length - 1 ? 1 : times[i] / seconds, translate: `${at[0] * 100}cqw ${at[1] * 100}cqw`, rotate: `${angle.toFixed(1)}deg` };
  });
}

// On a touch screen, cars are moved in steps by code, not by an animation: every animated car makes the browser
// keep more of the map in graphics memory, and an iPad closes a tab that asks for too much.
const stepCars = !window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// Stands in for an element's animation, with the same three controls that runCar uses.
function steppedDrive(element, frames, duration) {
  const xy = (frame) => frame.translate.split(' ').map(parseFloat);
  return {
    startTime: 0,
    currentTime: 0,
    paused: false,
    pause() { this.paused = true; },
    step() {
      const at = this.paused ? this.currentTime : now() - this.startTime;
      const offset = ((((at % duration) + duration) % duration) / duration) || 0;
      let i = 1;
      while (i < frames.length - 1 && frames[i].offset < offset) i++;
      const [a, b] = [frames[i - 1], frames[i]];
      const f = Math.min(1, Math.max(0, (offset - a.offset) / (b.offset - a.offset || 1)));
      const [[ax, ay], [bx, by]] = [xy(a), xy(b)];
      element.style.translate = `${ax + (bx - ax) * f}cqw ${ay + (by - ay) * f}cqw`;
      element.style.rotate = `${parseFloat(a.rotate) + (parseFloat(b.rotate) - parseFloat(a.rotate)) * f}deg`;
    },
  };
}
if (stepCars) {
  setInterval(() => {
    if (document.hidden || $('game').hidden) return;
    for (const car of traffic) if (!car.element.hasAttribute('data-off')) car.drive.step();
  }, TICK);
}

function renderCars() {
  const lines = linesOf(state);
  const nextKey = `${view}${turn}:${lines.map((l) => l.stops).join(';')}:${state.tiles.map((t, i) => (hasTrack(t) ? `r${trafficLevel(state, i)}` : isPaved(t) ? trafficLevel(state, i) : '.')).join('')}`;
  if (nextKey === carsKey) return;
  carsKey = nextKey;

  // Cars already out stay where they are, as long as their road is still there.
  const old = traffic.map((car) => ({ ...carPose(car), car }));
  const pace = CAR_PACE[view === 'iso' ? 'iso' : 'flat'];
  // Cars drive on roads, level crossings and highways.
  const roadAt = (col, row) => isPaved(state.tiles[row * COLS + col]);
  const joins = (col, row, nextCol, nextRow) => joined(state.tiles, row * COLS + col, nextRow * COLS + nextCol);
  routes = paceRoutes(findRoutes(roadAt, COLS, ROWS, joins), pace, (index) => trafficLevel(state, index));
  junctions = findJunctions(roadAt, COLS, ROWS, joins);
  const layer = $('cars');
  layer.textContent = '';
  const busOn = busRoutes(lines, routes.map((route) => route.points));
  traffic = placeOnRoutes(routes, old, pace.spacing).map(({ route, time, car }) => {
    const id = car?.id ?? nextCar++;
    const color = car?.color ?? CAR_COLORS[id % CAR_COLORS.length];
    // The first car on a line's loop is its bus.
    const bus = busOn.includes(route);
    if (bus) busOn.splice(busOn.indexOf(route), 1);
    const semi = !bus && (car?.semi ?? Math.random() < SEMI_CHANCE);
    const element = document.createElement('span');
    element.className = `car cab-right${view === 'iso' ? ' car-iso' : ''}${semi ? ' semi' : ''}${bus ? ' bus' : ''}`;
    element.style.setProperty('--car-color', color);
    layer.append(element);
    const frames = driveFrames(routes[route]);
    const duration = routes[route].seconds * 1000;
    const drive = stepCars ? steppedDrive(element, frames, duration) : element.animate(frames, { duration, iterations: Infinity });
    const start = now() - time * 1000;
    drive.startTime = start;
    drive.step?.();
    const half = bus ? BUS_HALF : semi ? SEMI_HALF : CAR_HALF;
    return { id, color, semi, half, route, start, stopped: null, waited: car?.waited, element, drive };
  });
  // One train goes to and fro on each train line.
  trains = lines.filter((l) => l.kind === 'rail').slice(0, TRAINS_MAX).map((l) => trainPath(state, l)).filter((path) => path.length > 1).map((path) => {
    const route = trainRoute(path);
    const element = document.createElement('span');
    element.className = `car train${view === 'iso' ? ' car-iso' : ''}`;
    layer.append(element);
    const drive = element.animate(driveFrames(route), { duration: route.seconds * 1000, iterations: Infinity });
    drive.startTime = 0;
    return { element, route, drive };
  });
  steerCars();
  placeCars();
}

// Which tile a car is on decides what covers it. Animating z-index in CSS kept the whole page busy on every frame,
// so it is set here when it changes, and cars out of view are paused.
function placeCars() {
  if (view !== 'iso' || !sight || document.hidden) return;
  trains.forEach(({ element, route, drive }) => {
    const { x, y } = poseAt(route, (drive.currentTime ?? 0) / 1000);
    const depth = String(isoDepth(depthOf(x, y)));
    if (element.style.zIndex !== depth) element.style.zIndex = depth;
  });
  traffic.forEach((car) => {
    const { x, y } = carPose(car);
    const point = project(x, y);
    const [fx, fy] = [point.x / ISO.viewW, point.y / ISO.viewH];
    const off = fx < sight.left || fx > sight.right || fy < sight.top || fy > sight.bottom;
    if (off !== car.element.hasAttribute('data-off')) {
      car.element.toggleAttribute('data-off', off);
      runCar(car);
    }
    const depth = String(isoDepth(depthOf(x, y)));
    if (car.element.style.zIndex !== depth) car.element.style.zIndex = depth;
  });
}
setInterval(placeCars, 125); // The same beat as the turning things, see styles.css.

// Whether someone can cross from a to b in this many seconds without a car coming by.
function roadIsClear(a, b, seconds) {
  const crossesRow = Math.abs(b.row - a.row) > Math.abs(b.col - a.col);
  const [along, across] = crossesRow ? ['col', 'row'] : ['row', 'col'];
  const axis = { col: 'x', row: 'y' };
  const [low, high] = [Math.min(a[across], b[across]), Math.max(a[across], b[across])];
  return traffic.every((car) => {
    for (let later = 0; later <= seconds + 0.1; later += 0.1) {
      const at = carPose(car, later);
      if (at[axis[across]] >= low && at[axis[across]] <= high && Math.abs(at[axis[along]] - a[along]) < CAR_SPACE) return false;
    }
    return true;
  });
}

// Working out who walks where can take a while in a big city, so it waits until the change is on screen.
let peopleWaiting = false;
function syncPeopleSoon() {
  if (peopleWaiting) return;
  peopleWaiting = true;
  requestAnimationFrame(() => setTimeout(() => {
    peopleWaiting = false;
    if (state && !$('game').hidden) people.sync(state, view, turn);
  }));
}

function render() {
  $('game').dataset.player = state.current;
  $('game').dataset.mode = state.mode;
  // The minimap key names a second city only when there is one.
  $('key-p1').textContent = state.mode === 'duo' ? 'P1' : 'You';
  $('key-p2').hidden = state.mode !== 'duo';
  $('game').dataset.view = view;
  $('game').dataset.theme = night ? 'night' : 'day';
  renderClock();
  // Setting the same text again would make screen readers repeat it every month.
  if ($('message').textContent !== message) $('message').textContent = message;
  renderPickUi();
  renderPlayers();
  renderBudget();
  renderDemand();
  renderDataView();
  renderTiles();
  renderBars();
  renderProgress();
  renderCars();
  if (!$('tile-card').hidden) fillTileCard();
  syncPeopleSoon();
  renderBoats();
  renderWeather();
  updateRangeHighlight();
  updateMapTip();
  updateUpgradeBtn();
  renderMinimap();
  checkNews();
  renderTabs();
  const counts = buildingCounts(state, state.current, firstRoads(state.map).length);
  toolButtons.forEach((button, i) => {
    renderTool(button, TOOLS[i], counts[TOOLS[i]]);
  });
  renderUpgrades();
  hints.refresh();
  $('undo').disabled = !history.length;
  const endBtn = $('end-turn');
  // Once the game is over, this button carries it on.
  endBtn.textContent = state.over ? 'Keep playing' : state.mode === 'duo' ? 'End turn' : 'End year';
  $('finish-game').hidden = !(state.endless && state.mode === 'duo' && !state.over);
  $('finish-game').disabled = Boolean(state.finishing);
  $('finish-game').textContent = state.finishing ? 'Last turns' : 'Finish game';
  const canStillBuild = state.buildsLeft > 0 && TOOLS.some((id) => !LAND_IDS.includes(id) && toolOn(id) && usesBuild(id) && !lockedReason(state, id) && canAfford(state, id));
  const doneBuilding = !state.over && !canStillBuild;
  endBtn.classList.toggle('not-ready', !state.over && canStillBuild);
  endBtn.classList.toggle('ready-pulse', doneBuilding);
  $('game').classList.toggle('zero-builds', doneBuilding);
  // The same build-slot dots as the city card, right by the button.
  let dots = $('end-pips');
  if (!dots) {
    dots = document.createElement('span');
    dots.id = 'end-pips';
    dots.className = 'pips end-pips';
    dots.setAttribute('role', 'img');
    endBtn.append(dots);
  }
  dots.hidden = state.over;
  dots.setAttribute('aria-label', buildsLabel());
  dots.innerHTML = pipsHtml(state.over ? 0 : state.buildsLeft);
  renderClock();
}

function toggleNight() {
  night = !night;
  const btn = $('night-toggle');
  btn.textContent = night ? 'Night' : 'Day';
  btn.setAttribute('aria-pressed', night);
  render();
}

function updateUpgradeBtn() {
  const btn = $('upgrade-btn');
  const tile = selectedHouse != null ? state.tiles[selectedHouse] : null;
  if (tile?.owner === state.current && isClosed(state, tile)) {
    btn.hidden = false;
    btn.textContent = `Repair ($${REPAIR_COST})`;
    btn.disabled = state.money[state.current] < REPAIR_COST;
    return;
  }
  const valid = !state.over && tile?.type === 'house' && tile.owner === state.current && isBuilt(state, tile);
  if (!valid) {
    btn.hidden = true;
    return;
  }
  btn.hidden = false;
  btn.textContent = `Upgrade ($${houseUpgradePrice(state)})`;
  btn.disabled = state.buildsLeft < 1 || state.money[state.current] < houseUpgradePrice(state);
}

function doUpgrade() {
  if (selectedHouse == null) return;
  if (isClosed(state, state.tiles[selectedHouse])) return doRepair(selectedHouse);
  const move = upgradeHouse(state, selectedHouse, monthMs / MONTH_MS);
  if (move.ok) {
    history.push(state);
    state = move.state;
    fresh = [selectedHouse];
    selectedHouse = null;
    message = 'Upgrading house into an apartment!';
    playBuild('apartment');
  } else {
    message = move.reason;
  }
  render();
}

function sailboatSvg(stripe) {
  return `<svg viewBox="0 0 24 32" aria-hidden="true">
    <path fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".6" d="M8 25c2 2 6 2 8 0M6 28.5c3 1.8 9 1.8 12 0"/>
    <path fill="#8c5a34" stroke="#433527" stroke-width="1" stroke-linejoin="round" d="M6.5 18.5h11l-1.8 6H8.3z"/>
    <path fill="${stripe}" d="M7.6 19.6h8.8v1.6H7.6z"/>
    <path stroke="#433527" stroke-width="1" d="M12 4.5v14"/>
    <path fill="#fffaf0" stroke="#433527" stroke-width=".9" stroke-linejoin="round" d="M12.4 5.2c4.4 3.8 5.2 8.2 4.4 11.4h-4.4z"/>
    <path fill="#f2e6cb" stroke="#433527" stroke-width=".85" stroke-linejoin="round" d="M11.6 7.8c-2.6 2.6-3.6 6-3.4 8.8h3.4z"/>
  </svg>`;
}

function renderBoats() {
  const key = `${view}:${state.map}`;
  if (key === boatsKey) return;
  boatsKey = key;
  if (view === 'iso' || layoutOf(state.map).boats === false) {
    $('boats').innerHTML = '';
    return;
  }
  const left = `${((RIVER_COL + 0.36) / COLS) * 100}%`;
  const right = `${((RIVER_COL + 0.64) / COLS) * 100}%`;
  const boats = [];
  for (let i = 0; i < 6; i++) {
    const up = i % 2 === 1;
    const x = up ? right : left;
    const dur = up ? 128 : 112;
    const delay = -Math.round((i / 6) * dur);
    const color = up ? '#3b638f' : '#b84a2f';
    boats.push(`<span class="boat${up ? ' boat-b' : ''}" style="left:${x};animation:${up ? 'boat-drift-up' : 'boat-drift'} ${dur}s linear ${delay}s infinite">${sailboatSvg(color)}</span>`);
  }
  $('boats').innerHTML = boats.join('');
}

function renderWeather() {
  const season = SEASONS[state.month].id;
  if (season === weatherSeason) return;
  weatherSeason = season;
  if (season === 'summer' || season === 'winter') { // Winter's snow is in the breeze layer.
    $('weather').innerHTML = '';
    return;
  }
  const cls = season === 'spring' ? 'petal' : 'leaf';
  $('weather').innerHTML = Array.from({ length: 14 }, (_, i) => {
    const left = (i * 7.3 + 3) % 100;
    const dur = 6 + (i % 5) * 1.4;
    const delay = -(i * 0.9);
    return `<i class="drop ${cls}" style="left:${left}%;animation-duration:${dur}s;animation-delay:${delay}s"></i>`;
  }).join('');
}

// Shows the tree of the city whose turn it is.
function renderUpgrades() {
  $('upgrade-root').textContent = state.mode === 'duo' ? CITY_NAMES[state.current] : 'Your city';
  upgradeCards.forEach((card) => {
    const { ids, item, box, buttons } = card;
    const shown = cardState(card);
    const { level, fork, endless } = UPGRADES[ids[0]];
    item.hidden = Boolean(endless && !state.endless);
    const price = `$${upgradePrice(state, ids[0])}`;
    const lock = `\u{1F512} Level ${level}`;
    if (box) {
      box.className = `fork${shown === 'locked' || shown === 'too-costly' ? ` ${shown}` : ''}`;
      const [left, right] = box.querySelectorAll('.fork-top span');
      left.textContent = shown === 'picked' ? `Level ${level}` : 'Pick 1';
      right.textContent = shown === 'picked' ? 'Picked' : shown === 'locked' ? lock : price;
      box.setAttribute('aria-label', `Pick 1: ${ids.map((id) => UPGRADES[id].name).join(' or ')}, ${price}`);
    }
    buttons.forEach((button, i) => {
      const id = ids[i];
      const { name, help, short, prices, card } = UPGRADES[id];
      const owned = upgradeOwned(state, id);
      const closed = Boolean(fork && upgradeRival(state, id));
      const note = owned ? '✓ Yours' : closed ? 'Not picked' : null;
      button.classList.toggle('owned', owned);
      button.classList.toggle('closed', closed);
      button.classList.toggle('too-costly', !box && !state.over && (shown === 'locked' || shown === 'too-costly'));
      button.disabled = state.over;
      button.setAttribute('aria-disabled', String(!state.over && (closed || shown === 'locked' || shown === 'too-costly')));
      button.title = card ? `${name}. ${help}` : help;
      button.setAttribute('aria-label', `${name}. ${help}${note ? ` ${note}.` : ''}`);
      if (box) {
        button.querySelector('span span').textContent = note ?? short;
      } else {
        if (prices) {
          const step = Math.min(stepsOf(state, state.current, id) + 1, prices.length);
          button.querySelector('span span').textContent = `${short}. Step ${step} of ${prices.length}.`;
        }
        button.querySelector('small').textContent = owned ? '✓ Yours' : shown === 'locked' ? lock : price;
      }
    });
  });
}

// One dot for each build of the turn. Night Crew's, at double price, is the last one.
function pipsHtml(left) {
  const total = buildsPerTurn(state);
  const night = state.upgrades[state.current].includes('night');
  return Array.from({ length: total }, (_, i) =>
    `<i class="pip${night && i === total - 1 ? ' night' : ''}${i < left ? ' full' : ''}"></i>`).join('');
}

function buildsLabel() {
  const total = buildsPerTurn(state);
  const night = state.upgrades[state.current].includes('night');
  return `${state.buildsLeft} of ${total} builds left${night ? ', the last costs double' : ''}`;
}

// Families that have moved out, or without Moving homes the homes that are unhappy: more of either is news.
let moodSeen = 0;
let moodNewsSeason = '';
let grownSeen = null;
function moodTrouble() {
  if (hasExtra(state, 'moving')) return state.tiles.reduce((sum, tile) => sum + Math.max(0, -(tile?.moved ?? 0)), 0);
  return state.money.reduce((sum, _, player) => sum + cityMood(state, player).unhappy, 0);
}

// A forecast, or a surprise that has just come: each is told once, with its weather picture.
let surpriseSeen = '';
function surpriseCheck() {
  const news = surpriseNews(state);
  const key = news && `${state.year}:${state.month}:${news.title}`;
  if (!news || key === surpriseSeen) return false;
  surpriseSeen = key;
  showNews(`${news.title}. ${news.text}`, 9000, SURPRISE_ICONS[news.kind]);
  if (!news.title.startsWith('Forecast')) showSky(news.kind);
  return true;
}

// A short weather effect over the map. It goes away by itself.
function showSky(kind) {
  if (!['storm', 'snow', 'heat'].includes(kind)) return;
  const sky = document.createElement('div');
  sky.className = `surprise-sky sky-${kind}`;
  sky.setAttribute('aria-hidden', 'true');
  document.body.append(sky);
  setTimeout(() => sky.remove(), 5000);
}

function doRepair(index) {
  const move = repair(state, index);
  if (move.ok) {
    history.push(state);
    state = move.state;
    fresh = [index];
    selectedHouse = null;
    message = 'Repaired and open again!';
    playBuild('road');
  } else {
    message = move.reason;
  }
  render();
}

function checkNews() {
  if (surpriseCheck()) return;
  const ev = currentEvent(state);
  if (ev && lastEventYear !== state.year) {
    lastEventYear = state.year;
    showNews(`Town Event: ${ev.text}`, 5200);
    return;
  }
  for (let player = 0; player < state.money.length; player++) {
    for (const m of milestones(state, player)) {
      const key = `${player}:${m.id}`;
      if (seenMilestones.has(key)) continue;
      seenMilestones.add(key);
      const prefix = state.mode === 'duo' ? `${CITY_NAMES[player]} — ` : '';
      showNews(`${prefix}${m.text}`, 4500);
      return;
    }
  }
  // Buildings that went up in a zone this month.
  const grown = state.grown;
  const stamp = grown && `${grown.year}:${grown.at}`;
  if (grown && stamp !== grownSeen) {
    grownSeen = stamp;
    if (grown.year === state.year && grown.at % 12 === state.month) {
      showNews(grown.news.map(({ player, type, index }) => `${state.mode === 'duo' ? `${CITY_NAMES[player]} — ` : ''}${
        `A new ${BUILDINGS[type].people ? 'home' : nameOf(type)}`} is going up on the ${sideOfTown(index)} side of town.`).join(' '), 4500);
      return;
    }
  }
  const trouble = moodTrouble();
  const season = `${state.year}:${Math.floor(state.month / 3)}`;
  if (trouble > moodSeen && season !== moodNewsSeason) {
    moodNewsSeason = season;
    showNews(hasExtra(state, 'moving') ? 'A family moved out of an unhappy home. Tap the home to see why.' : 'A home is unhappy. Tap it to see why.', 4500);
  }
  moodSeen = trouble;
}

// Upgrades can change what a city pays.
const toolPrice = (id) => (id === 'clear' ? `$${ROAD_CLEAR_COST} to $${MOUNTAINS.cost}` : `$${priceOf(state, id)}`);

// A build card is a picture and its price, or a lock and the level it needs. All its words are in the hover text.
function renderTool(button, id, { built = 0, coming = 0 } = {}) {
  button.setAttribute('aria-pressed', id === tool);
  button.disabled = state.over;
  // Still pickable, so players can read what it does while they save up.
  const locked = !state.over && !LAND_IDS.includes(id) && Boolean(lockedReason(state, id));
  const short = id === 'clear' ? Math.max(0, ROAD_CLEAR_COST - state.money[state.current]) : moneyShort(state, id);
  const tooCostly = !state.over && !locked && short > 0;
  button.classList.toggle('locked', locked);
  button.classList.toggle('too-costly', tooCostly);
  const face = locked ? `\u{1F512} <i class="wide-only">Level </i>${unlockLevel(id)}`
    : id === 'clear' ? `$${ROAD_CLEAR_COST}+` : toolPrice(id);
  const small = button.querySelector('small');
  if (small.innerHTML !== face) small.innerHTML = face;

  // The count in the corner: "3", or "3+1" with one still being built. Nothing while there are none.
  const have = button.querySelector('.have');
  const html = !built && !coming ? '' : `${built || ''}${coming ? `<em>+${coming}</em>` : ''}`;
  if (have.innerHTML !== html) have.innerHTML = html;
  have.hidden = !html;

  const count = !html ? ''
    : id === 'road' ? `${built} added to the map.`
      : id === 'levelup' ? `${built} levelled up${coming ? `, ${coming} on the way` : ''}.`
        : `You have ${built}${coming ? `, and ${coming} being built` : ''}.`;
  const need = locked ? `Needs city level ${unlockLevel(id)}.` : tooCostly ? `You need $${short} more.` : '';
  const title = `${toolName(id)}, ${toolPrice(id)}`;
  button.dataset.hint = [title, need, helpFor(id), count, HAS_KEYS ? `Key ${toolNumber(id)}` : ''].filter(Boolean).join('\n');
  button.setAttribute('aria-label', title);
  button.setAttribute('aria-description', [need, helpFor(id), count].filter(Boolean).join(' '));
}

let demandHelpOpen = false;
let wantedTab = null; // The tab that glows while the demand hint says to build shops or factories soon.
const DEMAND_HELP = 'Each bar shows how much your city wants that building next, from 15 to 100. '
  + 'Homes: high when there are more jobs than people. '
  + 'Shops and Factories: high when there are more people than jobs, or when you have fewer of that kind than the other. '
  + 'Tall bar (past the 85 mark): build it soon. Around 50: about right. Short bar: you have enough for now.';

function renderDemand() {
  const { homes, shops, factories } = demand(state, state.current);
  const bars = [
    { label: 'Homes', value: homes, cls: 'd-homes' },
    { label: 'Shops', value: shops, cls: 'd-shops' },
    { label: 'Factories', value: factories, cls: 'd-factories' },
  ];
  const at = $('demand').contains(document.activeElement) ? document.activeElement : null;
  const refocus = at?.classList.contains('demand-help') ? '.demand-help' : at?.dataset.kind && `[data-kind="${at.dataset.kind}"]`;
  const locked = ['shops', 'factories'].filter((kind) => lockedReason(state, kind === 'shops' ? 'shop' : 'factory'));
  const advice = state.over ? '' : demandAdvice({ homes, shops, factories }, locked);
  wantedTab = state.over ? null : urgentTab({ shops, factories }, locked);
  if ($('demand-pill').textContent !== advice) $('demand-pill').textContent = advice;
  $('demand').innerHTML = `<div class="demand-top"><span class="mayor-face" title="The Mayor">${mayorPicture(mayorMood(state, state.current), newSeason())}</span><p class="demand-advice">${advice}</p>
    <button type="button" class="demand-help" data-hint-key="demand-help" data-hint="What do the bars mean?" aria-label="What do the bars mean?" aria-expanded="${demandHelpOpen}" aria-controls="demand-legend">?</button></div>` + bars.map(({ label, value, cls }) => `
    <button type="button" class="demand-item" data-kind="${label.toLowerCase()}" data-hint-key="demand-${label.toLowerCase()}" data-hint="${label} demand: ${value}%\n${DEMAND_NOTES[demandMood(value)]}\n${demandFact(state, state.current, label.toLowerCase())}">
      ${sign(label.toLowerCase())}<span class="sr-only demand-label">${label}</span><span class="demand-value">${value}%</span>
      <span class="demand-track" aria-hidden="true"><i class="demand-mark" style="left:50%"></i><i class="demand-mark" style="left:85%"></i><i class="demand-fill ${cls}" style="width:${value}%"></i></span>
    </button>`).join('') + `
    <p id="demand-legend" class="demand-legend" ${demandHelpOpen ? '' : 'hidden'}>${DEMAND_HELP}</p>`;
  $('demand').setAttribute('aria-label', `City demand: ${advice}. Homes ${homes}%, Shops ${shops}%, Factories ${factories}%`);
  if (refocus) $('demand').querySelector(refocus).focus();
  hints.refresh();
  // The folded phone panel keeps three tiny bars, so demand is never out of sight.
  $('mini-demand').innerHTML = bars.map(({ label, value, cls }) => `<span><i><i class="${cls}" style="height:${value}%"></i></i>${sign(label.toLowerCase())}</span>`).join('');
  $('hud-toggle').setAttribute('aria-label', `Demand and timer. ${demandHint({ homes, shops, factories })}`);
}

// Phones only: unfolds the demand bars and the timer above the build cards. The panel hangs from the
// bottom edge, so it grows upward and the buttons below stay where they are.
function toggleHud() {
  const open = $('game').classList.toggle('hud-open');
  $('hud-toggle').setAttribute('aria-expanded', String(open));
}
$('hud-toggle').addEventListener('click', toggleHud);
$('message').addEventListener('click', toggleHud);

// Tells the cards below the top bar, and the news above the panel, how much room those take on a phone.
// Set on the few elements that use it, because a change on #game would restyle every tile.
if ('ResizeObserver' in window) {
  const bar = document.querySelector('.game > .bar');
  const panel = document.querySelector('.game > .panel');
  const measure = new ResizeObserver(() => {
    const top = bar.offsetHeight;
    $('players').style.setProperty('--hud-top', `${top}px`);
    $('minimap-card').style.setProperty('--hud-top', `${top + $('players').offsetHeight + 6}px`);
    $('views-card').style.setProperty('--hud-top', `${top + $('players').offsetHeight + 6}px`);
    $('news').style.setProperty('--hud-bottom', `${panel.offsetHeight}px`);
    $('demand-pill').style.setProperty('--hud-bottom', `${panel.offsetHeight}px`);
    $('pick-bar').style.setProperty('--hud-bottom', `${panel.offsetHeight}px`);
    $('report').style.setProperty('--hud-bottom', `${panel.offsetHeight}px`);
  });
  [bar, panel, $('players')].forEach((element) => measure.observe(element, { box: 'border-box' }));
}

function renderClock() {
  const season = SEASONS[state.month];
  $('game').dataset.season = season.id;
  if (season.id !== breezeSeason) syncBreeze();
  $('season').textContent = season.label;
  $('date').textContent = `${MONTHS[state.month]} ${state.year}`;
  const year = state.year - START_YEAR + 1;
  $('year').textContent = state.endless ? `Year ${year}` : `Year ${year} of ${yearsOf(state)}`;

  const seconds = Math.ceil((monthsLeft(state) * MONTH_MS - monthMs) / 1000 / speed);
  const next = state.mode === 'duo' && state.current === 0 ? `${CITY_NAMES[1]}'s turn` : 'New year';
  $('countdown').textContent = state.over ? (state.endless ? 'Game finished' : 'All years are done') : paused ? 'Paused' : `${next} in ${seconds}s`;
  $('short-clock').textContent = shortClock({ over: state.over, paused, held, seconds });
  $('clock-hint').hidden = !(held && !paused && !state.over);
  $('clock-hint').textContent = 'Timer starts when you build your first building.';
  $('pause').disabled = state.over;
  $('pause').textContent = paused ? 'Resume' : 'Pause';
  $('pause').setAttribute('aria-pressed', String(paused));
  $('pause').title = `${paused ? 'Resume' : 'Pause'} the timer (key P)`;
  document.querySelector('.clock').classList.toggle('paused', paused);
  monthMarks.forEach((mark, month) => {
    mark.className = month < state.month || state.over ? 'past' : month === state.month ? 'now' : '';
  });
}

let cardsOpen = false; // On a phone, both city cards of a 2 player game also show jobs and points.
let openTip = null; // Which income tooltip a tap or key press opened, e.g. "money-0"; kept across re-renders.

const tipLines = (parts, empty, unit = '') => parts.length
  ? `<ul>${parts.map(({ label, amount }) => `<li><span>${label}</span> <b>${amount < 0 ? '−' : '+'}${unit}${Math.abs(amount)}</b></li>`).join('')}</ul>`
  : `<p>${empty}</p>`;

function tipFor(id, label, text, html) {
  return `<span class="tip-wrap${openTip === id ? ' open' : ''}">
    <button type="button" class="tip-btn" data-tip="${id}" aria-label="${label}" aria-describedby="tip-${id}" aria-expanded="${openTip === id}">${text}</button>
    <span class="tip" role="tooltip" id="tip-${id}">${html}</span></span>`;
}

// One number of a city card: a sign and the number, with the name and where it comes from in the hover text.
const stat = (kind, player, name, amount, face, label, html) => `<div><dt class="sr-only">${name}</dt><dd>${
  tipFor(`${kind}-${player}`, label, face, `<strong>${name}: ${amount}</strong>${html}`)}</dd></div>`;

// The level of a city and how far the next one is. The whole line is a button that explains levels.
function levelButton(player, people) {
  const level = cityLevel(state, player);
  const need = CITY_LEVELS[level]; // undefined at the top level
  const left = Math.max(1, need - people);
  const word = left === 1 ? 'person' : 'people';
  const more = need === undefined ? 'Top level' : `${left} to go`;
  const from = CITY_LEVELS[level - 1];
  const share = need === undefined ? 100 : Math.max(0, Math.min(100, Math.round(((people - from) / (need - from)) * 100)));
  const label = need === undefined
    ? `City level ${level}, the top level. How levels work`
    : `City level ${level}. ${left} more ${word} for level ${level + 1}. How levels work`;
  return `<button type="button" class="level-btn" data-tip="level-${player}" aria-label="${label}" data-hint-key="level-${player}" data-hint="${need === undefined ? `City level ${level}\nThis is the top level.` : `City level ${level}\n${left} more ${word} for Level ${level + 1}.`}\nClick or tap to see how levels work.">
    <span class="level-line"><strong>Level ${level}</strong><span class="level-more">${more}</span></span>
    <span class="level-bar"><i style="width:${share}%"></i></span></button>`;
}

// Everything comes from UNLOCKS and NEXT_LEVEL, so new buildings show up here by themselves.
function levelsBody(player) {
  const { people } = stats(state, player);
  const level = cityLevel(state, player);
  const nameIn = (id) => (id === 'levelup' ? 'Level Up' : BUILDINGS[id].name);
  const rows = CITY_LEVELS.map((need, i) => {
    const n = i + 1;
    const opens = TOOLS.filter((id) => (BUILDINGS[id] || id === 'levelup') && toolOn(id) && unlockLevel(id) === n).map(nameIn);
    if (Object.values(UPGRADES).some((u) => u.level === n && !u.endless)) opens.push(n === 1 ? 'upgrades' : 'new upgrades');
    const left = Math.max(1, need - people);
    const note = n === level ? 'You are here' : n < level ? '✓ Open' : n === level + 1 ? `${left} more to go` : '';
    return `<li class="${n === level ? 'here' : n > level ? 'later' : ''}"><p><strong>Level ${n}</strong> ${
      i ? `<span>${need} people</span>` : '<span>Start</span>'}<em>${note}</em></p><p>${opens.join(', ')}</p></li>`;
  }).join('');
  const chains = Object.keys(NEXT_LEVEL).filter((type) => levelOf(type) === 1).map((type) => {
    const steps = [type];
    while (NEXT_LEVEL[steps.at(-1)]) steps.push(NEXT_LEVEL[steps.at(-1)]);
    return `<li><ol aria-label="${BUILDINGS[type].name}">${steps.map((step, i) =>
      `<li>${picture(step)}<span><strong>${BUILDINGS[step].name}</strong> ${i ? `${i + 1}: $${LEVEL_UP_COSTS[i - 1]}` : '1'}</span></li>`).join('')}</ol></li>`;
  }).join('');
  return `<p>Your city levels up by itself as people move in. It never drops back.</p>
    <ol class="level-list">${rows}</ol>
    <h3>Level Up a building</h3>
    <p>From city level ${unlockLevel('levelup')}. Levels 3 and 4 open at city level 4. Each step is 1 build.</p>
    <p>Pick <strong>Level Up</strong> in the Work tab, then tap your building when it is finished. The number under each name is its level:</p>
    <ul class="level-pairs">${chains}</ul>
    <p>The old one keeps working until the new one is ready.</p>`;
}

function showLevels(player) {
  const canPick = !state.over && !lockedReason(state, 'levelup');
  ask({
    title: 'City levels', body: levelsBody(player), ok: 'Got it', onOk: () => {},
    extra: canPick ? 'Pick Level Up' : undefined, onExtra: () => pickTool('levelup'),
  });
  $('dialog').scrollTop = 0;
}

// The whole map shares one supply, so both cards say the same.
function waterRow() {
  const water = waterOf(state);
  if (!water) return '';
  const { need, cleaned, cloudy } = sewageOf(state);
  const note = [
    water.off.size ? `${water.off.size} ${water.off.size === 1 ? 'building has' : 'buildings have'} no water. A pump or water tower would help.` : 'Every building has water.',
    cloudy ? `The water is cloudy: ${need} used, ${cleaned} cleaned. A water works would help.` : need ? `Used water: ${need} of ${cleaned} cleaned.` : 'No used water to clean yet.',
  ].join('\n');
  return `<p class="power-row" data-hint="Water\n${note}">Water ${water.need} of ${water.made}${water.off.size || cloudy ? ' <b>&#9888;</b>' : ''}</p>`;
}

function garbageRow() {
  if (!hasExtra(state, 'garbage')) return '';
  const counts = state.tiles.map((_, i) => bagsAt(state, i));
  const total = counts.reduce((sum, n) => sum + n, 0);
  const piled = counts.filter((n) => n >= PILED).length;
  const note = [
    piled ? `${piled} ${piled === 1 ? 'building has' : 'buildings have'} bags piling up. A recycling yard or compost garden would help.` : 'The streets are clean.',
    garbageStarted(state) ? '' : 'A town with room for under 15 people makes no garbage.',
  ].filter(Boolean).join('\n');
  return `<p class="power-row" data-hint="Garbage\n${note}">Bags waiting ${total}${piled ? ' <b>&#9888;</b>' : ''}</p>`;
}

function powerRow() {
  const power = powerOf(state);
  if (!power) return '';
  const note = power.free ? 'The town generator powers everything in the first year.'
    : power.off.size ? `${power.off.size} ${power.off.size === 1 ? 'building has' : 'buildings have'} no power. A windmill, solar field or power line would help.` : 'Every building has power.';
  return `<p class="power-row" data-hint="Power\n${note}">Power ${power.need} of ${power.made}${power.off.size ? ' <b>&#9888;</b>' : ''}</p>`;
}

function renderPlayers() {
  const focused = document.activeElement?.dataset?.tip;
  // With no last year, the cards say who is ahead.
  const points = state.money.map((_, player) => stats(state, player).score);
  const leader = state.endless && state.mode === 'duo' && points[0] !== points[1] ? Number(points[1] > points[0]) : null;
  $('players').innerHTML = state.money.map((money, player) => {
    const { people, jobs, income, score } = stats(state, player);
    const parts = incomeBreakdown(state, player);
    const { coal, iron, supplied } = supply(state, player);
    const mines = coal + iron
      ? `<p>${state.mode === 'duo' ? 'Shared mines' : 'Mines'}: ${coal} coal, ${iron} iron${supplied ? ` <b>+$${supplied * supplyBonus(state, player)}</b>` : ''}</p>`
      : '';
    const grind = grinding(state, player);
    const wheat = grind.income
      ? `<p>Grinding wheat: ${grind.mills} ${grind.mills === 1 ? 'mill' : 'mills'}, ${
        grind.farms} ${state.mode === 'duo' ? 'shared ' : ''}${grind.farms === 1 ? 'farm' : 'farms'} <b>+$${grind.income}</b></p>`
      : '';
    const active = player === state.current && !state.over;
    const name = state.mode === 'duo' ? CITY_NAMES[player] : DEFAULT_NAME;
    // Stars won by the last year of a timed game are never lost.
    const goals = goalsOf(state);
    const done = goals.filter((goal) => goal.done).length;
    const starsEarned = Math.max(state.record?.stars ?? 0, state.scenario ? done : starGoals(state).filter((g) => score >= g).length);
    const goalsCard = goals.length
      ? `<button type="button" class="goals-btn" data-tip="goals">Goals: ${done} of ${goals.length}</button>${goalList(state)}`
      : '';
    const crown = starsEarned ? `<span class="crown" aria-label="${starsEarned} stars">${'★'.repeat(starsEarned)}</span>` : '';
    const tag = active ? (state.mode === 'duo' ? 'Your turn' : 'Building') : state.over ? 'Finished' : 'Waiting';
    const pips = active
      ? `<span class="pips" aria-hidden="true">${pipsHtml(state.buildsLeft)}</span>`
      : '';
    const builds = active
      ? `${state.buildsLeft}<i class="sr-only"> of ${buildsPerTurn(state)} builds</i> left`
      : state.over ? 'All done' : 'Next up';
    const more = state.mode === 'duo'
      ? `<button type="button" class="card-more" data-tip="more-${player}" aria-expanded="${cardsOpen}" aria-label="Jobs and points of ${name}"><span class="chevron" aria-hidden="true"></span></button>`
      : '';
    // A 1 player card has no name of its own: the town's name is in the top bar. Only stars need a heading there.
    const head = state.mode === 'duo' || crown ? `<div class="player-head">
          <div class="city-title">
            <h2>${state.mode === 'duo' ? `<span class="city-swatch" aria-hidden="true"></span>${name}` : ''}${crown}</h2>
            ${leader === player ? '<small class="city-level leads">Leads</small>' : ''}
          </div>
          <span class="status-tag">${tag}</span>
        </div>` : '';
    return `
      <section aria-label="${name}" class="player${cardsOpen ? ' more-open' : ''}" data-player="${player}" ${active ? 'data-active' : ''}>
        ${head}${more}
        ${levelButton(player, people)}
        ${goalsCard}
        <p class="builds-row"${active ? ` data-hint-key="builds-${player}" data-hint="Builds\n${buildsLabel()}."` : ''}>${pips}<span>${builds}</span></p>
        ${powerRow()}${waterRow()}${garbageRow()}
        <dl>
          ${stat('money', player, 'Money', `$${money}`, `${sign('money')}$${money} <small>${signed(income)}</small>`, `Money: $${money}, and $${Math.abs(income)} ${income < 0 ? 'less' : 'more'} each year`,
            `<p>Each year you ${income < 0 ? 'pay' : 'earn'} $${Math.abs(income)}.</p>${tipLines(parts.money, 'Build homes and jobs to earn money.', '$')}${mines}${wheat}${
              active ? '<button type="button" class="budget-btn">Town money</button>' : ''}`)}
          ${stat('people', player, 'People', people, sign('people') + people, `People: ${people}`, '<p>Everyone who lives in your city. Homes bring more.</p>')}
          ${stat('jobs', player, 'Jobs', jobs, sign('jobs') + jobs, `Jobs: ${jobs}`, '<p>Places to work. Shops, factories and farms bring more.</p>')}
          ${stat('points', player, 'Points', score, sign('points') + score, `Points: ${score}`, tipLines(parts.score, 'No points yet.'))}
        </dl>
      </section>`;
  }).join('');
  renderTownName();
  if (focused) $('players').querySelector(`[data-tip="${focused}"]`)?.focus();
  hints.refresh();
}

$('players').addEventListener('click', (event) => {
  const levelBtn = event.target.closest('.level-btn');
  if (levelBtn) { showLevels(Number(levelBtn.closest('.player').dataset.player)); return; }
  if (event.target.closest('.goals-btn')) {
    ask({ title: `Goals of ${SCENARIOS[state.scenario].name}`, body: goalList(state), ok: 'Got it', onOk: () => {} });
    return;
  }
  if (event.target.closest('.budget-btn')) {
    openTip = null;
    renderPlayers();
    openBudget();
    return;
  }
  const button = event.target.closest('.tip-btn');
  openTip = button && openTip !== button.dataset.tip ? button.dataset.tip : null;
  if (!button && state.mode === 'duo' && event.target.closest('.player') && !event.target.closest('.tip')) cardsOpen = !cardsOpen;
  renderPlayers();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && openTip) { openTip = null; renderPlayers(); }
});
$('demand').addEventListener('click', (event) => {
  const item = event.target.closest('.demand-item');
  if (item) {
    message = `${item.querySelector('.demand-label').textContent}: ${demandFact(state, state.current, item.dataset.kind)}`;
    render();
    return;
  }
  if (!event.target.closest('.demand-help')) return;
  demandHelpOpen = !demandHelpOpen;
  renderDemand();
});

function isRoad(index) {
  return state.tiles[index]?.type === 'road';
}

// The sides (up, right, down, left) a road, highway or track of this `type` reaches from a tile.
function linksOf(index, type) {
  const row = Math.floor(index / COLS);
  const col = index % COLS;
  const sides = [row > 0 ? index - COLS : -1, col < COLS - 1 ? index + 1 : -1, row < ROWS - 1 ? index + COLS : -1, col > 0 ? index - 1 : -1];
  if (type === 'rail') {
    // A track not yet laid on a road shows the way across it.
    if (state.tiles[index]?.type === 'road') {
      const down = roadRunsDown(state.tiles, index);
      return [!down, Boolean(down), !down, Boolean(down)];
    }
    return sides.map((n) => n >= 0 && (state.tiles[index] ? railJoined(state.tiles, index, n) : hasTrack(state.tiles[n])));
  }
  const tiles = state.tiles[index] ? state.tiles : state.tiles.with(index, { type: type === 'highway' ? type : 'road' });
  // Roads run off the edge of the map, so the town feels connected to the world.
  return sides.map((n, side) => (n < 0 ? side % 2 === 1 : joined(tiles, index, n)));
}

// Draws every tile. Tiles far off screen (marked data-off) that are already drawn in the right place are left alone,
// since nobody sees them: they are drawn when they come into view, see cull() above. Only 4096 tiles
// at a few microseconds each, but this runs after every move.
let fadeOf = null;
let culledFor = '';
let fadeKey = [];
// The data view in use. It is not saved, and both players see the same one.
let dataView = 'normal';
let dataKey = [];
let dataLevels = [];
// Redraws the layer only when the tiles, the month, the player or the view change.
function renderDataView() {
  const key = [state.tiles, state.lines, state.terrain, state.plants, state.mountains, tallyKey(state), state.current, state.upgrades, dataView, state.lastJobs];
  if (key.length === dataKey.length && !key.some((part, i) => part !== dataKey[i])) return;
  dataKey = key;
  const on = dataView !== 'normal';
  dataLevels = on ? viewById(dataView).levels(state, state.current) : [];
  tiles.forEach((element, index) => {
    const tile = state.tiles[index];
    if (on) element.dataset.level = dataLevels[index];
    else delete element.dataset.level;
    element.toggleAttribute('data-soon', on && comingSoon(state, dataView, index));
    element.toggleAttribute('data-faded', on && Boolean(tile) && !['road', 'rail', 'highway'].includes(tile.type));
  });
  if (on) $('game').dataset.layer = dataView;
  else delete $('game').dataset.layer;
  $('game').style.setProperty('--squash', ISO.th / ISO.tw);
  for (const id of ['data-toggle', 'data-top']) $(id).setAttribute('aria-pressed', String(on));
  $('views-card').hidden = !on;
  if (!on) return;
  const { name, legend } = viewById(dataView);
  $('views-name').textContent = name;
  $('views-pick').value = dataView;
  $('views-legend').innerHTML = legend.map((text, level) => `<li><span class="swatch" data-level="${level}" aria-hidden="true"></span>${text}</li>`).join('');
}

function setDataView(id) {
  dataView = id;
  render();
}

function renderTiles() {
  const placement = view === 'iso' ? `iso${turn}` : view;
  tiles.forEach((element, index) => {
    if (element.hasAttribute('data-off') && drawn[index] !== undefined && placed[index] === placement && index !== hovered) {
      skipped[index] = 1;
      return;
    }
    renderTile(element, index);
  });
  // A turned camera moves every tile, so what is in view has to be worked out again.
  if (placement !== culledFor) {
    culledFor = placement;
    cull();
  } else {
    smoke.refresh();
  }
}

// Marks the edge spot of a neighbor town.
const SIGNPOST = '<span class="signpost" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M11 6h2v17h-2z" fill="#6b4a2b"/><path d="M3 2h14l5 4-5 4H3z" fill="#f4d58d" stroke="#6b4a2b" stroke-width="1.5"/><path d="M6 6h9" stroke="#6b4a2b" stroke-width="2"/></svg></span>';

function renderTile(element, index) {
  skipped[index] = 0;
  const tile = state.tiles[index];
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  const alt = (row + col) % 2 === 1;
  const pickAt = picks.indexOf(index);
  // While picking, houses count too. Only what is quick to check is here: limits are told when a tile is tapped.
  const allowed = picking
    ? pickAt >= 0 || (state.buildsLeft > 0 && ((Boolean(groupStep(state, index)) && state.tiles[index].owner === state.current
      && isBuilt(state, state.tiles[index]) && (levelOf(state.tiles[index].type) < 2 || cityLevel(state, state.current) >= 4))
      || joinSpots(state, index).length > 0))
    : !problemWith(state, tool, index);
  const hill = Boolean(state.mountains[index]?.hill);
  const showGhost = !picking && allowed && index === hovered && !LAND_TOOLS[tool] && !ZONE_TOOLS[tool];
  const kind = state.land[index];
  const plant = plantAt(state, index);

  const links = tile || index === hovered ? linksOf(index, tile?.type ?? tool) : [false, true, false, true];

  // Buildings turn to the roads that really touch them (the map edge is not a road).
  const face = facing([
    row > 0 && isRoad(index - COLS),
    col < COLS - 1 && isRoad(index + 1),
    row < ROWS - 1 && isRoad(index + COLS),
    col > 0 && isRoad(index - 1),
  ]);
  // In 2.5D the camera may be turned, so the roads are put in the order they appear on screen.
  const isoLinks = rotateLinks(links, turn);
  // The road a building turns to is picked from the game's own directions, so it is the same road at every turn.
  const isoFace = isoFacing([
    row > 0 && isRoad(index - COLS),
    col < COLS - 1 && isRoad(index + 1),
    row < ROWS - 1 && isRoad(index + COLS),
    col > 0 && isRoad(index - 1),
  ], turn);
  // Water wheels stand on the side where the river is.
  // The sides (up, right, down, left) that touch water. The river runs off the edge of the map, like the roads.
  const wet = isWaterIn(state, index);
  const shores = [
    row === 0 ? wet : isWaterIn(state, index - COLS),
    col < COLS - 1 && isWaterIn(state, index + 1),
    row === ROWS - 1 ? wet : isWaterIn(state, index + COLS),
    col > 0 && isWaterIn(state, index - 1),
  ];
  // In a bend of a creek a wheel takes the side the flat view also shows.
  const beside4 = shores[1] || shores[3] ? [false, shores[1], false, shores[3]] : shores;
  const isoWater = isoRiver(beside4, turn);
  // A bridge goes across the water, and in a bend the way its road goes.
  const upDown = shores[0] || shores[2];
  const deckTurn = !upDown || ((shores[1] || shores[3]) && (links[0] || links[2]) && !(links[1] || links[3])) ? 1 : 0;
  const [showRow, showCol] = view === 'iso' ? rotateCell(row, col, turn, COLS) : [row, col];
  // A mountain rises over the tiles behind it, so it shrinks when a road or building is there.
  // "Behind" is on screen, so these are picked in the turned map and looked up in the game.
  const behind = [[-1, 0], [0, -1], [-1, -1], [-1, 1], [1, -1]].map(([dr, dc]) => {
    const r = showRow + dr;
    const c = showCol + dc;
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
    const [gr, gc] = view === 'iso' ? unrotateCell(r, c, turn, COLS) : [r, c];
    return state.tiles[gr * COLS + gc];
  });
  const builtBehind = behind.some(Boolean);
  // Scenery next to anything built stays low and quiet, so the town stands out and no tree covers a road.
  const quiet = !tile && AROUND.some(([dr, dc]) => row + dr >= 0 && row + dr < ROWS && col + dc >= 0 && col + dc < COLS && state.tiles[index + dr * COLS + dc]);
  const size = homeSize(state, index);
  const atWork = working(state, tile);
  const closed = isClosed(state, tile);
  const waiting = tile && !atWork && !closed;
  // Same as residents(): a home counts people only once it is built.
  const people = residents(state, index);
  const classes = ['tile'];
  if (alt) classes.push('alt');
  if (hill) classes.push('hill');
  if (plant && state.plants[index].ready && !isBuilt(state, state.plants[index])) classes.push('young');
  const leftOf = beside(index, view === 'iso' ? unrotateDir(3, turn) : 3);
  if (leftOf >= 0 && isWaterIn(state, leftOf)) classes.push('river-left'); // Turns water wheels to the river.
  if (allowed) {
    classes.push('allowed');
    if (fadeKey[0] !== state.tiles || fadeKey[1] !== state.current) { fadeKey = [state.tiles, state.current]; fadeOf = spotFade(state, state.current); }
    const fade = fadeOf(index);
    if (fade) classes.push(`spot-far${fade}`);
  }
  if (!tile && BUILDINGS[tool]?.on?.includes(kind)) classes.push('patch-hint');
  if (isHome(tile) && col > 0 && isHome(state.tiles[index - 1])) classes.push('pair-left');
  if (isHome(tile) && col < COLS - 1 && isHome(state.tiles[index + 1])) classes.push('pair-right');
  if (isPark(tile)) {
    classes.push('park-tile');
    if (row > 0 && isPark(state.tiles[index - COLS])) classes.push('park-link-up');
    if (col < COLS - 1 && isPark(state.tiles[index + 1])) classes.push('park-link-right');
    if (row < ROWS - 1 && isPark(state.tiles[index + COLS])) classes.push('park-link-down');
    if (col > 0 && isPark(state.tiles[index - 1])) classes.push('park-link-left');
  }
  if (index === selectedHouse) classes.push('selected');
  if (pickAt >= 0) classes.push('picked');
  if (index === peeked) classes.push('peek');
  if (fresh.includes(index)) classes.push('just-built');
  if (bounced.includes(index)) classes.push('neighbor-bounce');

  if (tile?.owner == null) delete element.dataset.player;
  else element.dataset.player = tile.owner;

  const placement = view === 'iso' ? `iso${turn}` : view;
  if (placed[index] !== placement) {
    placed[index] = placement;
    if (view === 'iso') {
      const pt = isoPoint(showCol, showRow);
      element.style.left = `${((pt.x - ISO.tw / 2) / ISO.viewW) * 100}%`;
      element.style.top = `${(pt.y / ISO.viewH) * 100}%`;
      element.style.width = `${(ISO.tw / ISO.viewW) * 100}%`;
      element.style.height = `${(ISO.th / ISO.viewH) * 100}%`;
      element.style.zIndex = String(showRow + showCol + 2);
    } else {
      element.style.left = '';
      element.style.top = '';
      element.style.width = '';
      element.style.height = '';
      element.style.zIndex = '';
    }
  }

  const mountain = Boolean(state.mountains[index]);
  const zone = tile ? null : zoneAt(state, index);
  const marked = zone ? `<span class="zone" data-player="${zone.owner}" aria-hidden="true">${zoneMark(zone.kind, view === 'iso', zone.owner)}</span>` : '';
  const { narrow } = layoutOf(state.map);
  const flows = view === 'iso' ? rotateLinks(shores, turn) : shores; // The ways the water goes on to, as seen on screen.
  // A bridge throws its shadow on the water just in front of it: on screen that bridge is above or to the left.
  const shade = wet && !tile ? [0, 3].find((side) => {
    const next = flows[side] ? beside(index, view === 'iso' ? unrotateDir(side, turn) : side) : -1;
    return next >= 0 && isWaterIn(state, next) && isRoad(next);
  }) ?? -1 : -1;
  const lanes = [tile?.lanes === 2 && 'avenue', tile?.rail && 'rail'].filter(Boolean).join(' ');
  const overWater = tile?.type === 'rail' && wet ? 'water' : '';
  const ghostExtra = () => (tool === 'avenue' ? 'avenue' : tool === 'rail' && tile?.type === 'road' ? 'rail' : tool === 'rail' && wet ? 'water' : extraOf(offered, state.upgrades[state.current]));
  const shown = atWork ?? tile?.type; // While it levels up, the old building is still there.
  const offered = tool === 'rail' && tile?.type === 'road' ? 'road' : tool === 'avenue' ? 'road' : tool !== 'levelup' ? tool : tile?.type === 'house' ? 'apartment' : NEXT_LEVEL[tile?.type];
  // Under construction: a faint plan of the building, with the finished part drawn over it.
  const site = (plan, rising) => `<span class="site"><span class="dirt">${SITE_DIRT}</span><span class="plan">${plan}</span><span class="rising">${
    rising}</span><span class="scaffold">${SITE_SCAFFOLD}</span></span>`;
  const parts = blockOf(state, index);
  const big = Boolean(tile) && isBig(shown);
  // The big picture is drawn from one tile: the top left one, or in 2.5D the one nearest the viewer.
  const depth = (n) => rotateCell(Math.floor(n / COLS), n % COLS, turn, COLS).reduce((sum, at) => sum + at, 0);
  const anchor = !big || index === (view === 'iso' ? parts.reduce((best, n) => (depth(n) > depth(best) ? n : best)) : parts[0]);
  const allPeople = parts.length > 1 ? parts.reduce((sum, n) => sum + residents(state, n), 0) : people;
  const dark = unpowered(state, index);
  const wired = state.lines?.[index];
  // Wires run on to the next pole, and into a building that stands beside it.
  const wireLinks = wired ? [
    row > 0 && Boolean(state.lines[index - COLS] || (state.tiles[index - COLS] && !isRoad(index - COLS))),
    col < COLS - 1 && Boolean(state.lines[index + 1] || (state.tiles[index + 1] && !isRoad(index + 1))),
    row < ROWS - 1 && Boolean(state.lines[index + COLS] || (state.tiles[index + COLS] && !isRoad(index + COLS))),
    col > 0 && Boolean(state.lines[index - 1] || (state.tiles[index - 1] && !isRoad(index - 1))),
  ] : null;
  // One badge: no water is the more serious need. The tip and the label name both.
  const dry = unwatered(state, index);
  const plug = (dry || dark) && anchor ? `<span class="no-power" aria-hidden="true">${dry ? NO_WATER : NO_POWER}</span>` : '';
  const cloudy = wet && Boolean(sewageOf(state)?.cloudy);
  const bags = anchor ? bagsAt(state, index) : 0;
  const pile = bags ? `<span class="bags">${bagPile(bags)}</span>` : '';
  const count = isHome(tile) && !waiting && !closed && anchor ? `<b>${big ? allPeople : people}</b>` : '';
  // A finished home shows how its family feels, and an empty one that it is for rent.
  const mood = isHome(tile) && !waiting && !closed && anchor ? moodOf(state, index) : null;
  // The old buildings stand in scaffolding while they are being joined.
  const works = tile?.block !== undefined && !isBuilt(state, tile) ? `<span class="site"><span class="scaffold">${SITE_SCAFFOLD}</span></span>` : '';
  const rent = mood !== null && forRent(state, index);
  const feeling = mood === null ? '' : `<span class="mood mood-${faceOf(mood)}" aria-hidden="true">${FACES[faceOf(mood)]}</span>${
    rent ? `<span class="for-rent" aria-hidden="true">${FOR_RENT}</span>` : ''}`;
  // Only a park with a factory next to it gets an edge on top, which stays bright while the park withers.
  const edged = isPark(tile) && !waiting && tile.withers !== undefined;
  let nextHtml;
  if (view === 'iso') {
    const ground = wet ? waterIso(index, flows, narrow, shade) + (cloudy ? cloudyWater(true) : '') : mountain ? mountainIso(index, builtBehind || hill) : kind ? landIso(kind) : tile ? '' : plant ? plantsIso(plant, index, quiet) : meadowIso(index, quiet);
    const art = !tile ? { ground: '', sprite: '' } : big ? { ground: '', sprite: anchor ? bigPicture(shown, true) : '' }
      : cached('iso', isoPicture, shown, isoLinks, size, isoFace, isoWater, coatOf(shown, index), lanes || overWater || extraOf(shown, state.upgrades[tile.owner]));
    const bridge = wet && tile?.type === 'road' && !waiting ? BRIDGE_ISO[(turn + deckTurn) % 2] : null;
    const lamp = tile?.type === 'road' && !waiting && !wet && (row + col) % 4 === 0 ? lampIso(isoLinks) : '';
    const body = waiting ? site(art.ground + art.sprite, art.sprite) : (bridge ? bridge.under : '') + art.ground + art.sprite + (bridge ? bridge.over : '') + lamp + works;
    const ghostArt = showGhost ? cached('iso', isoPicture, offered, isoLinks, 4, isoFace, isoWater, coatOf(offered, index), ghostExtra()) : null;
    const ghost = showGhost
      ? `<span class="ghost${['road', 'rail', 'highway'].includes(offered) ? ' ghost-ground' : ''}" data-player="${state.current}" aria-hidden="true">${ghostArt.ground}${ghostArt.sprite}</span>`
      : '';
    sprites[index] = tile && !waiting ? art.sprite : '';
    nextHtml = `<span class="hit" aria-hidden="true"></span>${ground}${body}${edged ? parkEdgeIso() : ''}${wired ? wiresIso(rotateLinks(wireLinks, turn)) : ''}${count}${feeling}${plug}${pile}${marked}${tile ? '' : resourceBadge(kind)}${ghost}`;
  } else {
    if (wet) classes.push('water');
    sprites[index] = '';
    const ground = wet ? waterPicture(index, flows, narrow, shade) + (cloudy ? cloudyWater(false) : '') : mountain ? mountainPicture(index) : kind ? land(kind) : tile ? '' : plant ? plants(plant, index, quiet) : meadow(index, quiet);
    const art = big ? (anchor ? bigPicture(shown, false) : '') : tile ? (wet && tile.type === 'road' ? bridgeDeck(links) : cached('flat', tilePicture, shown, links, size, face, '', coatOf(shown, index), lanes || overWater || extraOf(shown, state.upgrades[tile.owner]))) : '';
    const picked = waiting ? site(art, art) : art + works;
    const ghost = showGhost
      ? `<span class="ghost" data-player="${state.current}" aria-hidden="true">${wet && tool === 'road' ? bridgeDeck(links) : cached('ghost', ghostPicture, offered, links, 4, face, '', 0, ghostExtra())}</span>`
      : '';
    nextHtml = ground + picked + (edged ? parkEdge() : '') + (wired ? wires(wireLinks) : '') + count + feeling + plug + pile + marked + (tile ? '' : resourceBadge(kind)) + ghost;
  }
  if (pickAt >= 0) nextHtml += `<span class="pick-badge" aria-hidden="true">✓${pickAt + 1}</span>`;
  // Written once here, after the water class is known. Compared with the live value, so classes
  // added elsewhere (such as the range highlight) are still wiped as before.
  if (closed) {
    nextHtml += BOARDS;
    classes.push('closed');
  }
  const sign = townAt(state, index);
  if (sign) nextHtml += SIGNPOST;
  const className = classes.join(' ');
  if (element.className !== className) element.className = className;
  // Redraw only real changes, so a new month does not interrupt a tap or replay an animation.
  if (drawn[index] !== nextHtml) {
    drawn[index] = nextHtml;
    element.innerHTML = nextHtml;
  }

  const labelTile = tile
    ? (tile.rail ? 'Level crossing' : wet && tile.type === 'road' ? 'Bridge' : wet && tile.type === 'rail' ? 'Rail bridge' : lanes ? AVENUE.name : BUILDINGS[shown].name)
    : (wet ? (state.terrain?.[index] ? 'Pond water' : 'River water') : hill ? 'Hill' : mountain ? 'Mountain' : kind ? LAND[kind].name : plant ? (classes.includes('young') ? 'Young trees' : PLANTS[plant].name) : 'Empty land');
  let label = parts.length > 1 ? `${labelTile}, part ${parts.indexOf(index) + 1} of ${parts.length}` : labelTile;
  if (tile && kind) label += ` on ${LAND[kind].name.toLowerCase()}`;
  else if (kind && !mountain && !wet) label += `, ${landTip(kind).split(': ')[1].slice(0, -1)}`;
  if (tile && levelOf(shown) > 1) label += `, level ${levelOf(shown)} of ${kindOf(shown) === 'factory' ? 2 : 4}`;
  if (waiting) label += `, being built, ready in ${readyMonth(tile)}`;
  else if (closed) label += ', closed for repairs';
  else if (tile && !isBuilt(state, tile)) label += `, becoming ${withArticle(nameOf(tile.type))}, ready in ${readyMonth(tile)}`;
  else if (isHome(tile)) label += parts.length > 1 ? `, ${allPeople} people in all` : `, ${people} people`;
  if (wired) label += ', power line';
  if (sign) label += `, signpost to ${TOWNS[sign].name}`;
  if (zone) label += `, zoned for ${{ home: 'homes', shop: 'shops', work: 'work' }[zone.kind]}${state.mode === 'duo' ? `, ${CITY_NAMES[zone.owner]}` : ''}`;
  if (dry) label += ', no water';
  if (cloudy) label += ', cloudy';
  if (dark) label += ', no power';
  if (bags) label += `, ${bags} ${bags === 1 ? 'bag' : 'bags'} waiting`;
  if (mood !== null) label += `, ${faceOf(mood)}, mood ${mood}${rent ? ', for rent' : ''}`;
  const withered = wither(state, index);
  if (withered > 0) label += withered < 1 ? ', withering' : ', withered';
  if (tile?.owner != null && state.mode === 'duo') label += `, ${CITY_NAMES[tile.owner]}`;
  if (allowed) {
    if (mountain) label += `, can demolish for $${MOUNTAINS.cost}`;
    else if (tool === 'clear') label += ', can clear';
    else if (tool === 'avenue') label += ', can widen';
    else if (tool === 'powerline') label += ', can put a power line';
    else if (ZONE_TOOLS[tool]) label += ', can zone';
    else label += tool === 'levelup' ? `, can level up to ${nameOf(offered)}` : ', can build';
  }
  if (dataView !== 'normal') label += `, ${viewText(state, dataView, index, dataLevels)}`;
  const ariaLabel = `Row ${row + 1}, column ${col + 1}: ${label}${pickAt >= 0 ? `, picked, ${pickAt + 1} of ${picks.length}` : ''}`;
  if (labelled[index] !== ariaLabel) {
    labelled[index] = ariaLabel;
    element.setAttribute('aria-label', ariaLabel);
  }
}

// The bars have a layer of their own, so the tiles in front never cover them.
// Shared drawings for a building going up: a patch of bare earth, and wooden scaffolding with a plank stack and a hammer.
const SITE_DIRT = '<svg viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="20" cy="35.4" rx="18.4" ry="4" fill="#8a6a45" stroke="#2a2b2e" stroke-width="1"/><ellipse cx="17" cy="34.6" rx="11" ry="2.2" fill="#a88459"/><path d="M6 36.4h3M28 37h4M14 37.6h3" stroke="#6b4f30" stroke-width=".8" stroke-linecap="round"/></svg>';
const SITE_SCAFFOLD = '<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#2a2b2e" stroke-width="2.6"><path d="M4.4 35.6V10M35.6 35.6V10M4.4 28.4h31.2M4.4 21h31.2M4.4 13.6h31.2M4.4 35.6l31.2-7.2M4.4 21l31.2 7.4M4.4 21l31.2-7.4"/></g><g stroke="#c8935a" stroke-width="1.4"><path d="M4.4 35.6V10M35.6 35.6V10M4.4 28.4h31.2M4.4 21h31.2M4.4 13.6h31.2M4.4 35.6l31.2-7.2M4.4 21l31.2 7.4M4.4 21l31.2-7.4"/></g><path d="M3 35.4h2.8M34.2 35.4H37" stroke="#2a2b2e" stroke-width="1.6"/><g stroke="#2a2b2e" stroke-width=".8" fill="#d9a766"><rect x="26" y="35.6" width="9" height="1.7"/><rect x="26.8" y="37.3" width="9" height="1.7"/><rect x="25.6" y="39" width="8" height=".9"/></g><g transform="translate(31 4) rotate(30)"><path d="M0 0v8" stroke="#2a2b2e" stroke-width="2.2"/><path d="M0 0v8" stroke="#8a5b36" stroke-width="1.1"/><rect x="-3" y="-2" width="6.4" height="3.2" rx=".6" fill="#9aa3ac" stroke="#2a2b2e" stroke-width=".9"/></g></svg>';

function renderBars() {
  const html = state.tiles.map((tile, index) => {
    if (!tile || isBuilt(state, tile)) return '';
    const col = index % COLS;
    const row = Math.floor(index / COLS);
    let [x, y] = [(col + 0.5) / COLS, (row + 1) / ROWS];
    if (view === 'iso') {
      const pt = project(col + 0.5, row + 0.5);
      [x, y] = [pt.x / ISO.viewW, (pt.y + ISO.th * 0.45) / ISO.viewH];
    }
    return `<span class="progress" data-tile="${index}" data-player="${tile.owner}" style="left:${x * 100}%;top:${y * 100}%"><i></i><em></em></span>`;
  }).join('');
  if (html === barsHtml) return;
  barsHtml = html;
  $('progress').innerHTML = html;
}

// Runs many times a second, so it only touches tiles that are being built or are withering.
function renderProgress() {
  state.plants.forEach((_, index) => {
    const withered = wither(state, index, monthMs / MONTH_MS).toFixed(3);
    if (withers[index] === withered) return;
    withers[index] = withered;
    tiles[index].style.setProperty('--wither', withered);
    tiles[index].toggleAttribute('data-withering', withered > 0); // Healthy plants carry no filter, which keeps the map fast.
  });
  for (const bar of $('progress').children) {
    const index = Number(bar.dataset.tile);
    const percent = Math.floor(progress(state, state.tiles[index], monthMs / MONTH_MS) * 100);
    tiles[index].style.setProperty('--done', `${percent}%`);
    bar.style.setProperty('--done', `${percent}%`);
    bar.querySelector('em').textContent = `${percent}%`;
  }
}

const ZOOM_MIN = 8;
const ZOOM_MAX = 106; // two extra zoom-in steps (68 * 1.25 * 1.25)
let tilePx = 52;
let justDragged = false;

let minimapOpen = window.innerWidth >= 600; // Phones start with the minimap tucked away; the Map button brings it back.

function updateZoomButtons() {
  $('zoom-out').disabled = tilePx <= ZOOM_MIN;
  $('zoom-in').disabled = tilePx >= ZOOM_MAX;
}

// The small map uses the same season colors as the big one.
const MINIMAP = {
  spring: { grass: '#a8d078', trees: '#6cb857', flowers: '#f0a5bb', park: '#c9e8a2', water: '#4f9fc6', road: '#f3efe4' },
  summer: { grass: '#9dc27a', trees: '#58a64c', flowers: '#f0a5bb', park: '#bce08e', water: '#4f9fc6', road: '#f3efe4' },
  autumn: { grass: '#cdb667', trees: '#d97b35', flowers: '#e9a09a', park: '#dcd08a', water: '#4b95b8', road: '#f7f2e6' },
  winter: { grass: '#e6edf0', trees: '#c3d2d6', flowers: '#d6e1e6', park: '#d3e2e6', water: '#4ba0cf', road: '#747a83' },
};
let minimapBase = null;
let minimapKey = [];
function renderMinimap() {
  const card = $('minimap-card');
  if (!card || !minimapOpen || $('game').hidden) return;
  const canvas = $('minimap');
  const ctx = canvas.getContext('2d');
  const scale = canvas.width / COLS;
  // The terrain only changes when a tile, mountain or plant does, so it is painted once and copied.
  const key = [state.tiles, state.mountains, state.plants, state.terrain, state.land, view === 'iso' ? turn : 0, $('game').dataset.season];
  if (!minimapBase || key.some((part, i) => part !== minimapKey[i])) {
    minimapKey = key;
    minimapBase ??= document.createElement('canvas');
    minimapBase.width = canvas.width;
    minimapBase.height = canvas.height;
    const base = minimapBase.getContext('2d');
    const colors = MINIMAP[$('game').dataset.season] ?? MINIMAP.summer;
    const owned = [[], []];
    for (let i = 0; i < COLS * ROWS; i++) {
      const row0 = Math.floor(i / COLS);
      const col0 = i % COLS;
      const [row, col] = view === 'iso' ? rotateCell(row0, col0, turn, COLS) : [row0, col0]; // The minimap turns with the 2.5D map.
      const tile = state.tiles[i];
      let color = colors.grass;
      if (isWaterIn(state, i)) color = tile?.type === 'road' ? colors.road : colors.water;
      else if (tile) {
        if (tile.type === 'road' || tile.type === 'highway') color = colors.road;
        else if (tile.type === 'rail') color = '#7a5b45';
        else if (isPark(tile)) color = colors.park;
        else {
          color = tile.owner === 1 ? '#b84a2f' : '#3b638f';
          owned[tile.owner === 1 ? 1 : 0].push([col, row]);
        }
      } else if (state.mountains[i]) color = '#7d776f';
      else if (state.land[i] === 'crops') color = '#e5be4f';
      else if (state.land[i] === 'coal') color = '#3b3936';
      else if (state.land[i] === 'iron') color = '#b86137';
      else if (state.plants[i]) color = state.plants[i].kind === 'flowers' ? colors.flowers : colors.trees;
      base.fillStyle = color;
      base.fillRect(col * scale, row * scale, scale, scale);
    }
    // Player markers are drawn larger, with a white outline, so a rival's growth stands out from the green.
    const grow = scale * 0.75;
    base.fillStyle = '#fffdf6';
    owned.forEach((list) => list.forEach(([col, row]) => base.fillRect(col * scale - grow - 1, row * scale - grow - 1, scale + grow * 2 + 2, scale + grow * 2 + 2)));
    owned.forEach((list, player) => {
      base.fillStyle = player === 1 ? '#b84a2f' : '#3b638f';
      list.forEach(([col, row]) => base.fillRect(col * scale - grow, row * scale - grow, scale + grow * 2, scale + grow * 2));
    });
  }
  ctx.drawImage(minimapBase, 0, 0);
  const frame = $('map-frame');
  const wrap = frame.querySelector('.map-wrap');
  if (wrap && wrap.offsetWidth > 0 && wrap.offsetHeight > 0) {
    const vx = ((frame.scrollLeft - wrap.offsetLeft) / wrap.offsetWidth) * canvas.width;
    const vy = ((frame.scrollTop - wrap.offsetTop) / wrap.offsetHeight) * canvas.height;
    const vw = (frame.clientWidth / wrap.offsetWidth) * canvas.width;
    const vh = (frame.clientHeight / wrap.offsetHeight) * canvas.height;
    for (const [color, width] of [['rgb(53 42 30 / .7)', 3], ['#fffdf6', 1.4]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.strokeRect(Math.max(1, vx), Math.max(1, vy), Math.min(canvas.width - 2, vw), Math.min(canvas.height - 2, vh));
    }
  }
}

function toggleMinimap() {
  minimapOpen = !minimapOpen;
  $('minimap-card').hidden = !minimapOpen;
  $('map-toggle').setAttribute('aria-pressed', String(minimapOpen));
  if (minimapOpen) renderMinimap();
}

// In 2.5D one diamond is 1.5 tiles wide, so the whole picture is as wide as ISO.viewW / ISO.tw diamonds.
function sizeIso() {
  const k = (tilePx * 1.5) / ISO.tw;
  $('game').style.setProperty('--iso-w', `${Math.round(ISO.viewW * k)}px`);
  $('game').style.setProperty('--iso-h', `${Math.round(ISO.viewH * k)}px`);
}

function setTilePx(nextPx, keepCenter = true) {
  const frame = $('map-frame');
  const wrap = frame.querySelector('.map-wrap');
  const clamped = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round(nextPx)));
  let cx = 0;
  let cy = 0;
  if (keepCenter && wrap.offsetWidth > 0) {
    cx = (frame.scrollLeft + frame.clientWidth / 2 - wrap.offsetLeft) / wrap.offsetWidth;
    cy = (frame.scrollTop + frame.clientHeight / 2 - wrap.offsetTop) / wrap.offsetHeight;
  }
  tilePx = clamped;
  $('game').style.setProperty('--tile-px', `${tilePx}px`);
  $('game').dataset.far = String(tilePx < 28); // Zoomed far out, the small details are not worth animating.
  syncBreeze();
  sizeIso();
  if (keepCenter) {
    frame.scrollLeft = wrap.offsetLeft + cx * wrap.offsetWidth - frame.clientWidth / 2;
    frame.scrollTop = wrap.offsetTop + cy * wrap.offsetHeight - frame.clientHeight / 2;
  }
  updateZoomButtons();
  renderMinimap();
}

function fitMap() {
  const frame = $('map-frame');
  const padX = 64;
  const padY = 220;
  const iso = view === 'iso';
  const fitW = (frame.clientWidth - (iso ? 0 : padX)) / (iso ? (ISO.viewW / ISO.tw) * 1.5 : COLS);
  const fitH = (frame.clientHeight - padY) / (iso ? (ISO.viewH / ISO.tw) * 1.5 : ROWS);
  setTilePx(Math.max(ZOOM_MIN, Math.min(fitW, fitH)), false);
  centerOnBridge();
}

// Scrolls so the point (x along the columns, y along the rows, in tiles) is at (dx, dy) on the frame.
function centerOn(x, y, dx = $('map-frame').clientWidth / 2, dy = $('map-frame').clientHeight / 2) {
  const frame = $('map-frame');
  const wrap = frame.querySelector('.map-wrap');
  const point = project(x, y);
  const [fx, fy] = view === 'iso'
    ? [point.x / ISO.viewW, point.y / ISO.viewH]
    : [x / COLS, y / ROWS];
  frame.scrollLeft = Math.max(0, wrap.offsetLeft + fx * wrap.offsetWidth - dx);
  frame.scrollTop = Math.max(0, wrap.offsetTop + fy * wrap.offsetHeight - dy);
  renderMinimap();
}

function centerOnBridge() {
  centerOn(RIVER_COL + 0.5, Math.floor(ROWS / 2) + 0.5);
}

// The current city in the middle of the part of the map the cards and the panel leave free.
function centerOnHome() {
  const frame = $('map-frame').getBoundingClientRect();
  const top = Math.max(frame.top, document.querySelector('.game > .bar').getBoundingClientRect().bottom);
  const bottom = Math.min(frame.bottom, window.innerHeight, document.querySelector('.game > .panel').getBoundingClientRect().top);
  const { col, row } = homeSpot(state, state.current);
  centerOn(col + 0.5, row + 0.5, frame.width / 2, (top + bottom) / 2 - frame.top);
}

(() => {
  const frame = $('map-frame');
  let down = false;
  let moved = false;
  let sx = 0;
  let sy = 0;
  let sl = 0;
  let st = 0;
  let mmRaf = 0;
  frame.addEventListener('scroll', () => {
    if (mmRaf) return;
    mmRaf = requestAnimationFrame(() => {
      mmRaf = 0;
      cullAfterScroll();
      renderMinimap();
    });
  }, { passive: true });
  frame.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    down = true;
    moved = false;
    if (line) { down = false; return; } // The Bulldozer is drawing a line, so the map stays put.
    sx = e.clientX;
    sy = e.clientY;
    sl = frame.scrollLeft;
    st = frame.scrollTop;
  });
  window.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - sx;
    const dy = e.clientY - sy;
    if (!moved && Math.hypot(dx, dy) > 6) {
      moved = true;
      frame.classList.add('dragging');
    }
    if (moved) {
      frame.scrollLeft = sl - dx;
      frame.scrollTop = st - dy;
    }
  });
  window.addEventListener('pointerup', () => {
    if (!down) return;
    down = false;
    frame.classList.remove('dragging');
    if (moved) {
      justDragged = true;
      setTimeout(() => { justDragged = false; }, 0);
    }
  });
  frame.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    setTilePx(tilePx * (e.deltaY < 0 ? 1.18 : 1 / 1.18));
  }, { passive: false });

  // Click or drag directly on the minimap to jump the camera.
  const canvas = $('minimap');
  let mmDown = false;
  const jumpTo = (e) => {
    const rect = canvas.getBoundingClientRect();
    const fx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const fy = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const wrap = frame.querySelector('.map-wrap');
    frame.scrollLeft = Math.max(0, wrap.offsetLeft + fx * wrap.offsetWidth - frame.clientWidth / 2);
    frame.scrollTop = Math.max(0, wrap.offsetTop + fy * wrap.offsetHeight - frame.clientHeight / 2);
    renderMinimap();
  };
  canvas.addEventListener('pointerdown', (e) => {
    mmDown = true;
    canvas.setPointerCapture?.(e.pointerId);
    jumpTo(e);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (mmDown) jumpTo(e);
  });
  canvas.addEventListener('pointerup', () => { mmDown = false; });
  canvas.addEventListener('pointercancel', () => { mmDown = false; });
  window.addEventListener('resize', () => renderMinimap());
})();

// Flip to true to show the 2 player button on the home screen again. The 2 player rules stay in the game either way.
const SHOW_TWO_PLAYER = false;
$('mode-duo').hidden = !SHOW_TWO_PLAYER;
{
  let saved = null;
  try { saved = localStorage.getItem(LENGTH_KEY); } catch { /* storage may be blocked */ }
  setLength(saved === 'endless', false);
}
$('length').addEventListener('click', (event) => {
  const button = event.target.closest('[data-length]');
  if (button) setLength(button.dataset.length === 'endless');
});
$('continue').addEventListener('click', continueGame);
$('finish-game').addEventListener('click', askToFinish);
showMenu();
// The city is saved when the page is put away or closed, and at the end of every turn.
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.addEventListener('pagehide', save);
// Enter starts a game from anywhere on the home screen, unless a button or summary has focus and uses Enter itself.
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' || $('menu').hidden || $('dialog').open || $('scenario-list').open || event.target.closest?.('button, summary, a')) return;
  event.preventDefault(); // Or the same key press would answer the question it opens.
  newFromMenu('solo');
});
document.querySelectorAll('[data-mode]').forEach((button) => {
  button.addEventListener('click', () => newFromMenu(button.dataset.mode));
});
$('scenarios').addEventListener('click', openScenarios);
$('scenario-close').addEventListener('click', () => $('scenario-list').close());
$('scenario-cards').addEventListener('click', (event) => {
  const card = event.target.closest('[data-scenario]');
  if (!card) return;
  $('scenario-list').close();
  replaceSave(() => startScenario(card.dataset.scenario));
});
$('map').addEventListener('keydown', onMapKey);
$('undo').addEventListener('click', undo);
$('pause').addEventListener('click', togglePause);
{
  let saved = null;
  try { saved = localStorage.getItem(SPEED_KEY); } catch { /* storage may be blocked */ }
  setSpeed(saved, false);
  $('speed').addEventListener('click', (event) => {
    const button = event.target.closest('[data-speed]');
    if (button) setSpeed(button.dataset.speed);
  });
  $('speed').addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + step + SPEEDS.length) % SPEEDS.length]);
    $('speed').querySelector(`[data-speed="${speed}"]`).focus();
  });
}
$('end-turn').addEventListener('click', () => (state.over ? carryOn() : finishTurn()));
$('map-toggle').addEventListener('click', toggleMinimap);
$('minimap-card').hidden = !minimapOpen;
$('map-toggle').setAttribute('aria-pressed', String(minimapOpen));
$('bar-menu').addEventListener('click', () => {
  const bar = document.querySelector('.game > .bar');
  const open = bar.classList.toggle('menu-open');
  $('bar-menu').setAttribute('aria-expanded', String(open));
});
// On a computer the menu is a small drop-down: a click elsewhere or Escape closes it.
const closeBarMenu = () => {
  document.querySelector('.game > .bar').classList.remove('menu-open');
  $('bar-menu').setAttribute('aria-expanded', 'false');
};
document.addEventListener('pointerdown', (event) => {
  if (window.matchMedia('(min-width: 860px)').matches && !event.target.closest?.('#bar-menu, #bar-more')) closeBarMenu();
});
$('report').addEventListener('click', () => { $('report').hidden = true; });
$('budget-open').addEventListener('click', () => {
  closeBarMenu();
  openBudget();
});
$('budget-card').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const { tax, funding, loan, deal, power, water } = button.dataset;
  if (button.classList.contains('budget-close')) closeBudget();
  else if (deal) changeBudget(takeDeal(state, deal), `You made a deal with ${TOWNS[deal].name}.`);
  else if ((power ?? water) !== undefined && button.getAttribute('aria-pressed') !== 'true') {
    changeBudget(setEnergy(state, power !== undefined ? 'power' : 'water', Number(power ?? water)), `${power !== undefined ? 'Power' : 'Water'} trade changed.`);
  } else if (loan) changeBudget(takeLoan(state, Number(loan)), `You borrowed $${loan}.`);
  else if (button.getAttribute('aria-pressed') !== 'true') {
    changeBudget(setBudget(state, { tax, funding }), tax ? `Tax is now ${tax}.` : `Service funding is now ${funding}.`);
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !$('dialog').open) closeBudget();
});
// The first tap anywhere else in the game puts the report away, so the clock runs again.
$('game').addEventListener('pointerdown', (event) => { if (!$('report').contains(event.target)) $('report').hidden = true; }, true);
$('report-toggle').setAttribute('aria-pressed', String(reportsOn));
$('report-toggle').addEventListener('click', () => {
  reportsOn = !reportsOn;
  try { localStorage.setItem(REPORT_KEY, reportsOn ? 'on' : 'off'); } catch { /* storage may be blocked */ }
  $('report-toggle').setAttribute('aria-pressed', String(reportsOn));
  if (!reportsOn) $('report').hidden = true;
});
// The card of a person in the street. A mouse shows it by hovering. A tap shows it only on a road tile, where there is
// nothing to build, so a tap meant for a building spot is never taken.
let cardTimer = 0;
let lookAt = 0;
function showPerson(person, x, y) {
  const card = $('person-card');
  if (person) hideTileCard();
  clearTimeout(cardTimer);
  card.hidden = !person;
  if (!person) return;
  const { name, role, line } = personCard(state, person);
  card.innerHTML = `<b>${name}</b><small>${role}</small><span>${line}</span>`;
  card.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - 188, x + 12)))}px, ${Math.round(Math.max(8, y - 74))}px)`;
  cardTimer = setTimeout(() => { card.hidden = true; }, 3500);
}
$('map').addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse' || event.buttons || event.timeStamp - lookAt < 120 || !state) return;
  lookAt = event.timeStamp;
  const person = people.personAt(event.clientX, event.clientY);
  if (person || !$('person-card').hidden) showPerson(person, event.clientX, event.clientY);
});
$('map').addEventListener('click', (event) => {
  const index = tiles.indexOf(event.target.closest('.tile'));
  if (index < 0 || !isRoad(index) || !event.clientX) return;
  const person = people.personAt(event.clientX, event.clientY, 8);
  if (person) showPerson(person, event.clientX, event.clientY);
});

// The card about a building: shown by resting the mouse on it, or by tapping or clicking it.
const hasCard = (index) => Boolean(state.tiles[index]) && !['road', 'rail', 'highway'].includes(state.tiles[index].type);

function hideTileCard() {
  clearTimeout(tileCardTimer);
  cardTile = null;
  $('tile-card').hidden = true;
}

function fillTileCard() {
  if (cardTile === null || !hasCard(cardTile)) return hideTileCard();
  const card = $('tile-card');
  const text = inspectTile(cardTile);
  const cut = text.indexOf(': ');
  const title = document.createElement('b');
  const body = document.createElement('span');
  title.textContent = cut < 0 ? '' : text.slice(0, cut);
  body.textContent = cut < 0 ? text : text.slice(cut + 2);
  card.replaceChildren(title, body);
  card.hidden = false;
  // Above the building, or under it when there is no room above. Never off the screen.
  const box = tiles[cardTile].getBoundingClientRect();
  const half = card.offsetWidth / 2 + 8;
  const above = box.top - card.offsetHeight - 8;
  card.style.left = `${Math.min(Math.max(box.left + box.width / 2, half), window.innerWidth - half) - card.offsetWidth / 2}px`;
  card.style.top = `${above >= 8 ? above : Math.min(box.bottom + 8, window.innerHeight - card.offsetHeight - 8)}px`;
}

// `stay` is how long it stays, in milliseconds. Without it the card stays until something hides it.
function showTileCard(index, stay) {
  clearTimeout(tileCardTimer);
  cardTile = index;
  fillTileCard();
  if (stay) tileCardTimer = setTimeout(hideTileCard, stay);
}

let restTile = null;
$('map').addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse') return;
  const element = event.target.closest('.tile');
  const index = element ? tiles.indexOf(element) : null;
  if (index === restTile) return;
  restTile = index;
  hideTileCard();
  if (index === null || !state || picking || tool === 'clear' || !hasCard(index)) return;
  tileCardTimer = setTimeout(() => showTileCard(index), 300);
});
$('map').addEventListener('pointerleave', (event) => {
  if (event.pointerType !== 'mouse') return;
  restTile = null;
  hideTileCard();
});
$('map-frame').addEventListener('scroll', () => { if (!$('tile-card').hidden) fillTileCard(); }, { passive: true });
window.addEventListener('pointerdown', (event) => { if (!$('map').contains(event.target)) hideTileCard(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') hideTileCard(); });

$('bar-more').addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  event.stopPropagation();
  closeBarMenu();
  $('bar-menu').focus();
});
$('view-toggle').addEventListener('click', toggleView);
for (const id of ['data-toggle', 'data-top']) {
  $(id).addEventListener('click', () => {
    closeBarMenu(); // Or the menu would cover the map.
    setDataView(nextView(dataView, state));
  });
}
$('views-next').addEventListener('click', () => {
  setDataView(nextView(dataView, state));
  if (dataView === 'normal') ($('data-top').offsetParent ? $('data-top') : $('bar-menu')).focus();
});
$('views-close').addEventListener('click', () => setDataView('normal'));
// The picker lists the views this game has, see open.
function fillViewPicker() {
  const views = viewsFor(state);
  $('views-pick').innerHTML = VIEW_GROUPS.map((group) => `<optgroup label="${group}">${views
    .filter((view) => view.group === group).map((view) => `<option value="${view.id}">${view.name}</option>`).join('')}</optgroup>`).join('');
}
$('views-pick').addEventListener('change', (event) => setDataView(event.target.value));
$('night-toggle').addEventListener('click', toggleNight);
$('sound-toggle').addEventListener('click', toggleSound);
$('upgrade-btn').addEventListener('click', doUpgrade);
$('pick-btn').addEventListener('click', () => setPicking(!picking));
$('pick-join').addEventListener('click', joinPicks);
$('pick-square').addEventListener('click', pickSquare);
$('pick-go').addEventListener('click', levelUpPicks);
$('pick-cancel').addEventListener('click', () => setPicking(false));
$('zoom-in').addEventListener('click', () => setTilePx(tilePx * 1.25));
$('zoom-out').addEventListener('click', () => setTilePx(tilePx / 1.25));
$('zoom-fit').addEventListener('click', fitMap);
$('zoom-center').addEventListener('click', centerOnBridge);
$('rotate-left').addEventListener('click', () => rotateMap(-1));
$('rotate-right').addEventListener('click', () => rotateMap(1));
$('quit').addEventListener('click', quit);
$('dialog-cancel').addEventListener('click', () => $('dialog').close());
document.addEventListener('keydown', (event) => {
  if ($('game').hidden || $('dialog').open || state.over || event.target.closest?.('select')) return;
  // Zoom uses the shifted keys and the number pad, because 0, - and = pick tools.
  if (event.key === '+' || event.code === 'NumpadAdd') {
    event.preventDefault();
    setTilePx(tilePx * 1.25);
    return;
  }
  if (event.key === '_' || event.code === 'NumpadSubtract') {
    event.preventDefault();
    setTilePx(tilePx / 1.25);
    return;
  }
  if (event.key === ')' || event.code === 'Numpad0') {
    event.preventDefault();
    fitMap();
    return;
  }
  if (event.key.toLowerCase() === 'm' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    toggleMinimap();
    return;
  }
  if ((event.key.toLowerCase() === 'q' || event.key.toLowerCase() === 'e') && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    rotateMap(event.key.toLowerCase() === 'q' ? -1 : 1);
    return;
  }
  if (event.key.toLowerCase() === 'c' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    centerOnBridge();
    return;
  }
  if (event.key.toLowerCase() === 'p' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    togglePause();
    return;
  }
  if (event.key.toLowerCase() === 'z' && !event.altKey) {
    event.preventDefault();
    undo();
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  // Escape first takes the picks away, and a second one stops picking.
  if (event.key === 'Escape' && picking && !event.defaultPrevented) {
    event.preventDefault();
    if (!picks.length) {
      setPicking(false);
      return;
    }
    picks = [];
    say('Nothing picked.');
    return;
  }
  if (event.key.toLowerCase() === 'g') {
    event.preventDefault();
    if (tool !== 'levelup') pickTool('levelup');
    if (!lockedReason(state, 'levelup')) setPicking(!picking);
    return;
  }
  if (event.key.toLowerCase() === 'v') {
    event.preventDefault();
    setDataView(nextView(dataView, state));
    return;
  }
  const lower = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  const picked = EXTRA_KEYS[lower] ?? (/^[1-9]$/.test(lower) ? TOOL_TABS.find((t) => t.id === activeTab)?.tools[Number(lower) - 1] : undefined);
  if (picked) pickTool(picked);
});
setInterval(tick, TICK_MS);
