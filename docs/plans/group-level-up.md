# Level Up for groups of buildings

The request: "level up should allow groups of buildings", meaning both
A) level up several at once, each on its own tile, and
B) join a square of matching buildings into one large building.

| Release | What the player gets | Version |
| --- | --- | --- |
| A. Level Up several | Pick up to as many buildings as you have builds left, pay once, all start together | next free y |
| B. Join two or four | Two side by side, or a 2x2 square, of the same homes or markets become one building | built, 1.44.0 |

Ship A first. B reuses its picking. Start each from an up to date `origin/main`: land tools, scenarios
and car turns also change `src/main.js`. Line numbers are left out on purpose; search for the function names.

## Choices made here (change them before coding if they are wrong)

1. Every building in a group uses **one build** and its **normal price**. A group saves taps, not money or builds.
   This is the main one to confirm. Normally it means 3 buildings a turn, at most 5 with upgrades.
2. A group may mix kinds, and may include houses (house to apartment).
3. All or nothing: if one can't be done, none start and no money moves.
4. A join is 2x2 only, uses one build, and can't be split again.
5. Only houses, apartments and markets can join. No new unlock: both releases open with Level Up at city level 3.
6. Both are optional. Single taps work as they do today, and star goals do not count on either.

## Rules for both releases

- Rules are pure functions in `src/game.js`. `src/main.js` only draws and turns input into moves.
- `SAVE_VERSION` stays 1 and `tests/fixtures/save-1.31.2.json` must still open.
- The fixed numbers in `tests/balance.test.js` must not change.
- Nothing random. Messages are short and kind. Color is never the only clue. Touch targets are at least 44 px.
- Rules are tested for two players even while the two player button is hidden.
- No new tool card: this lives inside Level Up.

---

## Release A: Level Up several

### Rules

- What can be picked: your own finished windmill, water wheel, mine, farm, shop or park ($100 each), or a house
  ($90, becomes an apartment). Each keeps its usual building time.
- Most picks = builds left this turn. The total must be affordable.
- Night Crew's last build costs double as usual. Run the group **dearest first** so the double price
  lands on the cheapest one. Equal prices go in tile order.
- The windmill and other buildings keep working while they level up. A house stands empty, as it does now;
  the bar says "2 homes will be empty for 3 months" when houses are picked.
- Result must equal the same moves made one at a time in that order.

### `src/game.js`

- `groupStep(state, index)`: `'levelup'`, `'house'` or null. The house route goes through `upgradeHouse`. Leave
  `problemWith(state, 'levelup', house)` alone, since a test relies on its refusal.
- `groupLevelUp(state, indexes, monthPart = 0)`: remove repeats, sort, then call `act` or `upgradeHouse` for each on
  the state from the one before. Returns `{ ok: true, state, cost, builds }` or `{ ok: false, reason, at }`,
  where `at` is the tile that failed. Never changes the state it was given. An empty list is refused.
- `groupProblem(state, indexes, index)`: why `index` can't be added to the picks, or null. Uses `groupLevelUp`
  on the picks plus this one, with these reasons first:
  - no builds: "You have 3 builds left, so pick up to 3."
  - money: "That one would cost more than you have."
  - otherwise the reason the single move gives.

### Picking, in `src/main.js`

New screen state, never saved: `picks` (array of tile numbers) and `picking` (true or false).

1. Choose Level Up. A **Pick several** button (`aria-pressed`) shows beside the tool's help. Key **G** does the same
   (free today; `G` also chooses Level Up first if another tool is held).
2. While it is on:
   - Tap, click, Enter or Space on a building adds it, or takes it out again.
   - Mouse: dragging from a building that can level up adds each one the pointer crosses. Dragging from anything
     else moves the map as usual.
   - Touch: a quick drag always moves the map. Press and hold on a building, then drag, to add more. Reuse `hold`,
     `startLine`, `dragLine` and `stopScroll` from the bulldozer, with a line kind of `'clear'` or `'pick'`.
   - A dragged line skips what can't level up without a message, and stops at the limit with one message.
3. A bar above the build tray, inside the phone sheet's safe area: "3 picked, $300, 3 builds", **Level up** and
   **Cancel**. Level up is disabled at 0 picks.
4. Level up calls `groupLevelUp`, plays the build sound once, clears the picks and leaves pick mode.
   One Undo puts back the whole group (one saved state, as `line.saved` does).
5. Escape clears the picks first; a second Escape leaves pick mode.

Clear the picks on: another tool, end of turn, Undo, opening a save, game over. Months pass while picking, so check
again when Level up is pressed; drop picks that are no longer possible and say so. If the tap comes during another
player's turn, nothing is picked.

### What it looks and sounds like

- A picked tile has a thick outline **and** a numbered check badge. Works in Flat, 2.5D, night and all rotations.
- Tile label gains ", picked, 2 of 3". `aria-pressed` is not used on tiles.
- The live region says "Farm picked. 2 of 3, $200." and then "3 buildings are leveling up."
- No new pictures. News: one line for the group, not one for each.
- Add the button and G to help and the keys list. Styles go in the existing file for the build tray.

### Tests

Release A is built (version 1.37.0). Its tests are in `tests/game.test.js`:
- a group of three equals the same three moves in order: tiles, money and builds;
- refused with nothing changed when builds or money run short, for another player's building, and for an unfinished one;
- repeats count once; the state passed in is unchanged;
- with Night Crew the double price lands on the cheapest;
- a house and a farm together.

Then `npm run check`, and one browser look at laptop and phone size: mouse drag, press and hold, map drag still works,
keyboard only, one Undo.

---

## Release B: Join four

**Built in 1.44.0, together with joining two**, which was asked for later:

| Two of (side by side, either way) | Become | Price | Months | Two before | Joined |
| --- | --- | --- | --- | --- | --- |
| House | Terrace | $100 | 3 | 8 people | 12 people |
| Apartment | Twin Tower | $150 | 4 | 16 people | 20 people |
| Market | Market Hall | $150 | 3 | 14 jobs | 18 jobs |

Pairs keep the same storage (a share per tile plus `block`), and each tile draws its own half with its own people badge.
Where the build differs from the text below:

- "Arcade" was taken by the Shopping Arcade level of a market, so the pair of markets is a Market Hall.
- One `join(state, tiles)` covers both sizes, and `joins` and `tiles` sit on the entry in `BUILDINGS`.
- **Pick the square of 4** goes by the last picked building only.
- Hover and focus outlines stay on one tile. Extras such as Gardens and Rooftop are not drawn on joined buildings.
- A joined building has no turned versions: it looks the same from every side of the map.
- No bot comparison was run, so the balance risk below is still open.

### Rules

| Four of | Become | Price | Months | Four before | Joined |
| --- | --- | --- | --- | --- | --- |
| House | Courtyard | $200 | 6 | 16 people | 24 people |
| Apartment | Tower | $300 | 8 | 32 people | 40 people |
| Market | Mall | $300 | 6 | 28 jobs | 36 jobs |

- The four must be a 2x2 square, all the same type, all finished, all owned by the current player.
- One build. Doubled at night like any other last build.
- The old four keep their people and jobs until the big one is ready.
- A Mall pays the same $7 a job as a Market. Parks, factories and bonuses near each quarter count as before.
- A joined building can't be joined or leveled up again: "This is as big as it gets."
- Road rule: the big building needs a road beside **any one** of its four tiles, so a road can be freed.
- Bulldozer: clears all four in one go for the price of four ($40), after a confirm. Any quarter can be tapped.
  It uses whatever builds clearing one building uses.

### How it is stored

Each of the four tiles stays its own tile and counts for a quarter:

```js
{ type: 'courtyard', from: 'house', owner, start, ready, block: 1234 } // block = the top left tile's index
```

This keeps `tally`, `reach`, streets, data views and the coming per-tile systems (mood, garbage, power) working
without knowing about blocks. Numbers in `BUILDINGS` are therefore per quarter: Courtyard 6 people, Tower 10 people,
Mall 9 jobs.

### `src/game.js`

- `BUILDINGS.courtyard`, `.tower`, `.mall` with `joins: 'house' | 'apartment' | 'market'`, not `from`, so `NEXT_LEVEL`
  stays right. Put the price on the join itself: `JOINS = { house: { to: 'courtyard', cost: 200 }, ... }`.
- `kindOf` follows `from` and `joins` until neither is left: mall, market, shop. Courtyard is a house; Tower is an
  apartment. So Gardens, Rooftop and shop bonuses still apply. Compare `tally` before and after to be sure.
- `problemWith`: refuse a type with `joins` like one with `from` ("Pick something to build first.").
- `blockOf(state, index)`: the four tile numbers, or `[index]` for a normal building.
- `joinSpots(state, index)`: valid squares that contain this tile, top left first. Guard the map's edges by row and column.
- `joinProblem(state, topLeft)` and `joinFour(state, topLeft, monthPart)`, returning the same shapes as `act`.
- `whenFinished` must copy `block`. It copies only named fields today.
- `roadIsNeeded` and the clear branch of `act` use `blockOf`. A clear removes all four tiles in one move, and
  the price is the sum of the four `clearCost`s.
- `homeSize` and `output` stay per tile. Check every list that names types by hand: search for
  `'apartment'`, `'market'` and `NEXT_LEVEL` across `src/`.

### `src/save.js`

Version stays 1; `block` is optional. When opening, a tile with `block` must have three partners in the right places with
the same type, owner and `block`. If not, turn that tile into the base type (`joins`), finished and without `block`,
rather than refusing the save. A joined type with no `block` gets the same repair. Old saves have neither.
An older copy of the game can't open a save with a Courtyard in it; that is accepted, as with any new building.

### Picking

- In pick mode the limit becomes the larger of 4 and the builds left, so a square can be picked with 1 build.
  Group **Level up** is disabled past the builds left, with the reason written beside it.
- When the picks are exactly one valid square the bar adds **Join into a Courtyard, $200, 1 build**.
  For four houses both buttons may show; the text says what each does.
- When the last picked or focused building is in a valid square, show **Pick the square of 4**. This is the easy way for touch
  and keyboard. Pressing it again moves to the next possible square.
- Preview before paying: "24 people instead of 16, ready in 6 months."

### Labels and hover

- "Courtyard, part 2 of 4, 24 people in all, yours." Arrow keys still visit each tile.
- Hover, focus and pick outlines go around all four. One people badge, not four.

### Pictures

- Three buildings, each in Flat and 2.5D, our own designs: Courtyard (homes around a garden), Tower (stepped, tall),
  Mall (wide, glass roof, no real shop names). Extras are not needed.
- Drawn once at two tiles wide. Flat: from the top left tile. 2.5D: from the tile nearest the viewer
  (largest `showRow + showCol`), which changes when the map turns. The other three draw only ground
  and stay tappable.
- While building: the four old pictures with scaffolding, then the big one.
- `cull` and `inSight`: draw the big picture while any of its four tiles is in sight.
- `src/people.js`: `spriteBox` and `occluders` assume one tile. Give them the double size, so walkers and cars behind it are hidden.
- `renderMinimap` and the data views need no change; look at them once.

### Tests

In `tests/join-four.test.js`:
- valid square; refused for mixed types, unfinished, two owners, an L shape, and a square across the map's edge;
- the old four count until ready, then 24, 40 and 36; bonuses for houses and shops still apply;
- the road rule with one road left; the last road is still protected;
- clearing any quarter clears four for $40;
- save and open again; a damaged block is repaired; the 1.31.2 save opens;
- in a two player game each player gains the same from the same join, and can't use the other's homes.

Then `npm run check`, one bot comparison with joins on and off, and screenshots: all four rotations, Flat, night, phone.

---

## Risks

- **Balance (B).** A join adds 8 people or jobs for one build, about as much as one new apartment, but without needing land.
  At $2 tax a person, 8 people bring in $16 a tax round. If the bot comparison moves the final score by more than
  5%, or helps the first player more than the second, raise the price or cut a quarter by one before shipping.
- **Touch (A).** Hold-and-drag shares code with the bulldozer. Test that its line drag and its single Undo still work.
- **Big pictures (B).** Turning, hiding off screen and people behind buildings are where bugs are most likely. This is most of the work.
- **Later systems.** Anything that closes or powers a *building* (not a tile) must go through `blockOf`, so all four
  quarters act together. Add this line to `city-systems.md` when B ships.
