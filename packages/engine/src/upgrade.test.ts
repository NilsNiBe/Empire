import { describe, expect, it } from "vitest";
import { applyAction, type Action, type GameEvent } from "./actions";
import { offsetToHex } from "./hex";
import { createSaveGame, parseSaveGame } from "./savegame";
import { placeUnit, type GameState } from "./state";
import { canBuildUnit, getTechnology } from "./technology";
import { settledTwinRivers, testRules as rules } from "./testing";
import { getUnitType } from "./units";
import { successorOf, upgradeCost } from "./upgrade";

const REDHOLD = offsetToHex({ col: 2, row: 1 });
const ROUND: Action[] = [{ type: "endTurn" }, { type: "endTurn" }];

/** Red at home with warriors (u1) in the capital, knowing exactly `known`. */
function home(known: readonly string[], hex = REDHOLD, iron = true): GameState {
  const base = settledTwinRivers();
  const state: GameState = {
    ...base,
    units: {},
    nextUnitId: 1,
    treasury: { p1: 100, p2: 0 },
    research: { ...base.research, p1: { known, current: null, progress: 0 } },
    map: iron ? base.map : { ...base.map, resources: {} },
  };
  return placeUnit(state, rules, { ownerId: "p1", typeId: "warriors", hex, currentHp: 5, experience: "veteran" });
}

function play(state: GameState, actions: readonly Action[]): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  for (const action of actions) {
    const result = applyAction(state, rules, action);
    if (!result.ok) throw new Error(`${action.type}: ${result.rejection.reason}`);
    state = result.state;
    events.push(...result.events);
  }
  return { state, events };
}

describe("outdated units", () => {
  it("have the latest successor the player can build", () => {
    const successor = (known: string[], iron = true) => successorOf(home(known, REDHOLD, iron), rules, "p1", "warriors")?.id ?? null;
    expect(successor([])).toBeNull();
    expect(successor(["iron_working"])).toBe("swordsmen");
    // Without iron the warriors stay useful until muskets make them obsolete.
    expect(successor(["iron_working"], false)).toBeNull();
    expect(successor(["iron_working", "gunpowder"], false)).toBe("musketeers");
    expect(successor(["iron_working", "gunpowder", "rifling"])).toBe("infantry");
  });

  it("are no longer built", () => {
    expect(canBuildUnit(home([]), rules, "p1", "warriors")).toBe(true);
    expect(canBuildUnit(home(["iron_working"]), rules, "p1", "warriors")).toBe(false);
  });

  it("give way to the successor in cities building them, which keep their work", () => {
    const start = home([]);
    const busy: GameState = {
      ...start,
      cities: { ...start.cities, c1: { ...start.cities.c1!, producing: "warriors", progress: 0 }, c2: { ...start.cities.c2!, producing: "settlers" } },
      research: { ...start.research, p1: { known: ["bronze_working"], current: "iron_working", progress: getTechnology(rules, "iron_working")!.cost } },
    };
    const { state } = play(busy, ROUND);
    expect(state.cities.c1!.producing).toBe("swordsmen");
    expect(state.cities.c2!.producing).toBe("settlers");
  });
});

describe("upgrading", () => {
  const order: Action = { type: "upgradeUnit", unitId: "u1" };

  it("turns the unit into its successor for gold and keeps experience and wounds", () => {
    const { state, events } = play(home(["iron_working"]), [order]);
    const gold = upgradeCost(rules, getUnitType(rules.units, "warriors"), getUnitType(rules.units, "swordsmen"));
    expect(gold).toBeLessThan(getUnitType(rules.units, "swordsmen").productionCost * rules.economy.goldPerProductionPoint);
    expect(events).toEqual([{ type: "unitUpgraded", unitId: "u1", ownerId: "p1", fromTypeId: "warriors", toTypeId: "swordsmen", gold }]);
    expect(state.units.u1).toMatchObject({ typeId: "swordsmen", currentHp: 5, movesLeft: 0, experience: "veteran" });
    expect(state.treasury.p1).toBe(100 - gold);
  });

  it("explains what is missing", () => {
    const reason = (state: GameState) => {
      const result = applyAction(state, rules, order);
      return result.ok ? null : result.rejection.reason;
    };
    expect(reason(home([]))).toBe("no-upgrade");
    expect(reason(home(["iron_working"], offsetToHex({ col: 3, row: 1 })))).toBe("upgrade-in-city");
    expect(reason({ ...home(["iron_working"]), treasury: { p1: 3, p2: 0 } })).toBe("not-enough-gold");
    expect(reason(play(home(["iron_working"]), [order]).state)).toBe("no-upgrade");
    const tired = home(["iron_working"]);
    expect(reason({ ...tired, units: { u1: { ...tired.units.u1!, movesLeft: 0 } } })).toBe("not-enough-moves");
  });
});

describe("games from before the ages", () => {
  it("have everything up to the industrial age behind them", () => {
    const start = settledTwinRivers();
    const research = { p1: { known: ["horsemanship", "seafaring"], current: "elite_regiments", progress: 3, goal: "heavy_armor" } };
    const loaded = parseSaveGame(JSON.stringify({ ...createSaveGame(start, "s", "x"), formatVersion: 22, state: { ...start, research } }));
    if (!loaded.ok) throw new Error(loaded.reason);
    const { p1, p2 } = loaded.save.state.research;
    expect(p1).toMatchObject({ current: "elite_regiments", progress: 3 });
    for (const id of ["cavalry", "destroyer", "infantry"]) expect(canBuildUnit(loaded.save.state, rules, "p1", id), id).toBe(true);
    expect(canBuildUnit(loaded.save.state, rules, "p2", "infantry")).toBe(true);
    expect(canBuildUnit(loaded.save.state, rules, "p2", "cavalry")).toBe(false);
    for (const id of [...p1!.known, ...p2!.known]) expect(getTechnology(rules, id), id).toBeDefined();
  });
});
