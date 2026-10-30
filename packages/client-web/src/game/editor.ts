import {
  addCity,
  createGameState,
  loadMap,
  loadScenario,
  offsetToHex,
  placeUnit,
  type GameRules,
  type GameState,
  type MapDefinition,
  type ScenarioDefinition,
} from "@empire/engine";

/**
 * Scenario and map editor (design doc 13, phase 5): pure functions on a draft
 * made of the same JSON definitions the game loads, so an edited scenario can
 * be exported unchanged into packages/data.
 */

export type Draft = { readonly map: MapDefinition; readonly scenario: ScenarioDefinition };

type Cell = readonly [number, number];
const same = (a: readonly number[], b: Cell) => a[0] === b[0] && a[1] === b[1];

export function blankDraft(width: number, height: number, players: ScenarioDefinition["players"]): Draft {
  const id = `custom-${width}x${height}`;
  return {
    map: { id, name: "Custom map", width, height, rows: Array.from({ length: height }, () => ".".repeat(width)), rivers: [] },
    scenario: { id, name: "Custom scenario", mapId: id, seed: 1, players, cities: [], units: [] },
  };
}

export function paintTerrain(draft: Draft, [col, row]: Cell, symbol: string): Draft {
  const rows = draft.map.rows.map((line, r) => (r === row ? line.slice(0, col) + symbol + line.slice(col + 1) : line));
  // A city tile without a city (or the reverse) would be invalid, so painting keeps them in sync.
  const cities = symbol === "C" ? draft.scenario.cities : draft.scenario.cities.filter((c) => !same(c.at, [col, row]));
  return { map: { ...draft.map, rows }, scenario: { ...draft.scenario, cities } };
}

/** Adds a city for `ownerId` (its first city becomes the capital) or removes the city on the cell. */
export function toggleCity(draft: Draft, cell: Cell, ownerId: string, name: string): Draft {
  const existing = draft.scenario.cities.find((c) => same(c.at, cell));
  if (existing) return paintTerrain(draft, cell, ".");
  const painted = paintTerrain(draft, cell, "C");
  const capital = !draft.scenario.cities.some((c) => c.ownerId === ownerId && c.capital);
  const ids = new Set(draft.scenario.cities.map((c) => c.id));
  let n = draft.scenario.cities.length + 1;
  while (ids.has(`c${n}`)) n++;
  const city = { id: `c${n}`, name, ownerId, at: cell, capital };
  return { ...painted, scenario: { ...painted.scenario, cities: [...painted.scenario.cities, city] } };
}

export function addUnit(draft: Draft, cell: Cell, ownerId: string, typeId: string): Draft {
  return { ...draft, scenario: { ...draft.scenario, units: [...draft.scenario.units, { ownerId, typeId, at: cell }] } };
}

/** Removes the most recently added unit on the cell. */
export function removeUnit(draft: Draft, cell: Cell): Draft {
  const units = [...draft.scenario.units];
  for (let i = units.length - 1; i >= 0; i--) {
    if (same(units[i]!.at, cell)) {
      units.splice(i, 1);
      break;
    }
  }
  return { ...draft, scenario: { ...draft.scenario, units } };
}

export function toggleResource(draft: Draft, cell: Cell, resourceId: string): Draft {
  const resources = draft.map.resources ?? [];
  const present = resources.some((r) => same(r.at, cell));
  const next = present ? resources.filter((r) => !same(r.at, cell)) : [...resources, { at: cell, id: resourceId }];
  return { ...draft, map: { ...draft.map, resources: next } };
}

/** First problem the engine finds with the draft, or null when it loads as a scenario. */
export function validateDraft(draft: Draft, rules: GameRules): string | null {
  try {
    loadScenario(draft.scenario, draft.map, rules);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/**
 * A state to draw while editing, also for drafts that are not valid yet:
 * cities and units that the rules reject are simply left out.
 */
export function draftToState(draft: Draft, rules: GameRules): GameState {
  let state = createGameState(loadMap(draft.map, rules.terrain), draft.scenario.players);
  for (const c of draft.scenario.cities) {
    try {
      state = addCity(state, rules, {
        id: c.id,
        name: c.name,
        ownerId: c.ownerId,
        hex: offsetToHex({ col: c.at[0], row: c.at[1] }),
        capital: c.capital ?? false,
        provinceSeat: false,
        originalOwnerId: c.ownerId,
        loyalty: 100,
        culture: 0,
        crisisTurns: 0,
        governor: false,
        producing: null,
        progress: 0,
      });
    } catch {
      // Invalid placements are reported by validateDraft.
    }
  }
  for (const u of draft.scenario.units) {
    try {
      state = placeUnit(state, rules, { ownerId: u.ownerId, typeId: u.typeId, hex: offsetToHex({ col: u.at[0], row: u.at[1] }) });
    } catch {
      // Same as above.
    }
  }
  return state;
}

/** Map and scenario as JSON files for packages/data/maps and packages/data/scenarios. */
export function exportDraft(draft: Draft): { map: string; scenario: string } {
  return { map: JSON.stringify(draft.map, null, 2) + "\n", scenario: JSON.stringify(draft.scenario, null, 2) + "\n" };
}
