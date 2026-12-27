# Architecture

Empire Reimagined starts as a browser game, but it may later be shipped on Steam
or reimplemented in another language or engine (e.g. C#/Godot, Rust). The code is
split so that each layer can be replaced independently.

## Layers

```
packages/
  data/        JSON only: terrain, unit types, difficulty, maps, golden test scenarios
  engine/      Pure TypeScript rules engine, no runtime dependencies
  client-web/  Browser client: React (UI panels) + PixiJS (map rendering)
```

Dependency direction: `client-web -> engine -> (data, passed in as plain objects)`.
Nothing ever depends on `client-web`.

### data

- Plain JSON; no code. Every implementation can load the same files.
- All balance values (movement costs, HP, space cost, ...) live here, not in code.

### engine

- No DOM, no browser APIs, no rendering, no npm runtime dependencies.
  Enforced by `packages/engine/tsconfig.json` (`lib: ["ES2022"]`, `types: []`).
- Core contract: `applyAction(state, action) -> new state` (plus events/errors).
- `GameState` and `Action` are JSON-serializable: no classes, functions, `Map`/`Set` or cycles.
- Randomness only through a seeded deterministic RNG stored in the state
  (`rngState`, Mulberry32, see `engine/src/rng.ts`). `rng.test.ts` holds reference values
  a port must reproduce.
- `applyAction` returns the new state plus `GameEvent`s (e.g. combat results) or a
  rejection with a machine-readable `reason`; the UI turns reasons into text.
- Rule queries (reachable hexes, combat preview, ...) are pure functions too, so UI
  previews show exactly what the engine will compute.

### client-web

- `src/render/`: PixiJS map drawing. Reads engine state, never mutates it.
- `src/ui/`: React panels. Sends actions to the engine.
- `src/platform/`: host services behind interfaces. Today: `SaveStorage` with an
  IndexedDB implementation (browser) and an in-memory one (tests, fallback); both pass
  the same contract test. A desktop/Steam build provides its own `createPlatform`
  (files, Steam Cloud, later achievements) without touching game or engine code.
- Preferences (sound, animations, introduction) go through `platform.settings`.
- Save games use the engine format in `engine/src/savegame.ts`: versioned JSON
  (`formatVersion`) with a migration table for state changes (v1 -> v2 added cities).

## Porting paths

1. **Desktop/Steam wrapper:** package `client-web` with Electron or Tauri and add a
   desktop `platform` implementation. No engine changes.
2. **New client, same engine:** e.g. a native renderer talking to the TS engine.
3. **Full reimplementation:** port `engine` to the target language, reuse `data`
   unchanged, and verify against the JSON golden scenarios
   (initial state + actions + seed -> expected state) that the TS engine also passes.

## Mods

`packages/data/mods/*.json` are partial rule sets (`{ id, name, rules }`). `applyMods` merges them
into the base rules: lists of objects with an `id` are merged by id, other values replaced. A
save game stores its mods in full, so it always reloads with the rules it was played with.

## Multiplayer

Today: hotseat (handover screen) and play by file (export a save game after your turn, the
other player imports it; fog of war shows each side only its view) and online play between
browsers (client `src/online`): every browser holds the full game and applies the same Actions
in the same order, which works because the engine is deterministic. The host plays the
computer's sides, checks that guests act only for their own side, passes actions on, and sends
the whole game when the fingerprints exchanged at the end of a turn differ. `session.ts` knows
nothing about the transport; `peer.ts` connects two browsers with WebRTC, whose offer and answer
the players exchange as texts, so no server is needed. Because every browser knows the full
game, this is for friends: hiding information from a manipulated client would need a server that
holds the GameState and sends each player only their viewForPlayer. WEGO (design doc 5.3)
would collect the Actions of all players first and resolve them in a defined order; that needs
rules for colliding moves and is not implemented.

## Fog of war and the AI

`viewForPlayer` is what a player knows. The UI, the AI and march planning use it; `applyAction`
checks everything else against the full state. A march into hidden enemies is therefore legal and
stops in front of them (`moveInterrupted`). Results derived from a state (supply networks, vision)
are cached in WeakMaps keyed by the immutable state; a port may leave the caches out.

## Golden scenarios

`packages/data/golden/*.json` record complete games: `scenarioId`, `aiPlayers`
(sides handed to the AI first), `steps` (each action with the exact events it
produced) and the `finalState`. A port loads the scenario, applies the actions
one by one and must produce identical events and state, including random combat
results (Mulberry32, see `rng.ts`). Files with `aiChoices: true` were played by
`nextAiAction`, so a ported AI can check its decisions step by step as well.

`tests/golden.test.ts` replays every file on each test run. After an intended rule
change, `npm run golden:update` re-records them; review the diff before committing.
