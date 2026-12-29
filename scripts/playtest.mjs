// A short smoke run of the real game in headless Edge: npm run playtest [-- --mode solo|duo] [--size laptop|phone]
// Plays a few turns through the buttons and tiles, then ends years until the end screen. It fails on a console
// error, an uncaught exception, a failed request, sideways overflow or a game that cannot be played to the end.
// It finds tools, upgrades and toggles on the page, so new ones are tried without changing this file.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';

const SIZES = { laptop: { width: 1366, height: 768, mobile: false }, phone: { width: 390, height: 844, mobile: true } };
const MODES = ['solo', 'duo'];
const PLAYED_TURNS = 3; // Turns with moves in them. After these, years are only ended.

const { values } = parseArgs({ options: { mode: { type: 'string' }, size: { type: 'string' } } });
if ((values.mode && !MODES.includes(values.mode)) || (values.size && !SIZES[values.size])) {
  console.error('usage: npm run playtest -- [--mode solo|duo] [--size laptop|phone]');
  process.exit(1);
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const started = Date.now();

// Serves the folder the script is run from, so it plays whichever worktree that is.
const root = resolve('.');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const server = createServer(async (request, response) => {
  try {
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = join(root, path.endsWith('/') ? `${path}index.html` : path);
    if (!file.startsWith(root + sep)) throw new Error('Outside the game');
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch {
    response.writeHead(404).end('Not found');
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const site = `http://127.0.0.1:${server.address().port}/`;

// An Edge of its own, with a throwaway profile. Only this one is ever closed.
const EDGE = process.env.EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = mkdtempSync(join(tmpdir(), 'playtest-'));
const edge = spawn(EDGE, ['--headless', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const debugPort = await new Promise((done, fail) => {
  let text = '';
  edge.stderr.on('data', (data) => {
    text += data;
    const found = text.match(/DevTools listening on ws:\/\/[^:]+:(\d+)\//);
    if (found) done(found[1]);
  });
  edge.on('error', fail);
  edge.on('exit', () => fail(new Error('Edge closed before it could be used')));
  setTimeout(() => fail(new Error('Edge did not start')), 20000).unref();
}).catch((error) => {
  console.error(`${error.message}. Set EDGE to the path of msedge.exe or chrome.exe.`);
  edge.kill();
  process.exit(1);
});

const problems = new Set();
let where = '';
const problem = (text) => problems.add(`[${where}] ${text}`);

const tab = await (await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((done) => ws.addEventListener('open', done));
let lastId = 0;
const calls = new Map();
const urls = new Map();
ws.addEventListener('message', ({ data }) => {
  const { id, method, params, result, error } = JSON.parse(data);
  if (id) {
    calls.get(id)?.({ result, error });
    calls.delete(id);
  } else if (method === 'Runtime.exceptionThrown') {
    problem(`uncaught: ${params.exceptionDetails.exception?.description ?? params.exceptionDetails.text}`);
  } else if (method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(params.type)) {
    problem(`console.${params.type}: ${params.args.map((arg) => arg.value ?? arg.description).join(' ')}`);
  } else if (method === 'Log.entryAdded' && params.entry.level === 'error' && params.entry.source !== 'network') {
    problem(`browser: ${params.entry.text}`);
  } else if (method === 'Network.requestWillBeSent') {
    urls.set(params.requestId, params.request.url);
  } else if (method === 'Network.responseReceived' && params.response.status >= 400) {
    problem(`request ${params.response.status}: ${params.response.url}`);
  } else if (method === 'Network.loadingFailed' && !params.canceled) {
    problem(`request failed (${params.errorText}): ${urls.get(params.requestId)}`);
  }
});
const send = (method, params = {}) => new Promise((done, fail) => {
  const id = ++lastId;
  const timer = setTimeout(() => fail(new Error(`The page stopped answering (${method})`)), 15000);
  calls.set(id, ({ result, error }) => {
    clearTimeout(timer);
    if (error) fail(new Error(`${method}: ${error.message}`));
    else done(result);
  });
  ws.send(JSON.stringify({ id, method, params }));
});
const run = async (expression) => {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
};

// Runs in the page. press() clicks an element a player can see: it opens the Menu first if the button is folded away.
const HELPERS = `
  window.shown = (el) => Boolean(el) && el.checkVisibility({ checkVisibilityCSS: true });
  window.press = (selector) => {
    const el = document.querySelector(selector);
    if (el && !shown(el) && el.closest('#bar-more')) document.querySelector('#bar-menu').click();
    if (!shown(el) || el.disabled) return false;
    el.click();
    return true;
  };
  window.ids = (selector, key) => [...document.querySelectorAll(selector)].filter(shown).map((el) => el.dataset[key] ?? el.id);
  window.dismiss = () => {
    if (document.querySelector('#dialog').open) press('#dialog-cancel') || press('#dialog-ok');
  };
`;

async function until(expression, what) {
  for (let i = 0; i < 100; i++) {
    if (await run(expression).catch(() => false)) return;
    await wait(100);
  }
  throw new Error(`Timed out waiting for ${what}`);
}

async function press(selector) {
  if (!await run(`press(${JSON.stringify(selector)})`)) throw new Error(`Cannot click ${selector}`);
}

async function noOverflow(screen, width) {
  const wide = await run('Math.max(document.documentElement.scrollWidth, document.body.scrollWidth, innerWidth)');
  if (wide > width) problem(`sideways overflow on ${screen}: ${wide}px wide on a ${width}px screen`);
}

// Every building on every tab, and one upgrade. Each turn starts at another tool, as money and builds run out.
async function takeTurn(turn, width, built) {
  const tabs = await run("document.querySelectorAll('#tool-tabs button').length");
  for (let t = 0; t < tabs; t++) {
    await run(`dismiss(); document.querySelectorAll('#tool-tabs button')[${t}].click()`);
    const tools = await run("ids('#tools button', 'tool')");
    for (let i = 0; i < tools.length; i++) {
      const tool = tools[(i + turn) % tools.length];
      const done = await run(`(() => {
        dismiss();
        if (!press('#tools [data-tool="${tool}"]')) return false;
        const spots = document.querySelectorAll('#map button.allowed');
        if (!spots.length) return false;
        spots[Math.floor(spots.length / 2)].click();
        dismiss();
        return true;
      })()`);
      if (done) built.add(tool);
    }
    const upgrades = await run("ids('#upgrade-list button[data-upgrade]:not([aria-disabled=true])', 'upgrade')");
    if (upgrades.length) await run(`press('#upgrade-list [data-upgrade="${upgrades[0]}"]')`);
    await noOverflow(`tool tab ${t + 1}`, width);
  }
  await run("press('#undo')");
}

// The zoom, turn and view buttons, and everything in the Menu except leaving or finishing the game.
async function tryControls(width) {
  const controls = await run(`[...document.querySelectorAll('[id^=zoom-], [id^=rotate-], #data-top, #bar-more button, #speed [data-speed], #pause, #hud-toggle')]
    .filter((el) => !['quit', 'finish-game'].includes(el.id))
    .map((el) => el.id ? '#' + el.id : '#speed [data-speed="' + el.dataset.speed + '"]')`);
  for (const control of controls) {
    // Twice, so that whatever it switched on is switched off again.
    for (let i = 0; i < 2; i++) {
      await run(`press(${JSON.stringify(control)}); press('#views-close'); dismiss()`);
      await wait(30);
    }
    await noOverflow(`after ${control}`, width);
  }
}

async function play(mode, sizeName) {
  const { width, height, mobile } = SIZES[sizeName];
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
  await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  // Each run starts as a first visit.
  await send('Storage.clearDataForOrigin', { origin: new URL(site).origin, storageTypes: 'all' });
  await send('Page.navigate', { url: `${site}?run=${mode}-${sizeName}` });
  await until(`location.search === '?run=${mode}-${sizeName}' && document.readyState === 'complete'`, 'the page');
  await run(HELPERS);
  await noOverflow('the start screen', width);
  // The 2 player button may be hidden. It still works, so it is clicked all the same.
  await run(`document.querySelector('[data-mode=${mode}]').click()`);
  await until("shown(document.querySelector('#game'))", 'the game');
  await wait(200);
  await noOverflow('the game', width);

  const built = new Set();
  for (let turn = 0; turn < PLAYED_TURNS; turn++) {
    await takeTurn(turn, width, built);
    if (turn === 0) await tryControls(width);
    await press('#end-turn');
    await wait(200);
  }
  if (!built.size) problem('nothing could be built');

  const ended = "document.querySelector('#dialog').open && document.querySelector('#dialog-ok').textContent === 'Play again'";
  let turns = PLAYED_TURNS;
  while (!await run(ended)) {
    if (++turns > 100) throw new Error('No end screen after 100 turns');
    await run('dismiss()');
    await press('#end-turn');
  }
  await wait(200);
  await noOverflow('the end screen', width);
  return `${built.size} tools used, ${turns} turns, "${await run("document.querySelector('#dialog-title').textContent")}"`;
}

async function close() {
  const gone = new Promise((done) => edge.once('exit', done));
  await send('Browser.close').catch(() => edge.kill());
  await Promise.race([gone, wait(5000).then(() => edge.kill())]);
  ws.close();
  server.close();
  server.closeAllConnections();
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* Edge may still hold a file */ }
}

try {
  for (const domain of ['Runtime', 'Page', 'Log', 'Network']) await send(`${domain}.enable`);
  for (const mode of values.mode ? [values.mode] : MODES) {
    for (const size of values.size ? [values.size] : Object.keys(SIZES)) {
      where = `${mode} ${size}`;
      const before = Date.now();
      try {
        const summary = await play(mode, size);
        console.log(`${where}: ${summary} (${((Date.now() - before) / 1000).toFixed(1)}s)`);
      } catch (error) {
        problem(error.message);
      }
    }
  }
} finally {
  await close();
}

const seconds = ((Date.now() - started) / 1000).toFixed(1);
if (problems.size) {
  console.error(`\n${problems.size} problem(s) after ${seconds}s:\n${[...problems].join('\n')}`);
  process.exitCode = 1;
} else {
  console.log(`Play-test passed in ${seconds}s.`);
}
