import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as game from '../src/game.js';

// main.js needs a page to run, so a rule it calls but never imports would only fail in the browser.
test('main.js imports every rule it calls', async () => {
  const source = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  const imported = new Set([...source.matchAll(/^import\s*\{([^}]*)\}/gm)].flatMap((m) => m[1].split(',').map((name) => name.trim().split(/\s+as\s+/).pop())));
  const missing = Object.keys(game).filter((name) => !imported.has(name)
    && new RegExp(`(?<![.\\w$])${name}\\(`).test(source)
    && !new RegExp(`(function|const|let) ${name}\\b`).test(source));
  assert.deepEqual(missing, []);
});
