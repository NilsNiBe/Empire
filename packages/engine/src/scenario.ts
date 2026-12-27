import { addCity, checkCityTiles, newCity, startPopulation } from "./cities";
import { hexKey, offsetToHex } from "./hex";
import { getTechnology } from "./technology";
import { loadMap, type MapDefinition } from "./map";
import { createGameState, placeUnit, type GameRules, type GameState, type Player } from "./state";
import { RuleError, type Experience } from "./units";

/** Scenario as authored in JSON (packages/data/scenarios). */
export type ScenarioDefinition = {
  readonly id: string;
  readonly name: string;
  readonly mapId: string;
  /** Random seed; the same seed and actions always replay identically. */
  readonly seed?: number;
  readonly players: readonly (Player & {
    /** Technologies known at the start. */
    readonly technologies?: readonly string[];
  })[];
  readonly units: readonly {
    readonly ownerId: string;
    readonly typeId: string;
    /** Offset coordinates [col, row], same as in map files. */
    readonly at: readonly [number, number];
    readonly hp?: number;
    readonly experience?: Experience;
  }[];
  /** Field fortifications present at the start. */
  readonly fortifications?: readonly { readonly at: readonly [number, number]; readonly level: number }[];
  /** One entry per city tile of the map. */
  readonly cities: readonly {
    readonly id: string;
    readonly name: string;
    readonly ownerId: string;
    /** Offset coordinates [col, row]. */
    readonly at: readonly [number, number];
    readonly capital?: boolean;
    /** Citizens at the start; without it the usual size (cities.json). */
    readonly population?: number;
    /** Unit type the city starts building. */
    readonly producing?: string;
  }[];
};

export function loadScenario(def: ScenarioDefinition, mapDef: MapDefinition, rules: GameRules): GameState {
  if (def.mapId !== mapDef.id) {
    throw new RuleError(`Scenario "${def.id}" needs map "${def.mapId}", got "${mapDef.id}"`);
  }
  const ids = new Set<string>();
  for (const p of def.players) {
    if (ids.has(p.id)) throw new RuleError(`Duplicate player "${p.id}" in scenario "${def.id}"`);
    ids.add(p.id);
  }

  for (const p of def.players) {
    if (p.civilizationId && !rules.civilizations.civilizations.some((c) => c.id === p.civilizationId)) {
      throw new RuleError(`Unknown civilization "${p.civilizationId}" for player "${p.id}"`);
    }
  }
  const players = def.players.map(({ id, name, controller, civilizationId }) => ({
    id,
    name,
    ...(civilizationId ? { civilizationId } : {}),
    ...(controller ? { controller } : {}),
  }));
  let state = createGameState(loadMap(mapDef, rules.terrain), players, def.seed);
  for (const c of def.cities) {
    const city = newCity({
      id: c.id,
      name: c.name,
      ownerId: c.ownerId,
      hex: offsetToHex({ col: c.at[0], row: c.at[1] }),
      capital: c.capital ?? false,
      population: c.population ?? startPopulation(rules, c.capital ?? false),
      producing: c.producing ?? null,
    });
    state = addCity(state, rules, city);
  }
  checkCityTiles(state);
  for (const id of Object.values(state.map.resources)) {
    if (!rules.resources.resources.some((r) => r.id === id)) throw new RuleError(`Unknown resource "${id}" on map "${mapDef.id}"`);
  }
  const research = Object.fromEntries(
    def.players.map((p) => {
      for (const t of p.technologies ?? []) {
        if (!getTechnology(rules, t)) throw new RuleError(`Unknown technology "${t}" for player "${p.id}"`);
      }
      return [p.id, { known: [...(p.technologies ?? [])], current: null, progress: 0 }];
    }),
  );
  state = { ...state, research, treasury: Object.fromEntries(def.players.map((p) => [p.id, rules.economy.startingGold])) };
  const fortifications: Record<string, number> = {};
  for (const f of def.fortifications ?? []) {
    if (!Number.isInteger(f.level) || f.level < 1 || f.level >= rules.combat.fortificationLevelsPercent.length) {
      throw new RuleError(`Invalid fortification level ${f.level} at [${f.at[0]}, ${f.at[1]}]`);
    }
    fortifications[hexKey(offsetToHex({ col: f.at[0], row: f.at[1] }))] = f.level;
  }
  state = { ...state, fortifications };
  state = { ...state, nextCityId: def.cities.length + 1 };
  for (const u of def.units) {
    state = placeUnit(state, rules, {
      ownerId: u.ownerId,
      typeId: u.typeId,
      hex: offsetToHex({ col: u.at[0], row: u.at[1] }),
      currentHp: u.hp,
      experience: u.experience,
    });
  }
  return state;
}
