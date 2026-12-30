# Metrocity

A small city building web game for 1 or 2 players on one screen, inspired by classic
city builders. It is a static site meant for `https://apexplay.github.io/metrocity/`.

## Work in a git worktree

Do every change in its own git worktree and branch, never in the main checkout. Only the
initial commit went straight to `main`.

```sh
git fetch origin
git worktree add .worktrees/<short-name> -b <short-name> origin/main
cd .worktrees/<short-name>
```

When the work is done, go through the finishing checklist.

## Finishing checklist

Do these steps in order. A step is done only when its result is true, not when you have tried
it. If one fails, fix the cause and start again from step 1. If you can't fix it, stop and tell
the user which step failed and why.

1. **Catch up with `main`.** Other work may have landed since you started. Run
   `git fetch origin` and `git merge origin/main`, and resolve any conflicts.
2. **Update what goes with the change.** Rule changes have tests. `README.md`, this file, and
   the plan in `docs/plans/` still match the game. If players will notice the change, raise the
   version (see Version number) above the one on `main`.
3. **Run `npm run check`.** It passes with no failures.
4. **Play it.** If anything players see or do has changed, run `npm run playtest`, only as much of it
   as the change needs: `-- --mode solo|duo` and `-- --size laptop|phone` pick one game. It plays a few
   turns in headless Edge and fails on console errors, failed requests or sideways overflow. It does not
   judge looks or rules, and 1 player is not played to the end: still look at (or screenshot) any new
   feature itself, and play to the end by hand if you changed how a game ends.
5. **Commit and push.** `git status` shows nothing left over, and the branch is on GitHub.
6. **Open a pull request into `main`.** Say what players will notice and what you tested.
7. **Merge it yourself.** The user has approved this for finished work, so don't wait for them,
   unless they asked to see this change first. If `main` has moved since step 1, go back to
   step 1. Use a merge commit, not a squash. Never push straight to `main`.
8. **Check the live game.** Merging puts the change live. Wait a few minutes, then make sure it
   is at https://apexplay.github.io/metrocity/ and the game still starts. If the change broke
   the game, revert it with a new pull request right away.
9. **Clean up.** From the main checkout:

   ```sh
   git pull --ff-only
   git worktree remove .worktrees/<short-name>
   git branch -d <short-name>
   ```

   If one of the last two refuses, there is unsaved or unmerged work. Look at it, and do not force it.
10. **Report.** Tell the user what changed, with links to the live game and the pull request.

## Version number

The menu and the game show the version below the title, as `x.y.z`. It is written in `package.json` and
`index.html`, and `npm run check` fails if they differ. Raise it once per pull request:

- **z** for fixes and small touch-ups: 1.2.0 becomes 1.2.1
- **y** for something new to see or do: 1.2.1 becomes 1.3.0
- **x** only when the user asks for it: 1.3.0 becomes 2.0.0

Changes players can't notice, such as docs or tests, keep the same version.

## Commands

There is nothing to install. Node 22 or newer is enough.

- `npm start` serves the game at http://localhost:8000
- `npm run check` runs the file checks and the tests. It must pass before every commit.
- `npm test` runs only the tests
- `npm run playtest` plays the game in headless Edge (step 4). Set `EDGE` if Edge is somewhere else.

## Where things go

- `src/game.js` holds all rules and numbers, as pure functions. No DOM, timers, or randomness.
- `src/terrain.js` holds the Land tools and the changes they make to the ground, as pure functions. Ask `isWaterIn(state, index)`, not `isWater`, when a state is at hand.
- `src/maps.js` holds the size of the land, the water, the first roads, and what differs on each named map, as pure data.
  Never change the water, ridges or seed of a released map: saved cities keep only its id. Add a new id instead.
- `src/scenarios.js` holds the scenario towns (land, start, money, years, goals) as pure data plus `goalsOf(state)`.
  Their layouts are in `src/maps.js` and follow the same "new id only" rule. `src/scenario-menu.js` builds their cards and
  goal lists; its styles are in `scenarios.css`. Best stars are kept under their own storage key (`src/save.js`).
  Use `yearsOf(state)` for how long a game lasts, never the mode's years directly.
- `src/mood.js` holds how happy each home is, land value, and the Moving homes extra, as pure functions. A mood never reads
  `homeSize`, or the two would call each other.
- `src/wellbeing.js` holds smoke, safety, fire care and health, each a level from 0 to 3 for any tile, as pure functions.
  `src/mood.js` uses it, so it may not use `game.js` until a function is called.
- `src/main.js` draws the state and turns input into moves. It holds no rules.
- `src/hud.js` holds the short texts of the phone HUD (demand hint, small clock), as pure functions. The phone layout itself is the last section of `styles.css`.
- `src/budget.js` holds Town money (tax, service funding, loans) as pure functions; `src/budget-card.js` builds its panel and `budget.css` styles it.
- `src/trade.js` holds the neighbor towns, their deals and power and water trade, as pure functions (signpost spots are in `src/maps.js`).
- `src/networks.js` holds what is joined along the roads and who gets the supply (`spread`, for water too), and the Power and lights
  extra, as pure functions. Power lines are `state.lines`, a per-tile map of their own.
- `src/zones.js` holds the Growing zones extra (zones, demand, what grows, its star goals), as pure functions. Use `starGoals(state)`, not `STAR_GOALS`.
- `src/surprises.js` holds the Surprises extra (the calendar, forecast, closings, weather and repair), as pure functions; `surprises.css` is its look. `extras.surprises` is `'gentle'` or `'lively'`, and
  a building closed for repairs has `closedUntil` (`isClosed`; `working` is null for it).
- `src/garbage.js` holds the Clean streets extra (bags and who picks them up), as pure functions.
- `src/views.js` holds the data views (who reaches which tile, and the legend words), as pure functions; `views.css` is their patterns and the legend card. A new view is one more entry in `VIEWS`.
- `src/help.js` holds the starting view spot, the build preview and the demand sentence, as pure functions; `src/hold.js` is press and hold on touch screens. Their styles are in `help.css`.
- `src/hint.js` is the hover text of the compact icons. Give an element `data-hint` (first line is the name) instead of `title`, and an
  `aria-label`. Add a `data-hint-key` if a redraw makes the element anew. It shows on hover, keyboard focus, and press and hold.
- `bars.css` is the look of the top bar and the bottom dock. It loads last, on top of `styles.css`.
- `src/save.js` turns a game into the text kept on the device and back, as pure functions. Change `SAVE_VERSION` when the
  shape of the state changes. `src/chart.js` draws the end chart and keeps its points few.
- `src/streets.js` works out who works where and how they walk there, as pure functions.
- `src/traffic.js` plans the loops the cars drive (corners, U-turns, slower on short roads) and who waits at a junction, as pure functions. Cars are only for show.
  The end of the file holds the rules about how busy each road is (road loads, avenues, Rush hour).
- `src/transport.js` holds highways, level crossings, bus and train lines and who rides them, as pure functions; `src/traffic.js` takes riders off the roads.
- `src/people.js` moves and draws the people on the sidewalks. They never change the rules.
- `src/art.js` holds the tile pictures, as inline SVG: buildings, terrain, trees, mountains and small props.
- `tests/` covers the rules; `tests/balance.test.js` checks that scripted towns still score the same, and `tests/fixtures/` holds old saves that must keep opening. `scripts/` holds the local server and the file checks.
- `docs/plans/` holds update plans written by `/plan-update`.

## Guidelines

- **Players are around 13.** Treat them as able to handle real choices and numbers, and keep it
  suitable for younger children too. No violence, scary or adult content, profanity, gambling, or ads.
  Messages are kind, also when a player loses or makes a mistake.
- **Players stay private.** No accounts, names, chat, tracking, or requests to other sites.
- **Both modes always work.** Test every change in 1 player and 2 player games.
- **Spare the iPad.** Safari closes a tab that uses too much graphics memory. Don't animate anything on the map for
  touch screens (`(hover: hover) and (pointer: fine)` marks a mouse), and never animate a sheet as big as the map.
- **Keep it simple.** Plain HTML, CSS, and JavaScript with no build step. Ask the user before
  adding a dependency.
- **Use relative paths.** The game is served from `/metrocity/`, so `/src/...` would break.
- **Land comes from a seed.** `newGame(mode, seed)` lays out the patches, the mountains (with the ore
  inside them), and the plants, so the same seed always gives the same map. `src/main.js` picks a random seed. Without one the land is bare, which keeps tests simple.
- **Buildings take time.** A building does nothing until `isBuilt` says so. Roads are instant.
  While a building levels up, the old one keeps working, so ask `working` which type counts right now.
  Upgraded types have their own names: use `kindOf` to ask what kind a building is and `levelOf` for its level.
  Joined buildings (two or four) keep one entry per tile, sharing `block`; anything that acts on a whole building goes through `blockOf`.
  A Clean Factory is still a factory: test `kindOf(type) === 'factory'`, never `type === 'factory'`. Only its smoke differs.
- **Rule changes need tests** in `tests/game.test.js`. If you change costs, pay, or starting
  money, check that neither player gets an edge from going first or second.
- **Everyone can play.** Everything works by touch, mouse, and keyboard, on a phone and on a
  laptop. Color is never the only clue, and screen
  readers get a text label for every tile.
- **Our own name and art.** Do not use names, logos, or art from SimCity or other games.

## Skills

- `/plan-update <idea>` plans a game update, for example `/plan-update Bigger City`
- `/optimize [area]` looks for ways to make the game or its checks better

Improve this file and the skills when something in them turns out to be wrong or missing.
