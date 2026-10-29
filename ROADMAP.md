# Roadmap

Source: [Empire_Reimagined_Game_Design_Plan.md](Empire_Reimagined_Game_Design_Plan.md).
Architecture rules: [ARCHITECTURE.md](ARCHITECTURE.md).

Working mode: small iterations, one visible feature each; each ends with tests, an update of this
file and a git commit. Up to iteration 12 every plan was approved first; since then the user asked
for autonomous work through Phase 1 and beyond, so design choices are recorded here instead.

## Phase 1a – Hex-field prototype

| # | Iteration | Acceptance | Status |
|---|---|---|---|
| 1 | Project scaffold (workspaces: engine / data / client-web) | `npm run dev` shows empty map area + sidebar; `npm test` green; engine compiles without DOM | Done |
| 2 | Hex math + fixed test map | Axial coords, distance, neighbors (tested); 15×10 map with 7 terrain types + river as JSON | Done |
| 3 | Render map | Hex map in Pixi with river, zoom/pan, hover shows tile info | Done |
| 4 | Unit types + space cost | 6 unit types as JSON; capacity check (12 points), no mixed-owner hexes, tested | Done |
| 5 | Unit layout within a hex | Test scenario JSON; several units per hex, area ∝ space cost, stable layout tested for every legal combination, NATO-like symbols, HP bars | Done |
| 6 | Selection | Click unit or tile, unit info panel, enlarged hex detail view (SVG) for crowded hexes, Esc clears; hit-test shares layout with drawing | Done |
| 7 | Movement | applyAction contract; strict MP pathfinding with terrain + river costs, pass through friendly hexes, enemy hexes block; reachable hexes + path preview with reasons; right-click moves | Done |
| 8 | Turns + hotseat | endTurn action; players alternate, turn counter, MP refresh for the player whose turn starts; only own units can move; turn bar with End Turn (Enter), ready markers | Done |
| 9 | Combat | Melee attack with seeded RNG (Mulberry32), doc ch. 6 formulas with strength on attack + defense, counterattack, preview with full breakdown shared with resolution, target pick or open auto-target, combat events | Done |
| 9b | Combat rule revision (design doc v0.4) | Attack possible with at least 1 MP left; defenders strike back after every attack they survive | Done |

## Phase 1b – Remaining MVP

| # | Iteration | Acceptance | Status |
|---|---|---|---|
| 10 | Command group (design doc 4.2) | Double-click selects all own units of a hex, shift-click adds/removes units (map and detail view), groups across hexes; moveGroup: each unit pays its own path, all must arrive, destination must fit the whole group, all or nothing; rejections name every blocked unit | Done |
| 11 | Save/load | Versioned save format with migrations in the engine; platform layer with SaveStorage (IndexedDB + in-memory, shared contract test); save, load, delete, new game, autosave at end of turn | Done |
| 12 | Cities as objects | Cities live in the game state (name, owner, capital) and are listed in the scenario, one per city tile; ending a move in an enemy city without defenders captures it (passing through does not); owner frame, capital star and name label on the map; save format v2 with migration | Done |
| 13 | Production | cities.json + productionYield per terrain + productionCost per unit; city production = base + capital bonus + neighboring terrain; setProduction action; units appear at the start of the owner's turn, overflow carries over, the city keeps building the same type; full hex holds the finished unit (productionBlocked event); progress kept on switching, lost on capture; city panel with breakdown and turns, idle-city warning, progress bar on the map (current player only); save format v3 | Done |
| 13b | City founding | Settlers unit (foundsCity, cost 10, cannot attack); foundCity action: needs 1 MP, at least minCityDistance (3) to every city, not on a city; tile becomes a city tile, settlers used up, new id c<n>; a player without capital gets it as capital; name list in cities.json, editable name in the panel, B shortcut; terrain redrawn when the map changes; save format v4 | Done |
| 14 | Victory condition | Capturing a capital defeats its owner (a captured capital is nobody's capital); losing the last city and unit also defeats; defeated players leave (units removed, cities go to the conqueror) and their turns are skipped; last player standing wins (winnerId), afterwards every action is rejected (game-over); victory banner with New game / View map; save format v5 | Done |
| 15 | Two to three technologies | technologies.json: Ballistics (artillery), Motorization (tank), Heavy Armor (heavy tank, needs Motorization); research = per city base + capital bonus; setResearch action; points collect even while idle and carry over; completes at the start of the owner's turn; locked units cannot be produced (tech-missing), shown disabled with the needed technology; scenario players can start with technologies; research panel, warning when nothing is researched; save format v6 | Done |
| 16 | Simple AI opponent | engine/ai.ts: pure, deterministic nextAiAction (one action at a time, always ends with endTurn): research the strongest unlock, garrison idle cities with the fastest unit, one settlers at a time up to 5 cities, otherwise strongest unit within 5 turns; settlers found on the spot or walk to the best site; units attack with good expected odds (never suicide), take undefended cities, keep one defender in the capital and in threatened cities, reinforce empty cities, advance on the nearest enemy city (capital preferred). Player.controller (human/ai); Blue is the AI by default, toggle and New game vs AI / hotseat in the Game panel; AI moves shown every 150 ms, its production/research stay hidden; input blocked during AI turns. AI-vs-AI soak test checks capacity, owners and HP every turn | Done |
| 17 | JSON golden scenarios | packages/data/golden: move-and-fight, economy, found-and-capture, ai-match (full AI-vs-AI game); each step stores action + events, plus the final state; tests/golden.test.ts replays them on every run (and checks AI choices), `npm run golden:update` re-records | Done |

**Phase 1 acceptance (design doc 13):** a short game with city founding, unit production, hex occupancy and combat is playable against the AI; the AI soak test and the golden ai-match check every turn that no hex is overfull, no hex has mixed owners and HP stay valid.

## Later phases

See design document ch. 13 (tactical depth, empire management, long-term strategy, expansion).

## Phase 2 – Tactical depth (design doc 13)

| # | Iteration | Acceptance | Status |
|---|---|---|---|
| 18 | Artillery fire + line of sight | bombard action with rangedAttack up to the unit's range; not after moving this turn; terrain with blocksSight (mountains) between shooter and target blocks the shot (hexLine, deterministic nudge); counter fire only if the attacker is within the target's range (ranged if it has one, point-blank melee otherwise); combat events carry kind melee/ranged; right-click with artillery fires, preview shows ranged attack and why it cannot fire; AI bombards with good odds and keeps artillery in firing position | Done |
| 19 | Vision + fog of war | sight per unit type (cavalry 3, settlers 1, others 2), +1 on hills/mountains (sightBonus), cities see 2; sight-blocking terrain hides what lies behind it; map and cities always known, enemy units only when seen; bombardment needs a seen target (not-visible); the screen shows the human's view (viewForPlayer) with shaded fog while actions, saves and the AI use the full state; hotseat handover screen between two human players. Known simplifications: path previews still respect hidden enemies (a move into one is rejected), the AI sees everything | Done |
| 20 | Target classes | targetClass per unit type (infantry, mounted, artillery, armor, civilian); combat.json classModifiersPercent by attacker and target class (e.g. infantry vs armor 70 %, cavalry vs artillery 125 %, armor vs infantry 110 %), shown as the "Target class" factor in attack and counterattack; auto-target picks the lowest defense relative to that modifier; class shown in unit info | Done |
| 21 | Fortifications, pioneers, hold position | combat.json: fortification levels +15/30/45 %, hold +20 %; state.fortifications per hex (scenario can preset: both capitals level 1); fortify action (pioneers, uses the turn, +1 level up to 3); holdPosition (any unit that has not moved; lasts until it moves or attacks); shellFortification (artillery, same conditions as bombardment, −1 level); fortification and position as defense factors; sandbag markers on the map, tile and unit info, special orders panel (H/F/S); AI: pioneers fortify the most exposed city, garrisons and artillery hold, artillery shells fortified enemy hexes; Westford starts with a garrison; save format v7 | Done |
| 22 | Joint attack | groupAttack action: units of a command group that can strike the hex take part, ranged units fire first, then melee units, each against the weakest remaining enemy (auto-target), stopping when the hex is empty; right-click with a group attacks, panel lists the strike order and each unit's current damage range; attack markers for every group member | Done |
| 23 | Supply, depots, healing | supply.json: city supply 8 (+12 capital), range 5 (movement path cost), limited from 50 %, effects full/limited/none = 100/80/60 % attack and 100/90/75 % defense, healing 1 HP (2 in own cities) for fully supplied units; network = own cities plus depots linked to them, blocked only by hexes held by enemy units; units closest to the network are served first; status and healing settle at the end of each round; pioneers build depots (D), an enemy ending its move on a depot destroys it; supply factor in attack and defense; turn bar shows demand/pool, unit info shows status and next-round forecast, corner marks on undersupplied units, toggleable network overlay; AI pioneers extend the network towards cut-off units; save format v8 | Done |
| 24 | Railways | map railways (lines of adjacent tiles → railEdges); test map: Redhold–Westford and Eastmere–Bluecrest; railMove: unit that has not moved, on track, rides any distance along connected track without enemy units, ends its turn (no attack afterwards); capacity 12 space points per player and turn (terrain.json), reset each turn; track drawn with ties, violet rail destinations, right-click uses the rail where marching cannot reach, rail panel with capacity; AI takes the rail when it ends at least two hexes closer; save format v9 | Done |

**Phase 2 complete.** Known simplifications: path previews still respect hidden enemies, the AI sees through the fog, rails cannot be built or destroyed yet (infrastructure projects are phase 3), simultaneous attacks on full hexes and advancing after combat remain open (design doc 6.5).

## Phase 3 – Empire management (design doc 13)

| # | Iteration | Acceptance | Status |
|---|---|---|---|
| 25 | Treasury, administration, province seats | economy.json: start 20 gold, city income 3 (+3 capital), administration 1 + 1 per 4 hexes to the nearest center (capital or province seat), seat upkeep 2, buying 2 gold per missing production point; income at the start of the owner's turn (budget event); buyUnit finishes the current unit for the next turn; setProvinceSeat; budget breakdown per city, gold and income in the turn bar, buy and seat buttons; AI seats costly cities and buys defenders for threatened empty cities (keeps 10 gold); save format v10 | Done |
| 26 | Infrastructure projects, city governors | startRailProject between two own cities: the game picks the cheapest route (existing track free, enemy units avoided), each new segment costs 3 gold per movement-cost point (rivers = bridges cost more), 2 segments per turn paid as laid, waits without gold or with enemies on the route, completes or is dropped when a city is lost; at most 2 projects; cancelProject; governor flag per city picks production (AI logic) when idle and after every finished unit, overridable; infrastructure panel with route cost/turn preview, dotted planned routes on the map; AI links its capital to its most exposed city when it has 40 gold; save format v11 | Done |
| 27 | Stability, culture, loyalty | stability.json; stability = base 60 + capital 15 + garrison 10 − 3 per hex beyond 3 to the nearest center − (100 − loyalty)/4 − 15 in debt + culture/10 (max 15), clamped 0..100; levels content ≥50, unrest ≥30 (production 75 %), protest ≥15 (production 50 %, no income), crisis (no production, no income); culture +1 per turn (+2 capital); captured cities start at loyalty 20 (100 if taken back by the founder), +10 per turn; a disloyal city in crisis announces separation each turn and after 3 turns returns to its original owner unless garrisoned; stability part in city production and income; city panel breakdown, loyalty, culture, separation warning; city names colored by level; turn-bar warning; AI garrisons disloyal cities; save format v12 | Done |
| 28 | Resources | resources.json: strategic horses, iron, oil and luxuries wine, spices; map deposits (test map: both sides get horses/iron/oil nearby, wine for Red, spices for Blue); access when the deposit is next to an own city or inside the own supply network and not held by enemy units; units require resources (cavalry horses, artillery iron, tank oil, heavy tank oil + iron), infantry needs none; setProduction rejects (resource-missing), finished units wait if access is lost (productionBlocked with cause); +5 stability per luxury; diamonds on the map, tile info, build list shows what is missing, resources in the turn bar; AI only builds what it can supply; save format v13 | Done |

**Phase 3 complete.** Simplifications: one railway project type (no roads), governors use the AI's production choice, culture has no borders yet, resources are not traded.

## Phase 4 – Long-term strategy (design doc 13)

| # | Iteration | Acceptance | Status |
|---|---|---|---|
| 29 | Technology tree, epochs, effects | 12 technologies in 3 epochs (Industrial, Mechanized, Modern) with prerequisites; besides unit unlocks, data-driven effects (railCapacity, supplyRange, cityIncome, cityProduction, cityResearch, stability, adminStep, sight, healing) collected by effects.ts with their source and applied where the rules use them (rail, supply, healing, budget, production, research, stability, vision); epoch shown in the research summary, every technology lists what it gives | Done |
