// A short smoke run of the real game in headless Edge: npm run playtest [-- --mode solo|duo] [--size laptop|phone]
// Plays a few turns through the buttons and tiles. 2 player then finishes an endless game, to see the end screen;
// 1 player stops after those turns, as 20 years take far too long here. It fails on a console error, an uncaught
// exception, a failed request, sideways overflow or a button that cannot be clicked.
// It finds tools, upgrades and toggles on the page, so new ones are tried without changing this file.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const SIZES = { laptop: { width: 1366, height: 768, mobile: false }, phone: { width: 390, height: 844, mobile: true } };
const MODES = ['solo', 'duo'];
const LIMIT = 150; // Seconds. A run this long is stuck, so it fails.

const { values } = parseArgs({ options: { mode: { type: 'string' }, size: { type: 'string' } } });
if ((values.mode && !MODES.includes(values.mode)) || (values.size && !SIZES[values.size])) {
  console.error('usage: npm run playtest -- [--mode solo|duo] [--size laptop|phone]');
  process.exit(1);
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const started = Date.now();
const took = () => `${((Date.now() - started) / 1000).toFixed(1)}s`;

// More than one game to play: each gets a process and an Edge of its own, one after the other (at once they are slower).
if (!values.mode || !values.size) {
  const games = (values.mode ? [values.mode] : MODES).flatMap((mode) => (values.size ? [values.size] : Object.keys(SIZES)).map((size) => [mode, size]));
  const codes = [];
  for (const [mode, size] of games) {
    codes.push(await new Promise((done) => {
      spawn(process.execPath, [fileURLToPath(import.meta.url), '--mode', mode, '--size', size], { stdio: 'inherit' }).on('exit', done);
    }));
  }
  const failed = codes.filter((code) => code !== 0).length;
  console.log(failed ? `Play-test FAILED: ${failed} of ${games.length} games had problems (${took()}).` : `Play-test passed: ${games.length} games in ${took()}.`);
  process.exit(failed ? 1 : 0);
}
const { mode, size } = values;
const where = `${mode} ${size}`;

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
  const timer = setTimeout(() => fail(new Error(`The page stopped answering (${method})`)), 30000);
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

// Every building and tool on every tab, as far as money and builds reach.
async function buildAll(width, built) {
  const tabs = await run("document.querySelectorAll('#tool-tabs button').length");
  for (let t = 0; t < tabs; t++) {
    await run(`dismiss(); document.querySelectorAll('#tool-tabs button')[${t}].click()`);
    const tools = await run("ids('#tools button', 'tool')");
    for (const tool of tools) {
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
    await noOverflow(`tool tab ${t + 1}`, width);
  }
}

// The first upgrade on offer on any tab, then taken back.
async function upgradeOne() {
  const bought = await run(`[...document.querySelectorAll('#tool-tabs button')].some((tab) => {
    dismiss();
    tab.click();
    const button = [...document.querySelectorAll('#upgrade-list button[data-upgrade]:not([aria-disabled=true])')].find(shown);
    button?.click();
    return Boolean(button);
  })`);
  await run("dismiss(); press('#undo')");
  return bought;
}

// The zoom, turn and view buttons, and everything in the Menu except leaving or finishing the game.
async function tryControls(width) {
  const controls = await run(`[...document.querySelectorAll('[id^=zoom-], [id^=rotate-], #data-top, #bar-more button, #speed [data-speed], #pause, #hud-toggle')]
    .filter((el) => !['quit', 'finish-game'].includes(el.id))
    .map((el) => el.id ? '#' + el.id : '#speed [data-speed="' + el.dataset.speed + '"]')`);
  for (const control of controls) {
    // A switch is clicked twice, so that whatever it turned on is turned off again.
    const clicks = /^#(zoom|rotate|speed)/.test(control) ? 1 : 2;
    for (let i = 0; i < clicks; i++) {
      await run(`press(${JSON.stringify(control)}); press('#views-close'); dismiss()`);
      await wait(30);
    }
    await noOverflow(`after ${control}`, width);
  }
}

async function play() {
  const { width, height, mobile } = SIZES[size];
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
  await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
  await send('Page.navigate', { url: site });
  await until(`location.href === '${site}' && document.readyState === 'complete'`, 'the page');
  await run(HELPERS);
  await noOverflow('the start screen', width);
  // 2 player is played with no last year, so "Finish game" reaches its end screen in a couple of turns.
  if (mode === 'duo') await press('[data-length=endless]');
  // The 2 player button may be hidden. It still works, so it is clicked all the same.
  await run(`document.querySelector('[data-mode=${mode}]').click()`);
  await until("shown(document.querySelector('#game'))", 'the game');
  await wait(200);
  await noOverflow('the game', width);
  // Laying out and painting the map in software makes every click slow and tells us nothing: errors and widths stay the same.
  await run("document.querySelector('#map-frame').style.contentVisibility = 'hidden'");

  const built = new Set();
  await buildAll(width, built);
  if (!built.size) problem('nothing could be built');
  await tryControls(width);
  await press('#end-turn');
  // By now some of what was built is finished, so there may be something to upgrade.
  const upgraded = await upgradeOne();
  await press('#end-turn');

  const played = `${built.size} tools used, ${upgraded ? '1 upgrade' : 'no upgrade on offer'}, 2 turns`;
  if (mode === 'solo') return played;

  await press('#finish-game');
  await press('#dialog-ok');
  const ended = "document.querySelector('#dialog').open && document.querySelector('#dialog-ok').textContent === 'Play again'";
  for (let turns = 0; !await run(ended); turns++) {
    if (turns > 5) throw new Error('No end screen after Finish game');
    await run('dismiss()');
    await press('#end-turn');
  }
  await run("document.querySelector('#map-frame').style.contentVisibility = ''");
  await wait(200);
  await noOverflow('the end screen', width);
  return `${played}, end screen "${await run("document.querySelector('#dialog-title').textContent")}"`;
}

async function close() {
  const gone = new Promise((done) => edge.once('exit', done));
  await send('Browser.close').catch(() => edge.kill());
  await Promise.race([gone, wait(5000).then(() => edge.kill())]);
  ws.close();
  server.close();
  server.closeAllConnections();
  edge.stderr.destroy();
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* Edge may still hold a file */ }
}

// The only Edge ever stopped is the one started here, also when the run is stuck or interrupted.
const giveUp = (why) => {
  console.error([why, ...problems].join('\n'));
  edge.kill();
  process.exit(1);
};
setTimeout(() => giveUp(`Play-test stopped: still at [${where}] after ${LIMIT}s`), LIMIT * 1000).unref();
process.on('SIGINT', () => giveUp('Play-test interrupted'));
process.on('SIGTERM', () => giveUp('Play-test interrupted'));

try {
  for (const domain of ['Runtime', 'Page', 'Log', 'Network']) await send(`${domain}.enable`);
  // Each run starts as a first visit: nothing saved, no settings.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'try { localStorage.clear(); } catch {}' });
  console.log(`${where}: ${await play()} (${took()})`);
} catch (error) {
  problem(error.message);
} finally {
  await close();
}

if (problems.size) console.error([`${where}: ${problems.size} problem(s)`, ...problems].join('\n'));
// Edge's helper processes can hold its output open for a while; there is nothing left to wait for.
process.exit(problems.size ? 1 : 0);
