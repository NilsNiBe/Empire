import { describe, expect, it } from "vitest";
import { applyAction, type Action } from "./actions";
import { nextAiAction } from "./ai";
import { needsSea } from "./aiCommon";
import { newCity, type City } from "./cities";
import { autoTarget, checkAttack, checkBombard, effectiveDefense, interceptorFor, previewBombard } from "./combat";
import { distanceField } from "./distance";
import { isCoastal } from "./domain";
import { hexDistance, hexKey, offsetToHex } from "./hex";
import { startExploration } from "./knowledge";
import { loadMap } from "./map";
import { generateScenario } from "./mapgen";
import { moveTargets, planGroupMove, planMove } from "./movement";
import { loadScenario } from "./scenario";
import { createGameState, placeUnit, setController, unitsAt, type GameState } from "./state";
import { testRules as rules } from "./testing";

const at = (col: number, row = 0) => offsetToHex({ col, row });

type Setup = {
  readonly units?: readonly (readonly [owner: string, type: string, col: number])[];
  readonly cities?: readonly (readonly [owner: string, col: number, values?: Partial<City>])[];
  readonly known?: readonly string[];
};

/** One row of hexes; "C" marks the cities. */
function row(terrain: string, { units = [], cities = [], known = [] }: Setup): GameState {
  const map = loadMap({ id: "m", name: "M", width: terrain.length, height: 1, rows: [terrain], rivers: [] }, rules.terrain);
  let state = createGameState(map, [
    { id: "p1", name: "Red" },
    { id: "p2", name: "Blue" },
  ]);
  const list = cities.map(([ownerId, col, values], i) => ({
    ...newCity({ id: `c${i + 1}`, name: `C${i + 1}`, ownerId, hex: at(col), capital: false, population: 3 }),
    ...values,
  }));
  state = { ...state, cities: Object.fromEntries(list.map((c) => [c.id, c])), research: { p1: { known, current: null, progress: 0 } } };
  for (const [ownerId, typeId, col] of units) state = placeUnit(state, rules, { ownerId, typeId, hex: at(col) });
  return state;
}

const run = (state: GameState, action: Action) => {
  const result = applyAction(state, rules, action);
  if (!result.ok) throw new Error(result.rejection.reason);
  return result;
};

/** Passes the turn round once. */
const round = (state: GameState) => run(run(state, { type: "endTurn" }).state, { type: "endTurn" }).state;

describe("crossing the sea", () => {
  const harbor = { buildings: ["harbor"] };

  it("needs a ship with room", () => {
    const alone = row("..~~..", { units: [["p1", "infantry", 1]], known: ["sailing"] });
    expect(planMove(alone, rules, "u1", at(2))).toMatchObject({ reason: "needs-ship" });
    expect(moveTargets(alone, rules, "u1").map((t) => t.hex)).toEqual([at(0)]);
    // Somebody else's ship does not help, and a full one neither.
    expect(planMove(row("..~~..", { units: [["p1", "infantry", 1], ["p2", "galley", 3]] }), rules, "u1", at(2))).toMatchObject({ reason: "needs-ship" });
    const heavy = row("..~~..", { units: [["p1", "heavy_tank", 1], ["p1", "galley", 2]] });
    expect(planMove(heavy, rules, "u1", at(2))).toMatchObject({ reason: "ship-full", needed: 6, free: 4 });
    const units = [["p1", "infantry", 0], ["p1", "infantry", 1], ["p1", "infantry", 1], ["p1", "galley", 2]] as const;
    expect(planGroupMove(row("..~~..", { units }), rules, ["u2", "u3"], at(2)).ok).toBe(true);
    expect(planGroupMove(row("..~~..", { units }), rules, ["u1", "u2", "u3"], at(2))).toMatchObject({ reason: "units-blocked" });
  });

  it("goes aboard from the shore, along with the ship and ashore on the other side", () => {
    let state = row("..~~~..", { units: [["p1", "infantry", 1], ["p1", "galley", 2]] });
    state = run(state, { type: "moveUnit", unitId: "u1", to: at(2) }).state;
    expect(state.units.u1).toMatchObject({ hex: at(2), aboard: "u2", movesLeft: 1 });
    state = run(state, { type: "moveUnit", unitId: "u2", to: at(4) }).state;
    expect(state.units.u1).toMatchObject({ hex: at(4), aboard: "u2" });
    state = run(state, { type: "moveUnit", unitId: "u1", to: at(5) }).state;
    expect(state.units.u1!.hex).toEqual(at(5));
    expect(state.units.u1!.aboard).toBeUndefined();
  });

  it("begins and ends in harbors, where everybody goes ashore", () => {
    const cities = [["p1", 0, harbor], ["p1", 4, harbor]] as const;
    let state = row("C~~~C.", { cities, units: [["p1", "infantry", 0], ["p1", "galley", 0], ["p1", "infantry", 0]] });
    state = run(state, { type: "boardShip", unitId: "u1" }).state;
    expect(applyAction(state, rules, { type: "boardShip", unitId: "u1" })).toMatchObject({ rejection: { reason: "already-aboard" } });
    expect(run(state, { type: "leaveShip", unitId: "u1" }).state.units.u1!.aboard).toBeUndefined();
    state = run(state, { type: "moveUnit", unitId: "u2", to: at(4) }).state;
    expect(state.units.u1!.hex).toEqual(at(4));
    expect(state.units.u1!.aboard).toBeUndefined();
    // Who did not board stays behind.
    expect(state.units.u3!.hex).toEqual(at(0));
    expect(applyAction(state, rules, { type: "boardShip", unitId: "u3" })).toMatchObject({ rejection: { reason: "needs-ship" } });
  });

  it("needs room for ship and passengers in the harbor", () => {
    const units = [["p1", "infantry", 1], ["p1", "galley", 1], ["p1", "heavy_tank", 4], ["p1", "infantry", 4]] as const;
    let state = row(".C~~C", { cities: [["p1", 1, harbor], ["p1", 4, harbor]], units });
    expect(planMove(state, rules, "u2", at(4)).ok).toBe(true);
    state = run(state, { type: "boardShip", unitId: "u1" }).state;
    expect(planMove(state, rules, "u2", at(4))).toMatchObject({ reason: "no-space", needed: 6, free: 4 });
  });

  it("protects passengers until the ship goes down with them", () => {
    let state = row("..~~~.", { units: [["p1", "infantry", 1], ["p1", "galley", 2], ["p2", "battleship", 4], ["p2", "battleship", 3]] });
    state = run(state, { type: "moveUnit", unitId: "u1", to: at(2) }).state;
    expect(checkAttack(state, rules, "u4", "u1")).toMatchObject({ reason: "target-aboard" });
    expect(checkAttack(state, rules, "u1", "u4")).toMatchObject({ reason: "at-sea" });
    expect(autoTarget(state, rules, "u4", at(2))?.id).toBe("u2");
    state = run({ ...state, units: { ...state.units, u2: { ...state.units.u2!, currentHp: 1 } } }, { type: "endTurn" }).state;
    const sunk = run(state, { type: "attack", attackerId: "u4", targetId: "u2" });
    expect(sunk.events).toContainEqual({ type: "cargoLost", ownerId: "p1", unitTypeIds: ["infantry"] });
    expect(Object.keys(sunk.state.units)).toEqual(["u3", "u4"]);
  });

  it("lets units that were at sea without a ship in older games still reach land, weak and unable to fight", () => {
    const state = row("..~~.", { units: [["p1", "infantry", 2], ["p2", "infantry", 4]] });
    expect(effectiveDefense(state, rules, state.units.u1!).total).toBe(3);
    expect(planMove(state, rules, "u1", at(3))).toMatchObject({ ok: true, cost: 2 });
    const landed = run(state, { type: "moveUnit", unitId: "u1", to: at(1) }).state;
    expect(planMove(round(landed), rules, "u1", at(2))).toMatchObject({ reason: "needs-ship" });
  });

  it("is mastered by the computer: aboard, across and against the enemy city", () => {
    const cities = [["p1", 0, harbor], ["p2", 7]] as const;
    let state = row("C.~~~~.C", { cities, units: [["p1", "swordsmen", 1], ["p1", "swordsmen", 1], ["p1", "galley", 2], ["p1", "warriors", 0]], known: ["sailing"] });
    state = { ...state, map: loadMap({ id: "m", name: "M", width: 8, height: 3, rows: ["C.~~~~.C", "~~~~~~~.", "~~~~~~~~"], rivers: [] }, rules.terrain), players: state.players.map((p) => ({ ...p, controller: p.id === "p1" ? ("ai" as const) : ("human" as const) })) };
    let ferried = false;
    for (let i = 0; i < 400 && state.cities.c2!.ownerId === "p2" && state.winnerId === null; i++) {
      state = run(state, state.currentPlayerId === "p1" ? nextAiAction(state, rules) : { type: "endTurn" }).state;
      ferried ||= Object.values(state.units).some((u) => u.aboard !== undefined);
    }
    expect(ferried).toBe(true);
    expect(state.cities.c2!.ownerId).toBe("p1");
  });
});

describe("ships", () => {
  it("stay on the water and in own harbors", () => {
    const cities = [["p1", 1, { buildings: ["harbor"] }], ["p1", 5], ["p2", 8, { buildings: ["harbor"] }]] as const;
    const state = row(".C~~~C~~C.", { cities, units: [["p1", "destroyer", 3]] });
    expect(moveTargets(state, rules, "u1").map((t) => hexKey(t.hex)).sort()).toEqual([1, 2, 4].map((c) => hexKey(at(c))).sort());
    expect(planMove(state, rules, "u1", at(5))).toMatchObject({ reason: "needs-base", buildingId: "harbor" });
  });

  it("fight ships at close range and reach land only with guns", () => {
    const state = row(".~~~.", { units: [["p1", "destroyer", 1], ["p2", "destroyer", 2], ["p2", "infantry", 0], ["p1", "battleship", 3], ["p2", "infantry", 4]] });
    expect(checkAttack(state, rules, "u1", "u2")).toBeNull();
    expect(checkAttack(state, rules, "u1", "u3")).toMatchObject({ reason: "target-on-land" });
    const preview = previewBombard(state, rules, "u4", "u5");
    // Infantry on the beach cannot strike back at a battleship.
    expect("counter" in preview && preview.counter).toBeNull();
  });

  it("are built in coastal cities with a harbor", () => {
    const state = row("C..~C.", { cities: [["p1", 0], ["p1", 4]], known: ["sailing", "steel_ships"] });
    const order = (s: GameState, cityId: string, unitTypeId: string) => applyAction(s, rules, { type: "setProduction", cityId, unitTypeId });
    expect(isCoastal(state, rules, at(4))).toBe(true);
    expect(order(state, "c1", "harbor")).toMatchObject({ rejection: { reason: "not-coastal" } });
    expect(order(state, "c2", "harbor").ok).toBe(true);
    expect(order(state, "c2", "destroyer")).toMatchObject({ rejection: { reason: "building-missing", buildingId: "harbor" } });
    const ready = { ...state, cities: { ...state.cities, c2: { ...state.cities.c2!, buildings: ["harbor"] } } };
    expect(order(ready, "c2", "destroyer").ok).toBe(true);
  });
});

describe("aircraft", () => {
  const airfield = { buildings: ["airfield"] };

  it("fly over everything but land only on own airfields", () => {
    const cities = [["p1", 0, airfield], ["p1", 4], ["p1", 8, airfield], ["p2", 10, airfield]] as const;
    const state = row("C.~mC.~~C.C", { cities, units: [["p1", "bomber", 0], ["p2", "infantry", 1]] });
    expect(moveTargets(state, rules, "u1").map((t) => t.hex)).toEqual([at(8)]);
    expect(planMove(state, rules, "u1", at(4))).toMatchObject({ reason: "needs-base", buildingId: "airfield" });
    expect(run(state, { type: "moveUnit", unitId: "u1", to: at(8) }).state.units.u1!.hex).toEqual(at(8));
  });

  it("strike over mountains without an answer from the ground", () => {
    const cities = [["p1", 0, airfield]] as const;
    const state = row("C.m..", { cities, units: [["p1", "bomber", 0], ["p2", "infantry", 3], ["p1", "infantry", 4]] });
    expect(checkBombard(state, rules, "u1", "u2")).toBeNull();
    const { events } = run(state, { type: "bombard", attackerId: "u1", targetId: "u2" });
    expect(events[0]).toMatchObject({ type: "combat", damageTaken: null });
    expect(checkAttack(state, rules, "u1", "u2")).not.toBeNull();
  });

  it("are met by the fighters of the player they attack", () => {
    const cities = [["p1", 0, airfield], ["p2", 6, airfield]] as const;
    const state = row("C.....C", { cities, units: [["p1", "bomber", 0], ["p2", "infantry", 3], ["p2", "fighter", 6], ["p1", "infantry", 2]] });
    const [bomber, target] = [state.units.u1!, state.units.u2!];
    expect(interceptorFor(state, rules, bomber, target)?.id).toBe("u3");
    const preview = previewBombard(state, rules, "u1", "u2");
    expect(preview).toMatchObject({ interceptorId: "u3" });
    const { state: after, events } = run(state, { type: "bombard", attackerId: "u1", targetId: "u2" });
    const fight = events[0]!;
    if (fight.type !== "combat" || !("counter" in preview) || !preview.counter) throw new Error("no fight");
    expect(fight.interceptorId).toBe("u3");
    expect(fight.damageTaken).toBeGreaterThanOrEqual(preview.counter.min);
    expect(fight.damageTaken).toBeLessThanOrEqual(preview.counter.max);
    expect(after.units.u3!.xp).toBeGreaterThan(0);
    // Out of its range the fighter stays on the ground.
    const far = { ...state, units: { ...state.units, u2: { ...target, hex: at(1) } } };
    expect(interceptorFor(far, rules, bomber, far.units.u2!)).toBeNull();
  });
});

describe("maps with sea", () => {
  const players = ["p1", "p2", "p3", "p4"].map((id) => ({ id, name: id }));

  it("give every player a home on land", () => {
    for (const sea of ["lakes", "islands"] as const) {
      for (let seed = 0; seed < 15; seed++) {
        for (const count of [2, 4]) {
          const { map, scenario } = generateScenario({ width: 36, height: 22, seed, sea }, players.slice(0, count));
          const state = loadScenario(scenario, map, rules);
          expect(state.map.tiles.some((t) => t.terrainId === "sea")).toBe(true);
          for (const p of players.slice(0, count)) {
            const settlers = Object.values(state.units).find((u) => u.ownerId === p.id)!;
            const reach = distanceField(state, rules, settlers.hex, "land");
            const sites = state.map.tiles.filter((t) => reach.has(hexKey(t.hex)) && hexDistance(t.hex, settlers.hex) === 4);
            expect(sites.length, `${sea} ${seed}`).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it("let the computer look for its enemies across the sea", () => {
    let crossed = 0;
    for (const seed of [1, 2]) {
      const { map, scenario } = generateScenario({ width: 24, height: 16, seed, sea: "islands" }, players.slice(0, 2));
      let state = startExploration(loadScenario(scenario, map, rules), rules);
      state = players.slice(0, 2).reduce((s, p) => setController(s, p.id, "ai"), state);
      const apart = needsSea(state, rules, "p1");
      while (state.turn < 30 && state.winnerId === null) state = run(state, nextAiAction(state, rules)).state;
      const known = state.research.p1!.known.includes("sailing") || state.research.p2!.known.includes("sailing");
      const abroad = Object.values(state.cities).some((c) => c.originalOwnerId !== c.ownerId) || state.map.tiles.some((t) => t.terrainId === "sea" && unitsAt(state, t.hex).length > 0);
      if (!apart || known || abroad || state.winnerId !== null) crossed++;
    }
    expect(crossed).toBe(2);
  }, 30_000);
});
