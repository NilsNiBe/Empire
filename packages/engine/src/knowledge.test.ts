import { describe, expect, it } from "vitest";
import testMap from "@empire/data/maps/test-map.json";
import testScenario from "@empire/data/scenarios/test-scenario.json";
import { applyAction } from "./actions";
import { nextAiAction } from "./ai";
import { enemyWithin } from "./aiCommon";
import { hexDistance, hexKey, offsetToHex } from "./hex";
import { isExplored, mapAsKnown, rememberedUnits, startExploration, UNKNOWN_TERRAIN_ID } from "./knowledge";
import { getTile, loadMap, type MapDefinition } from "./map";
import { moveTargets, planMove } from "./movement";
import { loadScenario, type ScenarioDefinition } from "./scenario";
import { createGameState, placeUnit, type GameState } from "./state";
import { testRules as rules } from "./testing";
import { viewForPlayer } from "./vision";

const at = (col: number, row: number) => offsetToHex({ col, row });
const known = loadScenario(testScenario as unknown as ScenarioDefinition, testMap as unknown as MapDefinition, rules);
const start = startExploration(known, rules);

/** One row of land with red cavalry at its left end; nothing explored but what it sees. */
function row(terrain: string, units: readonly { ownerId: string; typeId: string; col: number }[] = []): GameState {
  const map = loadMap({ id: "m", name: "M", width: terrain.length, height: 1, rows: [terrain], rivers: [] }, rules.terrain);
  let state = createGameState(map, [
    { id: "p1", name: "Red" },
    { id: "p2", name: "Blue" },
  ]);
  state = placeUnit(state, rules, { ownerId: "p1", typeId: "cavalry", hex: at(0, 0) });
  for (const u of units) state = placeUnit(state, rules, { ownerId: u.ownerId, typeId: u.typeId, hex: at(u.col, 0) });
  return startExploration(state, rules);
}

const move = (state: GameState, col: number) => {
  const result = applyAction(state, rules, { type: "moveUnit", unitId: "u1", to: at(col, 0) });
  if (!result.ok) throw new Error(result.rejection.reason);
  return result;
};

describe("unexplored maps", () => {
  it("show only the land around the own cities and units", () => {
    const view = viewForPlayer(start, rules, "p1");
    expect(getTile(view.map, at(2, 1))?.terrainId).toBe("city");
    expect(getTile(view.map, at(13, 7))?.terrainId).toBe(UNKNOWN_TERRAIN_ID);
    expect(Object.keys(view.cities)).toContain("c1");
    expect(Object.keys(view.cities)).not.toContain("c3");
    for (const key of Object.keys(view.map.resources)) expect(start.knowledge!.p1!.explored[key]).toBe(true);
    // Without the record everybody knows everything, as in older saves.
    expect(viewForPlayer(known, rules, "p1").map).toBe(known.map);
    expect(isExplored(known, "p1", at(13, 7))).toBe(true);
  });

  it("keep the same map object until something new is found", () => {
    const { explored } = start.knowledge!.p1!;
    expect(mapAsKnown(start.map, explored)).toBe(mapAsKnown(start.map, explored));
  });

  it("are uncovered by marching, also along the way", () => {
    const state = row("....................");
    expect(isExplored(state, "p1", at(3, 0))).toBe(true);
    expect(isExplored(state, "p1", at(4, 0))).toBe(false);
    const after = move(state, 5).state;
    expect(isExplored(after, "p1", at(8, 0))).toBe(true);
    expect(isExplored(after, "p2", at(8, 0))).toBe(false);
    expect(after.units.u1).toMatchObject({ hex: at(5, 0), movesLeft: 0 });
  });

  it("end a march where the land is harder than hoped, without losing the rest of the movement", () => {
    const state = row("....mm..............");
    const view = viewForPlayer(state, rules, "p1");
    expect(planMove(view, rules, "u1", at(5, 0)).ok).toBe(true);
    const { state: after, events } = move(state, 5);
    expect(after.units.u1).toMatchObject({ hex: at(3, 0), movesLeft: 2 });
    expect(events).toEqual([{ type: "marchHalted", unitId: "u1", hex: at(3, 0) }]);
    // Now the mountains are known, so the same order is refused beforehand.
    expect(planMove(viewForPlayer(after, rules, "p1"), rules, "u1", at(5, 0))).toMatchObject({ reason: "too-far" });
  });

  it("always let a unit take at least one step towards any offered hex", () => {
    const view = viewForPlayer(start, rules, "p1");
    for (const unit of Object.values(view.units).filter((u) => u.ownerId === "p1")) {
      for (const { hex } of moveTargets(view, rules, unit.id)) {
        const result = applyAction(start, rules, { type: "moveUnit", unitId: unit.id, to: hex });
        expect(result.ok && hexKey(result.state.units[unit.id]!.hex)).not.toBe(hexKey(unit.hex));
      }
    }
  });
});

describe("remembered enemies", () => {
  const met = row("....................", [{ ownerId: "p2", typeId: "infantry", col: 3 }]);

  it("stay in mind for a few turns after they are out of sight", () => {
    expect(met.knowledge!.p1!.sightings.u2).toMatchObject({ turn: 1, unit: { typeId: "infantry" } });
    const gone: GameState = { ...met, units: { ...met.units, u2: { ...met.units.u2!, hex: at(15, 0) } } };
    const hidden: GameState = { ...gone, units: { ...gone.units, u1: { ...gone.units.u1!, hex: at(19, 0) } } };
    // Seen from the other end of the map the old place is out of sight, so the memory counts.
    const view = viewForPlayer({ ...hidden, units: { ...hidden.units, u2: { ...hidden.units.u2!, hex: at(3, 0) } } }, rules, "p1");
    expect(rememberedUnits(view, "p1").map((u) => u.id)).toEqual(["u2"]);
    expect(enemyWithin(view, at(5, 0), "p1", 2)).toBe(true);
  });

  it("are forgotten when their place is seen empty, or after some turns", () => {
    const left = { ...met, units: { ...met.units, u2: { ...met.units.u2!, hex: at(15, 0) } } };
    expect(move(left, 1).state.knowledge!.p1!.sightings).toEqual({});
    const away = { ...met, turn: 9, units: { ...met.units, u1: { ...met.units.u1!, hex: at(12, 0) }, u2: { ...met.units.u2!, hex: at(3, 0) } } };
    expect(move(away, 13).state.knowledge!.p1!.sightings).toEqual({});
  });
});

describe("the computer on an unexplored map", () => {
  it("scouts until it finds the enemy", () => {
    let state: GameState = { ...start, players: start.players.map((p) => ({ ...p, controller: "ai" as const })) };
    const before = Object.keys(state.knowledge!.p1!.explored).length;
    while (state.turn < 6 && state.winnerId === null) {
      const result = applyAction(state, rules, nextAiAction(state, rules));
      if (!result.ok) throw new Error(result.rejection.reason);
      state = result.state;
    }
    expect(Object.keys(state.knowledge!.p1!.explored).length).toBeGreaterThan(before * 1.3);
    const capital = known.cities.c3!.hex;
    expect(Object.values(state.units).some((u) => u.ownerId === "p1" && hexDistance(u.hex, capital) < 9)).toBe(true);
  });
});
