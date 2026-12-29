# City Systems

## Goal

Give players around 13 a deeper city to run: change your mind about anything you built, see how the
city is doing on the map, keep people happy, take on scenario towns, and switch on bigger systems
(power, water, zones, surprises) when you want more to think about.

Written against version 1.31.2. Sixteen releases, 1.32.0 to 1.48.0. Each is one branch, one pull request
and one coding agent, and the game is complete and playable after each one.

| Version | Release | On by default? | Needs |
| --- | --- | --- | --- |
| 1.32.0 | 1. Bulldozer, and the base for extras | Yes | |
| 1.33.0 | 2. Data views | Yes | 1 |
| 1.34.0 | 4. Scenario towns | Own picker | 1 |
| 1.35.0 | 14. Land tools | Yes | 1 |
| 1.36.0 | 3. Happy homes and land value | Faces yes, moving out is an extra | 2 |
| 1.38.0 | 5. Town money: tax, funding, loans | Yes, starts neutral | 3 |
| 1.39.0 | 6. Clean air, safety and health | Views yes, effects with "Happy homes" | 3 |
| 1.40.0 | 7. Busy roads | Views yes, effects are an extra | 3 |
| 1.41.0 | 8. Buses | Yes | 7 |
| 1.42.0 | 9. Rail and highway | Yes | 8 |
| 1.43.0 | 10. Power | Extra | 3 |
| 1.44.0 | 11. Water and sewage | Extra | 10 |
| 1.45.0 | 12. Garbage and recycling | Extra | 6 |
| 1.46.0 | 13. Zones | Extra | 3 |
| 1.47.0 | 15. Neighbor towns and trade | Yes | 5 |
| 1.48.0 | 16. Surprises | Extra | 6, 10, 11 |

The versions above are the planned order. Each release takes the next free one when it merges (1.37.0 went to "Level Up
several", which is not in this table).

## Rules for every release

**Balance.** Three builds a year, 20 or 12 years, and stars at 300, 600 and 900 stay. With every extra
off, a game scores exactly what it scores today. Release 1 adds `tests/balance.test.js`: a scripted
20 year town and a scripted 2 player game whose score, money and people are fixed numbers. Later releases
must not change those numbers, except by choosing something new in the script.

**Extras.** `state.extras` is a plain object such as `{ moving: true, power: true }`. A missing object or
key means off, so saved games keep the rules they started with. Extras are chosen on the start screen, are
fixed for that game, and apply to both players alike. `hasExtra(state, id)` is the only way to ask.

**Saves.** Keep `SAVE_VERSION = 1`. `unpack` returns null for any other number, so raising it would throw
away every saved city. All new state is optional and has a default:

- Small new fields at the top of the state come through `unpack` untouched already. Check them there: a
  broken value falls back to its default, it does not reject the save.
- New per-tile maps go in `MAPS` and `FITS` in `src/save.js`, read as `small[name] ?? []`.
- New fields on a tile must also be kept by `whenFinished` in `src/game.js`, which today copies only
  `type`, `owner` and `withers`.
- Every release adds a test that a save written by 1.31.2 (kept as `tests/fixtures/save-1.31.2.json`,
  added in release 1) still opens and plays on for a year.

**The income cache.** `tallies` in `src/game.js` remembers results by year, month, over, upgrades and
land. Anything new that changes income or people must be in its key, or the numbers go stale. Release 1
moves the key to one function, `tallyKey(state)`, and each release adds to it.

**No randomness in rules.** Undo keeps earlier states and `advanceMonth` runs over all of them, so rules must
give the same answer every time. Release 1 exports `chance(state, index, salt)` from `src/game.js`: a 0 to 1
number hashed from `state.salt`, year, month and index. `main.js` picks `salt` for a new game; it is 0 when missing.

**Where code goes.** Each system gets its own pure file in `src/`, called from `src/game.js` in one or two
places. That keeps `game.js` readable and pull requests apart. Rule files import numbers and maps, not
`main.js`. A new CSS file must also be linked in `index.html` and added to the list in `scripts/check.mjs`.

**Phone and laptop.** Number keys pick tools 1 to 9 in a tab, and Civic already has nine. New tools go in a
new **Land** tab (release 1) or a new **Travel** tab (release 8), never a tenth tool in a tab. On a phone,
panels open as a sheet over the map with a close button. All targets are at least 44 px. Views and warnings
use a pattern, icon or word as well as color.

**Tone.** Nobody is ever hurt. People "move to a nearby town", buildings are "closed for repairs". Every
problem message names one thing that would help.

**Two players.** The 2 player button is hidden (`SHOW_TWO_PLAYER = false`), but its rules are still tested.
Roads, pipes, land and views are shared; money, tax, loans and zones belong to one city.

---

## 1.32.0: Bulldozer, and the base for extras

**Rules**
- **Clear** becomes **Bulldozer**. It costs no build. The id stays `clear`.
- Own building: costs $10 as today. Clearing in the same turn is still what Undo is for. No refund, so building
  and clearing can never earn money.
- Road: $5. Refused if it is the only road beside any building, finished or not: "The bakery needs this road. Build another road
  beside it first." This keeps the rule that every building has a road, and stops one player from cutting off the other.
- Bridge: $10, same rule. The last road tile on the map can't be cleared.
- Mountains stay at $40. The other city's buildings are still refused.
- A Town Hall or station that is cleared may be built again at full price.
- City levels, unlocks and records are never lost by clearing.

**Code**
- `src/game.js`: `usesBuild`, `costOf`, the refusal reasons near line 736, `act`; new `roadIsNeeded(state, index)`,
  `hasExtra`, `chance`, `tallyKey`; `newGame` takes `extras` and `salt`.
- `src/main.js`: move `clear` from Civic to a new Land tab in `TOOL_TABS`; `helpFor`, `build`, `updateRangeHighlight`.
- `index.html`: an empty, hidden "Extra challenges" `<details>` next to "Starting map". It appears with the first extra.
- Audience wording: `CLAUDE.md` "Players are under 13" becomes "**Players are around 13.** Treat them as able to
  handle real choices and numbers, and keep it suitable for younger children too." The rest of that rule stays. Make the
  same change in `.claude/skills/plan-update/SKILL.md`, and add the new files to "Where things go".

**Save** `extras` and `salt`, both optional.

**Screen** Pointing at a tile with the bulldozer shows a striped outline, the price, and what will be lost. Holding and
dragging clears a line of roads only. A building that took 4 or more months to build asks first through `ask`. On a phone,
first tap marks and second tap clears.

**Tests** Change "players can clear their own buildings but not roads or the other city". Add: clearing uses no build; needed road refused;
needed by the other city refused; bridge; build then clear never gains money; undo; `chance` is repeatable; old save opens; balance script.

## 1.33.0: Data views

**Rules** None. Views only read the state.
- Views: **Normal**, **Parks and fun**, **Shops**, **Schools and services**, **Smoke**, **Jobs**. Later releases add their own.
- Each tile gets a level: none, low, good or great. Coverage comes from the same range helpers the rules use, so the map never disagrees with the score.
- Buildings under construction show as "coming soon" with a dashed edge.

**Code**
- New `src/views.js`, pure: `VIEWS` (id, name, legend, `levels(state, player)`) and `viewText(state, viewId, index)`.
- `src/game.js`: export `around` and `countNearby` if needed. No rule changes.
- `src/main.js`: a view layer over the tiles; add the view id to the key of the cached minimap; add `viewText` to the tile's screen reader label.
- New `views.css`.

**Save** None. The view is not kept.

**Screen** A "Data views" button in the top bar on a laptop and in the ☰ menu on a phone, and the V key steps through. A small legend card shows the
name, four swatches with patterns, and a close button. Buildings fade while a view is on; building still works.
The layer redraws only when tiles, month or view change.

**Tests** `tests/views.test.js`: levels match `reach` at distance 0, 2, 3 and 4; unfinished buildings don't count; every view has a legend and text; both players get their own coverage.

## 1.36.0: Happy homes and land value

**Rules**
- Every finished home has a mood from 0 to 100, worked out fresh from the state: start at 50.

| Within range | Mood |
| --- | --- |
| Park, grand park, bandstand (up to 2) | +10 each |
| Shop, cafe, bakery, market (up to 2) | +5 each |
| School, library, clinic, fire, police, post (up to 3) | +6 each |
| Healthy trees or flowers beside it | +4 |
| Factory, mine (up to 2) | -20 each |
| More people than jobs in the city, by 5 or more | -10 |

- Faces: happy at 65 and up, fine from 35 to 64, unhappy below 35.
- Land value is 1 to 5 coins for each dry tile: 2, +1 per park or water nearby, +1 for two services, -1 per factory or mine nearby. For now it informs only; zones (release 13) use it.
- Extra **Moving homes** (off by default; the first item in "Extra challenges"): a home unhappy for 6 months in a row loses 1 person, and another every
  6 months, down to 0. An empty home keeps its spot and shows a "For rent" sign. Above 35, one person returns every 3 months. A home happy for 12 months gets 1 more person than usual.
- In the last case the limit is +1 per home, and `HOME_SWING` still caps everything else.

**As built:** people return above 35 (not at 35); a cinema counts with the bandstand; markets and mines count within 2
tiles; the jobs line reads "people without a job last month, 5 or more"; scenarios have no extras.

**Code**
- New `src/mood.js`, pure: `moodOf`, `moodReasons` (sorted list for the tip), `faceOf`, `landValue`, `moveMonth(state)`.
- `src/game.js`: `homeSize` adds `tile.moved ?? 0` when the extra is on; `advanceMonth` calls `moveMonth`; `whenFinished` keeps `moved`, `sad` and `glad`.
  Mood must read base facts only (never `homeSize`), or the two would call each other; the jobs line uses last month's stored count.
- `src/views.js`: Happiness and Land value. `src/art.js`: three faces, "For rent" sign. `src/town-talk.js`: `mayorMood` and `quoteFor` use the top reason.
- `src/main.js`: face badge on homes, reasons in `aboutTile`, a news line at most once a season.

**Save** Optional `moved`, `sad`, `glad` on home tiles; optional `lastJobs` per city.

**Screen** Faces show when zoomed in, in the Happiness view, or on unhappy homes at any zoom. Tapping a home says "Fine, 48. The factory next door is smoky. A park would help."

**Tests** `tests/mood.test.js`: each table line and its cap; faces at 34, 35, 64, 65; leaving at month 6 and not 5; return; never below 0; off means the balance script is unchanged; undo; both cities.

## 1.34.0: Scenario towns

**Rules** Each scenario has its own land, starting town, money, time and three goals. One star per goal; score stars don't apply.

| Scenario | Start | Goals |
| --- | --- | --- |
| Smoky Hollow | 4 factories beside 6 houses, $150, 12 years | 40 people; no home beside a factory; 4 parks |
| Two Shores | Homes one side, jobs the other, one bridge, $250, 12 years | 3 bridges; 60 people; everyone has a job |
| Quiet Village | 8 homes, no jobs, $80, 10 years | 30 jobs; $1000 saved; a school and a clinic |
| Rail Town | A station far from town, $300, 15 years | Road to the station; 80 people; score 1000 |

These are first values: the coding agent plays each one by script and adjusts them until a plain good plan gets two stars and a careful one gets three.
(Built: the savings goal went from $500 to $1000 and the score goal from 500 to 1000, which were too easy.)

**Code**
- New `src/scenarios.js`, pure data plus `goalsOf(state)` returning `{ text, done, now, target }`. New layouts for them in `src/maps.js` (new ids only).
- `src/game.js`: `newGame` accepts `scenario` and places its starting tiles; the end-of-game check uses the scenario's years.
- `src/main.js` and `index.html`: picker, goals in the goals card, result text. `src/save.js`: best stars per scenario under a new storage key.

**Save** Optional `scenario` id. An unknown id opens as a normal game on the same map. Layout ids must exist, as today.

**Screen** "Scenarios" on the start screen opens a list of cards with a small map, story and stars earned. One column on a phone, two on a laptop. 1 player only.
Extras can't be chosen for a scenario; a scenario may switch some on. Later releases may add one each.

**Tests** `tests/scenarios.test.js`: each start is legal (road beside every building, nothing on water); goals start undone; a scripted plan wins each; save round trip; normal games unchanged.

## 1.38.0: Town money

**Rules** All start at the setting that gives today's numbers.
- **Tax**: low, normal, high. $1.50, $2 or $2.50 per person, rounded down per city. Mood +10, 0, -15.
- **Funding** for services: small, normal, full. Costs $0, $0, and $3 per service building each turn. Small halves service mood and gives services range 1; full gives range 3.
  Small pays back $2 per service building.
- **Loans**: one at a time. Borrow $100, pay back $30 at each of the next 4 payments; or $200, $60 each. Not in the last 5 years. What is still owed when the game ends is taken from money, never from score. A payment never takes money below 0: what is missing waits for the next one, with no penalty.
- Income shown before the change and after it, so there are no traps.
- If "Moving homes" is off, high tax would be free money. So in those games high tax also makes each home hold 1 person less (not below 1), and low tax has no bonus.

**As built**
- 1.37.0 went to "Level Up several", so this and the later releases moved up by one version.
- Funding covers fire, police, post office, water tower, school, library and clinic. Small gives them range 1 and full range 3 (the water tower already has range 3).
- The funding cost or saving is a yearly income line, paid in monthly twelfths like other income, so a "turn" here is a year.
- A loan payment comes out at the end of the borrower's own turn and is not an income line.

**Code** New `src/budget.js`: `TAX`, `FUNDING`, `LOANS`, `setBudget`, `takeLoan`, `payLoan`. `incomeBreakdown` adds tax, funding and loan lines; `tallyKey` adds `budget`. `src/mood.js` reads tax and funding. `showReport` lists them.

**Save** Optional `budget: [{ tax, funding, loan }]` per city.

**Screen** "Town money" opens from the money number and the ☰ menu: two three-way switches, the loan card, and a before and after line. A sheet on a phone, a side panel on a laptop. Changes can be undone.

**Tests** `tests/budget.test.js`: normal equals today; each level; a loan is repaid exactly; no loan near the end; no combination wins on every count; neither player gains from going first.

## 1.39.0: Clean air, safety and health

**Rules** Four levels from 0 to 3 per tile, all worked out from the state.
- **Smoke**: factory 3 beside it, 2 at two steps, 1 at three; mine one less. Each tree, park or greenhouse within 2 steps takes 1 away.
- **Safety**: starts at 2 in a town under 30 people, 1 above; +1 per police station in range and +1 for a park. Below 1 shows "mix-ups": lost bikes, chalk on walls. Never people being harmed.
- **Fire care**: 1, +2 with a fire station or water tower in range, -1 beside a factory.
- **Health**: 2, +1 with a clinic, -1 at smoke 2 or more.
- Mood: smoke 2 or 3 replaces the factory line of release 3 (so it never counts twice); safety 0, fire care 0 or health 0 is -8 each; 3 is +4 each. People and money don't change directly.

**Code** New `src/wellbeing.js`. `src/mood.js` uses it. Four views in `src/views.js`; Smoke replaces the simple one. `src/town-talk.js` lines.

**Save** None.

**Screen** Views grouped as "People" and "City" in the picker, because there are now over nine. A tile tip shows only the worst and best of the four.

**Tests** `tests/wellbeing.test.js`: levels by distance, clamping at 0 and 3, trees, no double counting, balance script unchanged.

**As built (1.39.0)** Safety starts at 0 in a town of 60 people or more, or "mix-ups" could never happen. Health 0 cannot
be reached until release 11 (cloudy water). Smoke 2 and 3 cost the same -20, and a mine too far off to smoke still costs
-20 for noise. Service funding changes how far police, fire, water towers and clinics reach, so it changes these levels too.

## 1.40.0: Busy roads

**Rules**
- Each home sends its people to the nearest free jobs by road, and visitors to the nearest shop. A road's load is the people crossing it in a day. Quiet under 12, busy from 12 to 23, jammed from 24.
- Own simple count, capped by city size and not by people drawn: `commutes` in `streets.js` stops at 150 walks.
- Extra **Rush hour**: a home whose way to work has 3 or more jammed tiles gets mood -10, and a work building behind them pays 25% less, rounded down.
- **Avenue**: a road upgrade tool, $15 per road tile, no build used, not on bridges. Doubles both limits.
- As built: one in four of a home's people goes to the shop (also a cafe or bakery) each day, and a workplace loses a quarter of the pay of the people who work there.

**Code** New `src/traffic.js`: `roadLoads(state)` cached by tiles, `trafficLevel`, `jamsOnWay`. Road tiles get an optional `lanes: 2`. `tallyKey` needs nothing more: loads come from tiles. `renderCars` puts more and slower cars on busy roads. Art for avenues. Traffic view.

**Save** Optional `lanes` on roads.

**Screen** Avenue sits in the Land tab until release 8. Jammed roads get a small "slow" marker in the view only.

**Tests** `tests/traffic.test.js`: load on a line, a fork and a loop; a second road lowers it; limits; avenue; both cities share roads; a 64x64 town with no empty tile is counted in well under 1.5 s. (The first target of 15 ms was not reached: such a town takes 100 to 350 ms, about as long as its income already does. The count is cached by `state.tiles`.)

## 1.41.0: Buses

**Rules** New **Travel** tab: Road, Avenue, Bus stop, Station, Dock (Station and Dock move from Fun; Road also stays in Town).
- **Bus stop**: $30, 1 month, 1 job at $2, no build used, beside a road, at least 3 steps from another stop.
- Two or more stops joined by road make a line by themselves. Homes and jobs within 2 steps of stops on the same line take half of their trips off the roads. Mood +4 near a stop.

**Code** New `src/transport.js`: `linesOf(state)`, `ridersOf`. `roadLoads` subtracts riders. `BUILDINGS.busstop`, art, one bus drawn per line (at most 6).

**Save** A new building id. An older cached copy of the game can't open such a save; a reload fixes that.

**Tests** `tests/transport.test.js`: one stop does nothing; joined and unjoined stops; load falls by half and never below 0; spacing; undo.

**As built** (1.46.0). Avenue moved from Land to Travel; Road has one card shown in both Town and Travel. A step is up, down,
left or right. A line is two or more finished stops beside the same joined roads, of either city. A trip rides when its home
and its workplace (or shop) are each within 2 steps of a stop on a line that its walk's roads belong to; half of them,
rounded down, leave the road, pay is unchanged. Mood +4 is within 2 steps of any finished stop. Stops unlock at city level 1
and can be laid with no builds left. The bus is one of the cars on the loop that passes the most stops of its line. For rail,
`src/transport.js` gives each line `{ kind, stops, roads, reach, share }`: add lines to `linesOf` (leave `roads` off if not
by road).

## 1.42.0: Rail and highway

**Rules**
- **Track**: $10 a tile, no build, dry land or $20 over water. May cross a road as a level crossing, straight only.
- **Small station**: $80, 3 months, one build, beside a road and a track. Two stations joined by track share riders like a bus line, with reach 3, and take all of their trips off the road. The Grand Station counts as one.
- **Highway**: $25 per tile, no build; carries 4 times a road. Buildings can't use it as their road, and homes beside it get mood -10. It joins normal roads at its ends only.

**Code** Add `rail` and `highway` as shared tile types in `src/transport.js`; make `isRoad(tile)` in `src/game.js` and use it wherever `type === 'road'` means "can walk or drive here", in `game.js`, `streets.js`, `main.js` and `traffic.js`. Crossings are a road with `rail: true`. Curves, junctions and trains in `src/art.js`.

**Save** New ids and the optional `rail` field.

**Screen** Drag to lay track and highway, with a running price.

**Tests** Joined track; crossings; a highway is not a building's road; bulldozing each; trip counts with bus and rail together.

This is the largest art job. If it grows, ship rail as 1.42.0 and highway as its own release after it.

**As built** (1.49.0, rail and highway together). Track over water is $20 a tile in all. The small station unlocks at
level 1, gives no job and may stand with no line. A road can't be laid over track: take the track up first. A level
crossing is on land, on a road that runs one way only, and no road or highway may be added on the track's side of it.
Highways need dry land, cross neither road nor track, and carry no power or water. Walkers keep off them; cars drive on
them. An end of a highway is a tile with at most one other highway tile beside it. One train runs on each line (at most 4),
from the first station to the farthest; cars do not wait for it at crossings.

## 1.43.0: Power

**Rules** Extra **Power and lights**.
- Power runs along roads, so a town on one road network needs no wires. **Power line** ($5 a tile, no build, dry land) joins separate networks.
- Makes: windmill 10, waterwheel 12, mega turbine 25, hydro plant 30, new **Solar field** 15 ($120, 4 months, one build, 1 job at $5).
- Uses: home 1, large home 2, shop, civic or fun building 1, farm 1, factory or mine 3. Roads and parks 0.
- Too little: the buildings furthest by road from a source go without. A building without power pays half, and a home gets mood -15. No one leaves because of power alone in the first year.
- The first 12 months of a game, everything is powered by the "town generator", and it always supplies 6 after that.

**Code** New `src/networks.js`: `networksOf(state, carries)`, `powerOf(state)` returning powered tiles, made and used per network. This spread is reused by water. `incomeBreakdown` halves the pay; `tallyKey` adds extras and the first-year flag.

**Save** `powerline` and `solarfield` ids. Lines are their own sparse map `lines`, so they can cross roads.

**Screen** Power view; a small plug icon on buildings without power; "Power 18 of 24" in the city card when the extra is on. Tools for an extra that is off are hidden.

**Tests** `tests/networks.test.js`: join, split by the bulldozer, furthest first, ties by index, first year, off is unchanged, both cities share.

**As built** (1.44.0; "release 10" below means this one)
- "Large home" is a duplex or apartments. Every other working building uses 1; makers use none.
- Levels the plan does not name make: Twin Turbines 35, Twin Hydro 40, Wind Park 45, River Power House 50.
- The Solar Field opens at city level 2, like the windmill. It and the Power line stand last in their tabs.
- A working building beside two networks ties them together. The town generator stands on the map's first road.
- Supply is strict: once one building does not fit, all further ones go without. First year means the first 12 months.
- The power line costs $5 to clear too. No building, pond or hill goes on a line; roads do. One tap per tile, no dragging.
- Half pay covers job pay and home taxes, as one "Buildings without power" line.

## 1.44.0: Water and sewage

**Rules** Extra **Water and pipes**. Pipes run under roads by themselves; there is no second layer to draw.
- **Pump** ($60, 2 months, one build, beside water) gives 20. A water tower gives 8 anywhere. Homes use 1 or 2, factories 2, others 1.
- Used water needs cleaning: **Water works** ($110, 4 months, one build, 3 jobs at $5) cleans 40. A town under 20 people needs none.
- No clean water: home mood -15 and farms pay half. Not enough cleaning: tiles beside the water turn cloudy, mood -8 within 3 steps, and health -1. It clears the month it is fixed.

**Code** `waterOf` and `sewageOf` in `src/networks.js`; `src/wellbeing.js` reads cloudy water; two views; art for both buildings and cloudy water.

**Save** `pump` and `waterworks` ids.

**Screen** As release 10, with a drop icon. If both extras are on, a building shows one badge with the more serious need, and its tip lists both.

**Tests** Supply, shortage order, no works under 20 people, cloudy tiles, clearing up, each extra alone and both together.

**As built** (1.47.0)
- Makers and water works use no water; every other working building uses 1 unless listed. A pump needs no power.
- No free first year. The Pump opens at level 1 (Work tab), the Water Works at level 2 (Civic tab). Water Works pays $5 a job and works beside any road.
- "20 people" means room for 20 in built homes, both cities together. Only water that is delivered needs cleaning. Cleaning is one total for the whole map.
- When short, all river and pond tiles are cloudy. "Within 3 steps" is the same square reach a Bandstand uses.
- The one badge shows the drop when both are missing.

## 1.45.0: Garbage and recycling

**Rules** Extra **Clean streets**. Each home makes 1 bag a month per 4 people, a shop or factory 1.
- **Recycling yard** ($70, 3 months, one build, 3 jobs at $5) collects 15 bags a month within 12 road steps. **Compost garden** ($50, 2 months, one build) collects 5 within 6 and looks like a small park.
- Bags left over wait at the building, up to 3. At 2 or more: mood -8 beside it. A yard is worth -5 mood within 1 step.
- A town under 15 people makes none.

**Code** New `src/garbage.js`: `collect(state)`, called by `advanceMonth`; stored `bags` on tiles, kept by `whenFinished`. View, bags art, a small truck.

**Save** Optional `bags` on tiles, and two ids.

**Tests** `tests/garbage.test.js`: rates, reach by road, limit of 3, catching up, both cities, undo.

**As built** (1.48.0)
- Bags per home are a quarter of its room for people, rounded up (not who lives there). Only shops and factories (leveled-up ones too) make 1; cafes, bakeries and farms make none.
- "15 people" means room for 15 in built homes, both cities together. Under that, no new bags; waiting ones are still picked up.
- Compost gardens pick up first, then yards, each nearest building by road first. The 3 bag limit applies after pickup.
- "Mood -8 beside it" is the home's own bags or a building side by side, once. "Within 1 step" of a yard includes corners.
- Both buildings are in the Land tab (Civic and Work are full). The yard opens at level 2. The compost garden is not a park: no mood or people bonus, and it needs no power or water.
- The truck is part of the yard's picture and does not drive.

## 1.46.0: Zones

**Rules** Extra **Growing zones**. Building by hand still works as before.
- Zones: **Homes**, **Shops**, **Work**. $5 a tile, no build, dry empty land beside a road or one tile behind such a tile. At most 12 empty zoned tiles per city.
- Each January, April, July and October, up to 1 building per city starts on the best zoned tile beside a road, and in total at most 3 a year. It is free, takes its usual time, and the city only starts one if there is demand: homes when jobs exceed people, shops at 8 people per shop, work when people exceed jobs.
- Best tile is the highest land value for homes and shops, the lowest for work; ties by index. Homes become a duplex at value 4 and an apartment at 5, if unlocked. A work zone builds a farm or mine only on its patch, otherwise a factory.
- Growth is a real help, so star goals in these games are 400, 750 and 1100. The coding agent checks this with the balance script.

**Code** New `src/zones.js`: `canZone`, `demandOf`, `growZones(state)` called by `advanceMonth`. Sparse map `zones` of `{ kind, owner }`. `act` handles the three zone tools; bulldozing an empty zone is free. `STAR_GOALS` read through a new `starGoals(state)`.

**Save** New sparse map `zones`.

**Screen** Three tools in the Land tab, drag to paint. Zones have a letter (H, S, W) and a pattern. News: "A new home is going up on Mill Road side of town."

**Tests** `tests/zones.test.js`: limits, demand, order, never over a building or patch, unlocks, 3 a year, the same after undo and reload, neither player gains from going first.

**As built (1.50.0)**
- The three tools have their own **Zones** tab, shown only with the extra: the Land tab would have passed nine tools.
- A city starts at most one building each growing month, trying homes, then shops, then work. A shop is called for when people are at least 8 times (shops + 1).
- Homes and shops can't be zoned on a patch. A work zone may; a patch zone waits for its farm or mine to be unlocked.
- Building, roads, power lines, ponds or hills on your own zone remove it; trees and filling keep it. The other city can't touch it. Zoning over your own zone changes its kind for $5.
- The news names the side of town (north, south, east or west), as roads have no names. The second city's letter sits in a square.
- Scenario towns keep their own goals.
- `state.grown` keeps this year's count and the latest news.
- The balance scripts do not zone, so their numbers are unchanged. No scripted zone game was run to tune 400, 750 and 1100.

## 1.35.0: Land tools

**Rules** In the Land tab. None use a build.
- **Plant trees**: $5 a tile, up to 10 a year per city. They grow in 6 months, and wither near factories like other plants.
- **Dig a pond**: $30, dry empty land. Counts as water for waterwheels, pumps and land value. Up to 3 a year.
- **Fill water**: $40 a tile, only a shallow edge tile (dry on 2 or more sides), never the last water between two shores that boats use, never beside a waterwheel, dock or pump.
- **Raise a hill** $30, **level a hill** $40 (today's mountain price). A hill blocks smoke from spreading past it. No multi-level heights: the drawing and every range rule assume flat land.

**Code** New `src/terrain.js`: `isWaterIn(state, index)`, `canDig`, `canFill`. Sparse map `terrain` of `{ water: true | false }`. Replace `isWater(index, map)` in `game.js`, `streets.js` and `main.js` where a state is at hand; layouts themselves never change. `tallyKey` adds `terrain`. The minimap and water art keys add it too.

**Save** New sparse map `terrain`; planted trees are normal `plants` with `ready`.

**Tests** `tests/land.test.js`: each refusal, bridges over a pond, a filled tile takes a building, trees give mood when grown, limits a year, released maps unchanged.

## 1.47.0: Neighbor towns and trade

**Rules** Three made-up towns at the map edge: **Fernbrook** (wants food), **Copperhill** (wants goods), **Lakemere** (wants visitors).
- A town is met when a road, track or dock reaches its edge spot, marked with a signpost.
- One deal per town at a time, for 3 years: farms give 1 crate each, factories and mines 1, cafes, cinema and grand park 1. A deal needs 2 to 5 crates and pays $6 a crate each turn.
- With the power or water extra on, spare units can be sold for $2 each, or bought for $4, up to 10.
- Deals that fall short pay for what was sent. No penalty.
- Income is at most $30 a turn from all trade, so the star goals still hold.

**Code** New `src/trade.js`: `TOWNS`, `isMet`, `offersOf(state)` (from `chance`), `tradePay`. `incomeBreakdown` adds a trade line; `tallyKey` adds `deals`. `src/town-talk.js` `neighbourLine`. Edge spots in `src/maps.js` as a new layout field; old maps get fixed spots on dry edge tiles.

**Save** Optional `deals` per city.

**Screen** "Neighbors" in the Town money panel: three cards with a picture, what they want and a Deal button. Both players may deal with the same town.

**Tests** `tests/trade.test.js`: reaching a town, pay, the $30 cap, running out, the same offers after undo and reload, spots are dry on all maps.

**As built**
- The signposts are on the west and east edges, 8 to 10 tiles off the main road (which already touches both edges). All maps use the same spots.
- A town is met by a road on or beside the signpost, or track there that leads to a station. A highway alone does not count. A finished River Dock anywhere also reaches Lakemere.
- A "turn" of pay is a year. A deal keeps the crates asked for when it was made and lasts 36 months; offers change every 3 years. A deal cannot be cancelled, except by Undo.
- Power and water: each city picks buy 10, buy 5, none, sell 5 or sell 10. Bought units join at the town generator (water: the same road). Each city may sell only its equal share of the spare, never bought units. The $30 cap is on the total after buying costs.

## 1.48.0: Surprises

**Rules** Extra **Surprises**, with **Gentle** (one every 4 years) and **Lively** (every 2). None in the first 3 years or the last year. A forecast in the news comes 2 months ahead and names what helps.

| Surprise | What happens | What helps |
| --- | --- | --- |
| Big storm | Up to 3 buildings near water close 2 months | Trees nearby |
| Kitchen fire | 1 building closes 3 months, everyone is out safely | Fire care 2 or more: closes 1 month |
| Heat wave | Homes without a park nearby, mood -10 for 3 months | Parks, water tower |
| Snowed in | Roads carry half for 2 months | Avenues, buses |
| Power cut (power extra only) | One network has half its power for 1 month | Lines between networks, spare power |
| Lucky find | $40 for a museum piece found while digging | Nothing: just nice |

- A closed building looks boarded up and pays nothing, people stay with friends, and it opens again by itself for free. **Repair** for $20 opens it at once. Nothing is ever destroyed.
- One in three surprises is a good one. At most 10% of a city's buildings are ever closed, and always at least one stays open.
- In a 2 player game both cities get the same kind in the same month.

**Code** New `src/surprises.js`: `forecast(state)`, `surpriseMonth(state)` called by `advanceMonth`, using `chance`. Tiles get `closedUntil`, kept by `whenFinished` and read by `isBuilt` or `working`, whichever gives "pays nothing but keeps its spot". It must not clash with today's `EVENTS`: skip years that have one.

**Save** Optional `closedUntil` on tiles; the level in `extras.surprises`.

**Screen** Forecast card in the news with a weather icon. Weather effects are short and stop with the "reduce motion" setting. No sirens, flames or shaking.

**Tests** `tests/surprises.test.js`: the calendar, forecast matches the event, each helper, the 10% limit, reopening, equal for both players, the same after undo and reload.

**As built** (1.52.0)
- Due years are every 4th (Gentle) or 2nd (Lively) from the 4th year; one that falls on a town event year moves a year later. The month is March to December.
- Every third surprise is the lucky find ($40 to each city). Which one is first depends on the game's salt, so a short Gentle game may have none.
- The 10% limit rounds down, so a city with fewer than 10 buildings never has one closed. Storm and fire count per city. Kitchen fires skip parks.
- "Trees nearby" and "near water" mean within 2 tiles. Fire care of 2 or more closes for 1 month.
- A power cut halves the network with the most buildings. Snow halves what every road carries, which matters for Traffic and Rush hour.
- A closed building cannot be leveled up or joined. Repair costs $20 and no build.
- The weather picture is on the news card; storm, snow and heat also tint the map for 5 seconds (none with reduce motion).

---

## What can be built at the same time

Release 1 goes first and alone. After it:

| Step | At the same time |
| --- | --- |
| A | 1 |
| B | 2 and 4 and 14 |
| C | 3 |
| D | 5 and 6 and 7 |
| E | 8 and 10 and 13 |
| F | 9 and 11 and 12 and 15 |
| G | 16 |

- Numbers in the table are the planned order. Merge one at a time; the later one takes the next free version, so versions may land in a different order.
- All of them touch `src/game.js`, `src/main.js`, `src/save.js` and `index.html`. In one step, new rules stay in the release's own file, so conflicts should be a few lines in `TOOL_TABS`, `BUILDINGS`, `advanceMonth`, `tallyKey` and `MAPS`.
- 14 must land before 11 (pumps need `isWaterIn`). 6 and 7 both add to the mood table: merge 6 first.
- 9 changes what counts as a road everywhere. Merge it first in step F.
- At most three at once: merging and playing each one takes longer than the coding saves beyond that.

## Balance to watch

- Extras add trouble (moving, power, water, garbage, rush hour, surprises) or help (zones). Show the extras on the result screen, so stars are compared fairly.
- After releases 5, 11 and 16, script a game with every extra on. A careful plan must still reach 1 star, and money must never get stuck below the price of a road with no income.
- Speed: a full town must still advance a month in under 50 ms on a laptop. New spreads are cached by `state.tiles`.

## Not included

- Accounts, sharing, online play, or anything sent over the network
- Crime with victims, injuries, or lasting destruction
- Multi-level land heights, hand-drawn pipes and hand-drawn bus lines
- Showing the 2 player button again
- Changing scores, goals or maps of games that use no extras

Joined buildings (1.45.0): anything that closes or powers a building, not a tile, must go through `blockOf`, so all its tiles act together.
