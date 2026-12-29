# Metrocity

A small, family-friendly city building game for the browser. Grow a town on your own, or
share one map with a friend and see whose city gets bigger.

## Play

Run `npm start` (Node 22 or newer, nothing to install) and open http://localhost:8000.

- The game starts in January 1900. A month takes 5 seconds, so a new year starts every 60 seconds.
- The clock stops while a pop-up is open or the page is out of sight.
- Each year you can build up to 3 things, always next to a road. Roads cost money but don't count, so you can lay them
  even when no builds are left.
- Things you don't have enough money for yet are gray, and light up when you can pay for them.
- Buildings take time: a park 2 months, a home, windmill, or farm 3, a shop or water wheel 4, a school, mine, or bank 5, and a factory or an apartment 6. A bar under
  each one shows how far along it is, and it does nothing until it is ready. Roads and bridges are ready right
  away. Anything unfinished when the game ends is finished for the final score.
- Homes bring people: a house has room for 4 and costs $50, an apartment has room for 8 and costs $140.
- Shops, windmills, water wheels, factories, schools, farms, mines, and banks give them jobs. People and jobs both earn money, paid a little every month.
- Parks (+2), schools (+1), and windmills (+1) add people to homes within 2 tiles, and factories (-2) take some away, no matter who owns them.
- A water wheel costs $80 and goes on land right beside the river, next to a road. It makes hydro power, has 2 jobs that pay
  $6 a year each, and adds 2 people to every home that touches one of its sides, no matter who owns it.
- Windmills and water wheels grind wheat: each one earns $5 a year extra for every farm on the map.
  With 2 players the cities share the wheat, whoever built the farm.
- Two new civic buildings join the school: the Library (level 2) and the Clinic (level 3). Each gives nearby homes 1 more person and some jobs.
- Four more buildings: a **Duplex** (level 2, $90, 4 months) has room for 6. A **Cafe** (level 1, $80, 3 months) has 2 jobs at $6 a year and adds
  1 person to each home it touches. A **Bandstand** (level 2, $60, 2 months) adds 1 person to homes up to 3 tiles away. A **Lumber Mill**
  (level 2, $80, 4 months) has 4 jobs at $6 a year and needs at least 4 trees within 2 tiles when it is placed.
- Town services, under Civic: a **Fire Station** (level 2), **Post Office** (level 2), **Police Station** (level 3) and **Water Tower** (level 3). Each
  kind near a home adds 1 person, up to 2 together, and a second one of the same kind adds nothing. The first three reach 2 tiles, the tower 3.
- Also new: a **Bakery** (Town, level 2) shares the cafe's help to the homes it touches. A **Movie Theater** (Fun, level 3) shares the bandstand's.
  A **River Dock** (Travel, level 3) goes beside the river and gives jobs. A **Train Station** (Travel, level 4) gives the most jobs, one for each city.
- The Town Hall (Civic, level 3, $280) takes 8 months, has 4 jobs at $6 a year and gives nearby homes 1 more person. One for each city.
- The Mayor's face sits beside the advice. After each turn a small **Mayor's Report** shows money earned, the change in people, the next goal and a few words from a townsperson. The clock waits while you read it, any tap puts it away, and **Report** under Menu turns it off.
- A Mayor in a top hat walks each town, visits newly finished buildings and waves on a new level and at the end of a year.
- Now and then a small bubble floats over somebody. Point at a person (or tap one on a road) to see who they are. Rest the mouse on a building, or tap it, to read about it in a card next to it. It also says what residents think of it, and tapping a demand bar gives the real numbers behind it.
- A 1 player town can be named on the start screen (optional, up to 24 characters). Tap the name in the top bar to change it.
- Each building button shows how many you have built. **Map**, **Data views** (phones; laptops have it in the top bar), `2.5D`, `Day`, `SFX`, **Report**, **Finish game** and **New game** are under **Menu**.
- **Neighbor towns** are Fernbrook (wants food), Copperhill (wants goods) and Lakemere (wants visitors). Build a road to a town's signpost at the edge of the map (a River Dock also reaches Lakemere), then make a 3 year deal under Neighbors in Town money: $6 a year for each crate your farms, factories and mines, or cafes, movie theaters and grand parks send. With power or water on, you can also sell spare units for $2 or buy them for $4. Trade brings at most $30 a year.
- **Town money** (tap the money number, or in the menu) sets the tax (low, normal or high), the service funding (small, normal or full) and one loan of $100 or $200, paid back over 4 years. Lower tax and fuller funding cheer homes up; high tax does the opposite. It shows the income before and after each change, and you can change it back. Everything starts at normal.
- Cities have levels. A city grows from level 1 to 4 as more people live in it (12, 30, and 60 people), and each level unlocks
  buildings: schools, windmills, mines, water wheels, duplexes, bandstands, lumber mills, bakeries, fire stations and post offices at level 2; factories, apartments, Level Up, police stations,
  water towers, movie theaters and river docks at level 3; banks and train stations at level 4.
  Locked buttons stay readable and say what they need.
- Tap the level on your city card to see what each level opens and how to level up a building.
- With Level Up chosen, **Pick several** levels up a group at once: tap the buildings, drag a line over them, or press
  and hold and then drag, up to as many as you have builds left. Each pays its own price and one Undo takes all back.
- **Pick several** also joins two matching finished buildings side by side, or four in a square (**Pick the square of 4**
  finds it), for one build. Two or four houses make a Terrace ($100, 12 people) or Courtyard ($200, 24), apartments a
  Twin Tower ($150, 20) or Tower ($300, 40), markets a Market Hall ($150, 18 jobs) or Mall ($300, 36).
- Level up your finished windmills, water wheels, mines, farms, shops, and parks. Each of these has four levels: level 2 costs $100, level 3 $160
  and level 4 $240, and each step is one build. Levels 3 and 4 open at city level 4. The plate in a building's corner has one
  notch for each level. The old building keeps working until the new one is ready. Factories level up once, to a Clean Factory, for $100. Level 2:

  | From | To | Months | Jobs | Also |
  | --- | --- | --- | --- | --- |
  | Windmill | Mega Turbine | 4 | 2 at $8 a year | +2 people for homes within 2 tiles, instead of +1 |
  | Water Wheel | Hydro Plant | 5 | 4 at $7 a year | +3 people for homes it touches, instead of +2 |
  | Mine | Deep Mine | 5 | 7 at $6 a year | Counts as 2 mines, so it can supply 2 factories |
  | Farm | Greenhouse Farm | 4 | 7 at $7 a year | Counts as 2 farms for grinding wheat |
  | Shop | Market | 4 | 7 at $7 a year | Still counts as a shop for events and Busy Shops |
  | Factory | Clean Factory | 4 | 6 at $5 a year | One step less smoke; every other factory rule stays. Not the Clean Factories city upgrade |
  | Park | Grand Park | 3 | none | +3 people for homes within 2 tiles, instead of +2 |

  Levels 3 and 4: Shopping Arcade and Grand Bazaar (shop), Orchard Farm and Farm Estate (farm), Twin Shaft Mine and Grand Mine
  (mine), Twin Turbine and Wind Park (windmill), Twin Wheel Hydro and River Powerhouse (water wheel), Fountain Park and Botanic
  Garden (park). Level Up shows the jobs, pay and people of each step before you buy it.

- A bank costs $250 and has 4 jobs that pay $5 a year each. It changes nothing for homes nearby.
- The Upgrades tab is a skill tree. Each city buys its own upgrades and keeps them for the whole game, and they don't use up a build.
  Better Paving costs $75 and makes that city's roads and bridges cost $5 instead of $10.
  The others help only the city that buys them. A city picks one of each pair, and the other closes for that game:

  | Pick one | City level | Cost | Effect |
  | --- | --- | --- | --- |
  | Quick Crews or Thrifty Builders | 1 | $60 | Buildings finish 2 months sooner (1 month at least), or new buildings cost $5 less |
  | Garden Homes or Busy Shops | 2 | $75 | Houses +1 person, or shops and markets +2 jobs |
  | Volunteer Brigade or Public Works | 2 | $90 | Town services reach 1 tile farther and add 2 people (not 1), or cost $40 less |
  | Clean Factories or Big Shifts | 3 | $100 | Factories take 1 person (not 2) from homes nearby, or +3 jobs |
  | Festival Town or Tourist Trail | 3 | $120 | Bandstands and movie theaters add 3 people (not 1), or river docks and train stations get +4 jobs |
  | Grain Exchange or Ore Refinery | 3 | $120 | Grinding wheat pays $8 (not $5) a farm, or the mine bonus is $90 (not $60) a factory |
  | Rooftop Homes or Night Crew | 4 | $150 | Apartments +2 people, or a 4th build each turn at double price |
  | Builders' Guild (no last year only) | 4 | $1000, $2000, $4000 | Each step is 1 more build every turn |
- Build a road across the river to place a bridge. Buildings cannot sit on water.
- Town News highlights fun milestones as your city grows.
- Pick a named map or a random one on the start screen. A random map has a straight river, one road, and new land every game.
  - **Twin Valley:** two mountain ridges with passes, and pine woods along them.
  - **Quiet Creek:** a narrow winding creek through a deep forest. It has no boats.
  - **Busy Crossing:** a second road meets the main one near the bridge, with open room around it.
- Every map has 18 patches of crops, 10 of coal and 10 of iron, scattered at least 3 tiles from the starting roads.
  Only a farm fits on crops, and only a mine on coal or iron. Both need a road next to them, and roads go around patches.
- A coal mine and an iron mine together earn a factory $60 a year extra. Two factories need two of each mine.
  With 2 players the cities share: every pair of mines supplies one factory in each city, whoever built them.
- A random map also has 42 mountains; named maps have their own number and places. Nothing can be built on them, not even a road, until someone picks the Bulldozer and
  demolishes them for $40. That works without a road, doesn't use up a build, and can't be undone. About 1 in 4 has
  copper ($10), silver ($20), or gold ($30) inside. Every patch can be reached without demolishing.
- The **Bulldozer** is in the **Land** tab. It never uses up a build and gives no money back. It clears your own
  building for $10, a road for $5 or a bridge for $10. It won't clear a road that some building needs (the other
  city's too), or the last road on the map. Hold and drag to clear a line of roads. A building that took 4 months or more asks
  first. On a phone, the first tap marks and the second tap clears.
- The **Land** tab also shapes the ground, without using a build. **Plant Trees** costs $5 a tile (10 a year for each city); they grow in 6 months, help a Lumber Mill once grown, and wither near factories. **Dig a Pond** costs $30 (3 a year) and counts as water. **Fill Water** costs $40 and only fills a shallow edge (land on 2 or more sides), never the river boats use, and never beside a Water Wheel or River Dock. **Raise a Hill** costs $30; a hill stops factory smoke from spreading past it, and the Bulldozer levels it for $40. **Avenue** widens a road on land for $15 (never a bridge), so it holds twice the people.
- A demand meter shows whether your town wants more homes, shops, or factories. It counts what is still being built.
- The view starts close up on your town. With a building picked, the spots it fits are bright. Point at one (on a phone, press and hold it) to see what it costs and gives. The demand meter also says in words what your town wants.
- Build cards show a picture, a short name, and a price or a lock and a level. Point at a card, a number or a demand bar (on a phone, press and hold it) to read its name and what it does.
- Points are 10 for each person and 5 for each person with a job.
- Homes have a mood. Parks, town services, shops and trees close by cheer a family up; factories, mines and too few jobs
  do the opposite. A face shows on unhappy homes (and on every home when zoomed in), and tapping a home says why. The
  extra challenge **Moving homes** (off by default, under **Extra challenges** on the start screen): after 6 unhappy
  months in a row a person moves away, down to an empty home with a "For rent" sign, and people come back when things
  get better. A home that stays happy for a year gains 1 person.
- **Clean air, safety, fire care and health.** Factories and mines make smoke (a Clean Factory one step less); trees, parks and greenhouse farms (leveled up or not) close by clear
  it. A police station and a park make streets safer (a town of 30 people or more needs police), a fire station or water
  tower gives fire care, and a clinic helps health. They change how happy a home feels, not people or money directly. Tap a
  to read its best and weakest of the four. Nobody is ever hurt: low safety means lost bikes and chalk.
- Trees and flowers grow around the map. They are just for show, and you can build right over them. A factory makes
  the ones touching it (corners too) wither from the day it is placed: over a year they turn black and fade away.
  Clear the factory in time and they recover.
- Parks next to a factory wither the same way. They stay on the map, but after a year they no longer add people to homes.
  They grow back when there is no factory next to them anymore.
- Cars drive on the roads, and now and then a semi-truck. They turn at corners, turn around at dead ends, take turns at crossroads and go slower on short roads. Busy roads get more and slower cars. The cars themselves are just for show.
- **Trains:** lay **Track** (Travel, $10 a tile, $20 over water, no build used); it can cross a straight road. A **Small
  station** ($80, 3 months, one build) goes beside a road and a track. Two stations joined by track (the Train Station counts)
  run a train, and homes and workplaces within 3 steps of them take all of their trips off the roads.
- **Highways** (Travel, $25 a tile, no build used) carry 4 times what a road does. Buildings still need a road, a highway
  joins roads at its ends only, and homes beside it are less happy. Drag to lay track or highway.
- **Buses:** a **Bus stop** (Travel, $30, 1 month, 1 job at $2, no build used) goes beside a road, at least 3 steps from another
  stop. Two or more stops beside the same joined roads make a line with a yellow bus. Homes and workplaces within 2 steps of its
  stops take half of their trips off the road. Homes near a stop are a little happier.
- **Traffic:** each day the people of a home go to the nearest free jobs by road, and some of them to the nearest shop. A road is quiet
  under 12 people, busy from 12 and jammed from 24; an avenue holds twice as many. A second road or an avenue helps. With the extra
  challenge **Rush hour** (off by default, under **Extra challenges** on the start screen), a home whose way to work has 3 or more
  jammed tiles is less happy, and a workplace behind them earns a quarter less.
- People walk from home to work and back. After work, some stop to admire a park, windmill, or water wheel near their
  way home. They wait for cars before they cross. This is just for show too.
- Pick the length on the start screen: **20 years** or **Keep going**, which has no last year. The choice is remembered on this device.
- **1 player:** 20 years, with stars at 300, 600 and 900 points. With Keep going the points and stars go on, and Town News cheers 100, 200, 400 and 800 people.
- **Scenarios** (1 player, on the start screen) are four ready-made towns with their own land, money, length and three goals.
  Each goal met is a star, so score stars don't apply. The cards keep your best stars on this device, the goals card shows
  how far you are, and **Keep playing** works as usual.

  | Scenario | Money and years | Goals |
  | --- | --- | --- |
  | Smoky Hollow | $150, 12 | 40 people; no home beside a factory; 4 parks |
  | Two Shores | $250, 12 | 3 bridges; 60 people; everyone has a job |
  | Quiet Village | $80, 10 | 30 jobs; $1000 saved; a school and a clinic |
  | Rail Town | $300, 15 | A road to the station; 80 people; 1000 points |

- **2 players:** share the screen for 12 years. Blue City builds from January to June and
  Red City from July to December. The most points wins. With Keep going the game is as long as you like: the cards
  say who leads, and **Finish game** names the winner after Red's next turn ends. (The 2 player button is hidden for now.)
- When a timed game ends, **Keep playing** carries on with the same city. The stars or the winner stay.
- The city is saved on this device at the end of every turn and when you leave the page. **Continue** on the start screen opens it again, and a new game asks before replacing it.

Keys: arrows move around the map, Enter builds, `V` steps through the data views, `Z` (or `Ctrl+Z`) undoes, and `1` to `9` pick the tool with that number in the open tab, `U` picks Level Up (`G` then picks several,
Enter or Space takes one, `Esc` clears and then leaves), and `Backspace` picks the Bulldozer. Use the **Town / Work / Civic / Fun / Travel / Land** tabs to switch tool groups and **Upgrades** for the skill tree, **End year / End turn** to finish early, and the toggles under **Menu** for `Flat` / `2.5D` or `SFX` / `Muted`. Tap any existing building to inspect it.

**Water and pipes** (off by default, under **Extra challenges**): pipes run under the roads. A **Pump** (Work, $60, beside water) gives 20, a Water Tower 8. A duplex, apartments or a factory use 2, other buildings 1. Homes without water lose 15 mood and farms pay half. From room for 20 people, used water needs a **Water Works** (Civic, $110, cleans 40), or the water turns cloudy: homes within 3 tiles of water lose 8 mood and 1 health until it is fixed.

**Growing zones** (off by default, under **Extra challenges**): a **Zones** tab marks dry, empty land beside a road, or one tile behind, for Homes, Shops or Work ($5 a tile, no build, 12 waiting per city). Each January, April, July and October a city may start one free building on a zone beside a road when there is call for it, at most 3 a year. Star goals become 400, 750 and 1100.

**Surprises** (off by default, under **Extra challenges**), Gentle or Lively: a storm, kitchen fire, heat wave, snow, power cut or lucky find now and then, with a forecast first. Nobody is hurt and nothing is destroyed.

**Clean streets** (off by default, under **Extra challenges**): from room for 15 people, each home makes 1 bag of garbage a month per 4 people, a shop or factory 1. A **Recycling Yard** (Land, $70, 3 jobs) picks up 15 bags a month within 12 road steps, a **Compost Garden** (Land, $50) 5 within 6. Up to 3 bags wait at a building; 2 or more cost 8 mood there and next door, and a home right next to a yard loses 5. A **Garbage** data view shows the bags.

**Power and lights** (off by default, under **Extra challenges**): power runs along the roads. A windmill powers 10 homes' worth, a water wheel 12, the new **Solar Field** (Work, $120) 15, and leveled-up ones more. A home or other building uses 1, a duplex or apartments 2, a factory or mine 3; roads and parks use none. A town generator powers everything in the first year and gives 6 after that. When there is not enough, the buildings furthest by road from a source go without: they pay half, a home is less happy, and a crossed-out plug marks them. A **Power line** (Land, $5, no build) joins roads that do not touch. A **Power** data view shows who has it.

**Data views** colors and patterns the map to show one thing at a time: **Parks and fun**, **Cafes and bakeries**, **Schools and services**, **Happiness**, **Safety** and **Health** (the **People** group), and **Smoke**, **Fire care**, **Traffic** (quiet, busy or jammed roads), **Land value** (1 to 5 coins a tile; it only informs for now) and **Jobs**, your own city's workplaces (the **City** group). Pick one from the list, also on the legend card. A small legend explains the four levels, a dashed edge marks something still being built, and you can keep building while a view is on.

## Work on it

Read [CLAUDE.md](CLAUDE.md) first. Run `npm run check` before every commit. `npm run playtest` plays a short 1 player and 2 player game in headless Edge and reports errors.
