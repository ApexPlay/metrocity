# Three level ups

The request: "add each building ability to upgrade 3 times", then "the ones that can be upgraded today only".

So the six kinds that have a Level Up today (Shop, Farm, Mine, Windmill, Water Wheel, Park) can level up three times
instead of once. The level up they have now is the first of the three. That makes 12 new buildings.
Every other building stays as it is.

One release, at the next free version. Build it after Level Up several (release A in `group-level-up.md`) is merged, and before
Join four (release B).

## Choices made here

1. "Three times" means four levels in all: the first building and three more.
2. Each level up is 1 build. It goes one level at a time, and the old building keeps working until the new one is ready.
3. The first level up costs $100 as today, the second $160, the third $240.
4. The first opens at city level 3, as today. The second and third open at city level 4 (60 people).
5. A house has "Make it an apartment", not a Level Up, so it is not one of the six and doesn't change.

## The levels

`7 x $7` is 7 jobs that pay $7 a year each. Numbers are totals, not additions. Levels 1 and 2 are in the game today and must not change.

| Level 1 | Level 2 ($100) | Level 3 ($160) | Level 4 ($240) |
| --- | --- | --- | --- |
| Shop, 3 x $7 | Market, 7 x $7, 4 months | **Shopping Arcade**, 11 x $8, 6 months | **Grand Bazaar**, 15 x $9, 8 months |
| Farm, 4 x $6, 1 wheat | Greenhouse Farm, 7 x $7, 2 wheat, 4 months | **Orchard Farm**, 10 x $8, 3 wheat, 6 months | **Harvest Estate**, 14 x $9, 3 wheat, 8 months |
| Mine, 4 x $5, 1 ore | Deep Mine, 7 x $6, 2 ore, 5 months | **Twin-Shaft Mine**, 10 x $7, 3 ore, 7 months | **Grand Mine**, 14 x $8, 4 ore, 9 months |
| Windmill, 1 x $6, homes +1 | Mega Turbine, 2 x $8, homes +2, 4 months | **Twin Turbines**, 4 x $8, homes +3, 6 months | **Wind Park**, 7 x $9, homes +3, 8 months |
| Water Wheel, 2 x $6, homes +2 | Hydro Plant, 4 x $7, homes +3, 5 months | **Twin Hydro**, 7 x $8, homes +4, 7 months | **River Power House**, 10 x $9, homes +4, 9 months |
| Park, homes +2 | Grand Park, homes +3, 3 months | **Fountain Park**, homes +4, 5 months | **Botanic Garden**, homes +5, 7 months |

- "Wheat" and "ore" are `output`: how many farms or mines it counts as. "Homes +3" is `boost`.
- Reach doesn't grow. A home still counts only its best 2 parks, best 2 windmills and best 2 water wheels.
- A windmill or water wheel still grinds as one mill at any level.
- Parks of any level still wither next to a factory. There are no mood rules in the game today, so mood is under "City systems" below.
- Skill tree: Quick Crews and Night Crew work as they do for level ups now. Thrifty Builders still gives nothing off.

## Pictures

Each level needs its own outline, so it can be told apart in gray and zoomed out. Levels 3 and 4 reuse the level 2 drawing and add parts.

| Kind | Level 3 | Level 4 |
| --- | --- | --- |
| Shop | long arched glass roof, two doors | second floor, big dome with a flag |
| Farm | greenhouse and two rows of round trees | large barn, round silo, trees |
| Mine | two winding towers side by side | one tall tower, ore cart on a high track |
| Windmill | two turbines, one shorter | three turbines around a small hut |
| Water Wheel | two wheels on one long hall | tall hall with three arches and a spillway |
| Park | round fountain in the middle | domed glass house among the trees |

All need Flat and 2.5D. Turbines and wheels turn as they do now, and stand still with reduced motion.
Every leveled building also gets a small plaque with 2, 3 or 4 notches, and its label says "level 3 of 4".

## `src/game.js`

- Add 12 types to `BUILDINGS`. Ids: `arcade`, `bazaar`, `orchard`, `estate`, `twinmine`, `grandmine`, `twinturbine`, `windpark`,
  `twinhydro`, `powerhouse`, `fountainpark`, `botanic`. `from` is the level just before: `arcade` from `market`, `bazaar` from `arcade`.
- `NEXT_LEVEL` is made from `from`, so it becomes a chain by itself.
- `kindOf` goes back only one step today. Make it go all the way: `bazaar` is a `shop`. Work the map out once, since it is called a lot.
  Most rules (`isPark`, `output`, `grinding`, boosts, events, demand) then work unchanged.
- New `levelOf(type)`, 1 to 4, and `levelUpCost(type)`, the `cost` of the next type.
- `LEVEL_UP_COST` is one flat price today. `costOf('levelup')` has no tile, so every caller that has one must use the tile's price:
  `priceOf`, the money check in `problemWith`, and `act`. With no tile, the lowest price ($100) is right for "can you afford this tool".
- `problemWith`, for `levelup`:
  - top level is now "`NEXT_LEVEL[tile.type]` is missing", not "`from` is set";
  - new refusal: "This level up opens at city level 4."
- `act` already picks `NEXT_LEVEL[from]`. Check that an unfinished level up is still refused.

## Other files

| File | Change |
| --- | --- |
| `src/main.js` 679 | The hint lists every key of `NEXT_LEVEL`; list the six kinds only, and say "from $100" |
| `src/main.js` 918-920 | Show the price of this tile's next level, and "Top level" at level 4 |
| `src/main.js` 1944-1949 | Levels page: six rows of four steps with prices; stacked on a phone |
| `src/help.js` 113 | Keep counting each leveled building once |
| `src/art.js` | 12 pictures in both views, `LOOKS`, `TALL`, and the park cases at 2681-2682 |
| `src/sound.js` 44 | Use `kindOf` for parks |
| `src/streets.js` 7, 52 | Add the new parks, turbines and water buildings to `SIGHTS`, and water ones to `riverOnRight`; `kindOf` is simplest |

Before paying, the player sees what changes: "Market to Shopping Arcade: 11 jobs that pay $8, now 7 that pay $7. $160, 6 months."

## Saves

`SAVE_VERSION` stays 1 and there is no new field. Old saves open the same, and their Markets and Grand Parks can go on to level 3.
An older copy of the game can't open a save with one of the 12 new buildings, as with every new building so far.

## With the group plan

**Level Up several (release A).** Buildings in one group can now have different prices, so the total must add up each tile's own price.
Dearest first still holds. Each building climbs one level per go. Those that can't go up yet are skipped with the reason.
Houses in a group still become apartments.

**Join four (release B).** Only shops matter here, as House and Apartment have no levels.
- Four of the same type join, so all four have the same level. Level 2 is the lowest for a Mall, as planned.
- A Mall gives each tile 2 jobs more than its shop level: 9 x $7, 13 x $8, 17 x $9. Someone who leveled first loses nothing.
- A Mall levels up as one building, for 1 build and $300 (level 3) or $400 (level 4). Four single shops would cost 4 builds.
  This is strong, so test it with the bot before release B ships.
- Courtyards and Towers don't level up.

## City systems

For the releases in `city-systems.md`. All of them should use `kindOf`, so levels never lose a rule.

| Release | What levels do |
| --- | --- |
| 3. Happy homes | Parks and shops give +2 mood for each level above 1. Mines stay at -20 |
| 5. Town money | Nothing: none of the six is a service |
| 6. Clean air | Parks clean a little more per level. Leveled mines smoke no more than a mine |
| 7, 8. Traffic, buses | Trips follow jobs, so bigger buildings bring more |
| 10. Power | Turbines and hydro plants make more per level: 1, 2, 3, 4 times |
| 11, 12. Water, garbage | Use follows jobs |
| 13. Zones | Zones build level 1 only; leveling up stays the player's choice |

## Balance

- `tests/balance.test.js` must pass with no number changed. Those scripts use nothing new.
- Compare a simple bot with and without levels 3 and 4: solo 20 years and two players 12 years, 10 seeds each.
  - The final score should rise by no more than 10%, so stars at 300, 600 and 900 keep their meaning.
  - The gap between first and second player must not grow.
- Watch three things: wheat times mills (why level 4 farms stay at 3 wheat), two Botanic Gardens giving a home +10, and
  Grand Mines feeding many factories.
- If it is too strong, first raise the level 4 price, then take 1 off the boost or 2 off the jobs.
- Wheat and ore are shared by both cities, so leveling a farm or mine also helps the other player, as today.

## Tests

- Each of the six kinds goes up three times, one level at a time, then is refused as top level. Other kinds are still refused.
- Each step charges its own price, takes 1 build, and never gives fewer jobs, people, wheat or ore.
- Levels 3 and 4 are refused before city level 4. The old level works until the new one is ready.
- `kindOf` and `levelOf` for all 24 types. A Botanic Garden withers; a Wind Park grinds; a Grand Mine digs 4.
- A save from today opens with the same score, and its Market can become a Shopping Arcade.
- Change on purpose: `tests/game.test.js` 711-729 ("can level up once", "top level"). Add the new types to `tests/facing.test.js`.
- `npm run check`, the bot, then a look at all 12 in Flat, 2.5D, at night and in gray, on a laptop and a phone.

## Risks

- **Art** is most of the work: 12 buildings in two views.
- **Balance**: these numbers are first guesses. No bot has played them.
- **Flat price**: any place still using `LEVEL_UP_COST` would show or charge the wrong price. Search `src/` for it at the end.
- **Clashes**: Level Up several changes the same code in `game.js` and `main.js`. Start from main after it is merged.
