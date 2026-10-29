import { describe, expect, it } from "vitest";
import combatRules from "@empire/data/combat.json";
import cityRules from "@empire/data/cities.json";
import technologyRules from "@empire/data/technologies.json";
import terrainRules from "@empire/data/terrain.json";
import unitRules from "@empire/data/units.json";
import { applyAction, type CombatEvent } from "./actions";
import { autoTarget, previewAttack, type AttackPreview } from "./combat";
import { offsetToHex } from "./hex";
import { loadMap } from "./map";
import { createGameState, placeUnit, usedSpace, type GameRules, type GameState, type UnitSpec } from "./state";

const rules: GameRules = { terrain: terrainRules, units: unitRules, combat: combatRules, cities: cityRules, technologies: technologyRules };
const players = [
  { id: "p1", name: "Red" },
  { id: "p2", name: "Blue" },
];
const col = (c: number) => offsetToHex({ col: c, row: 0 });

/** Single-row map; Red's attacker (u1) at col 2, Blue's defender (u2) at col 3. */
function duel(row = "........", attacker: Partial<UnitSpec> = {}, defender: Partial<UnitSpec> = {}, seed = 1): GameState {
  const map = loadMap({ id: "row", name: "Row", width: row.length, height: 1, rows: [row], rivers: [] }, rules.terrain);
  let state = createGameState(map, players, seed);
  state = placeUnit(state, rules, { ownerId: "p1", typeId: "infantry", hex: col(2), ...attacker });
  state = placeUnit(state, rules, { ownerId: "p2", typeId: "infantry", hex: col(3), ...defender });
  return state;
}

function preview(state: GameState, attackerId = "u1", targetId = "u2"): AttackPreview {
  const p = previewAttack(state, rules, attackerId, targetId);
  if (!("attack" in p)) throw new Error(`Rejected: ${p.reason}`);
  return p;
}

function attack(
  state: GameState,
  attackerId = "u1",
  targetId = "u2",
): { readonly state: GameState; readonly events: readonly CombatEvent[] } {
  const result = applyAction(state, rules, { type: "attack", attackerId, targetId });
  if (!result.ok) throw new Error(`Rejected: ${result.rejection.reason}`);
  return { state: result.state, events: result.events.filter((e) => e.type === "combat") };
}

describe("effective values (design doc 6.2)", () => {
  it("applies terrain to defense only", () => {
    const p = preview(duel("...f...."));
    expect(p.attack.total).toBe(6);
    expect(p.defense.total).toBeCloseTo(6 * 1.25);
    expect(p.defense.factors).toContainEqual({ kind: "terrain", multiplier: 1.25 });
  });

  it("weakens damaged units in attack and defense, but never below 50 %", () => {
    const p = preview(duel("........", { currentHp: 2 }, { currentHp: 7 }));
    expect(p.attack.factors).toContainEqual({ kind: "strength", multiplier: 0.5 });
    expect(p.defense.factors).toContainEqual({ kind: "strength", multiplier: 0.7 });
  });

  it("adds the experience bonus", () => {
    const p = preview(duel("........", { experience: "elite" }));
    expect(p.attack.total).toBeCloseTo(6 * 1.15);
  });

  it("ignores neighboring friendly units (no flanking or blocking)", () => {
    const alone = duel();
    let crowded = placeUnit(alone, rules, { ownerId: "p1", typeId: "tank", hex: col(1) });
    crowded = placeUnit(crowded, rules, { ownerId: "p2", typeId: "tank", hex: col(4) });
    crowded = placeUnit(crowded, rules, { ownerId: "p1", typeId: "infantry", hex: col(2) });
    expect(preview(crowded)).toEqual(preview(alone));
  });
});

describe("damage (design doc 6.3)", () => {
  it("uses round(6 * A / (A + D)) with -1 / 0 / +1 variance", () => {
    const p = preview(duel());
    expect(p.damage.base).toBe(3);
    expect(p.damage.outcomes).toEqual([
      { damage: 2, chancePercent: 20 },
      { damage: 3, chancePercent: 60 },
      { damage: 4, chancePercent: 20 },
    ]);
  });

  it("clamps damage to the target's HP and reports the destroy chance", () => {
    // 4 HP: strength 0.5 -> defense 3 -> base damage round(6 * 6 / 9) = 4, outcomes 3 / 4 / 5 clamped to 4.
    const p = preview(duel("........", {}, { currentHp: 4 }));
    expect(p.damage.max).toBe(4);
    expect(p.destroyChancePercent).toBe(80);
  });
});

describe("attack rules", () => {
  it("requires an adjacent enemy", () => {
    let state = duel();
    state = placeUnit(state, rules, { ownerId: "p2", typeId: "infantry", hex: col(5) });
    state = placeUnit(state, rules, { ownerId: "p1", typeId: "infantry", hex: col(1) });
    expect(previewAttack(state, rules, "u1", "u3")).toEqual({ ok: false, reason: "not-adjacent" });
    expect(previewAttack(state, rules, "u1", "u4")).toEqual({ ok: false, reason: "not-enemy" });
  });

  it("allows attacking with at least 1 movement point left (design doc 5.2)", () => {
    const fresh = duel();
    const withMoves = (movesLeft: number) => ({
      ...fresh,
      units: { ...fresh.units, u1: { ...fresh.units.u1!, movesLeft } },
    });
    expect("attack" in previewAttack(withMoves(1), rules, "u1", "u2")).toBe(true);
    expect(previewAttack(withMoves(0), rules, "u1", "u2")).toEqual({
      ok: false,
      reason: "not-enough-moves",
      needed: 1,
      movesLeft: 0,
    });
  });

  it("only lets the current player attack", () => {
    expect(applyAction(duel(), rules, { type: "attack", attackerId: "u2", targetId: "u1" })).toEqual({
      ok: false,
      rejection: { ok: false, reason: "not-your-unit" },
    });
  });
});

describe("resolving an attack", () => {
  it("produces results inside the previewed ranges and ends the attacker's turn", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const state = duel("........", {}, {}, seed);
      const p = preview(state);
      const { state: after, events } = attack(state);
      const event = events[0]!;
      expect(p.damage.outcomes.map((o) => o.damage)).toContain(event.damageDealt);
      expect(after.units.u2!.currentHp).toBe(10 - event.damageDealt);
      expect(event.damageTaken).toBeGreaterThanOrEqual(p.counter!.min);
      expect(event.damageTaken).toBeLessThanOrEqual(p.counter!.max);
      expect(after.units.u1!.movesLeft).toBe(0);
    }
  });

  it("is deterministic for the same seed and varies across seeds", () => {
    expect(attack(duel("........", {}, {}, 7))).toEqual(attack(duel("........", {}, {}, 7)));
    const dealt = new Set<number>();
    for (let seed = 1; seed <= 30; seed++) dealt.add(attack(duel("........", {}, {}, seed)).events[0]!.damageDealt);
    expect(dealt.size).toBeGreaterThan(1);
  });

  it("lets a surviving defender strike back at every attack (design doc 6.5)", () => {
    const state = placeUnit(duel(), rules, { ownerId: "p1", typeId: "infantry", hex: col(2) }); // u3
    const first = attack(state, "u1", "u2");
    expect(first.events[0]!.damageTaken).not.toBeNull();
    expect(preview(first.state, "u3", "u2").counter).not.toBeNull();
    const second = attack(first.state, "u3", "u2");
    expect(second.events[0]!.damageTaken).not.toBeNull();
  });

  it("removes destroyed units and frees their space", () => {
    const state = duel("........", {}, { currentHp: 1 });
    const { state: after, events } = attack(state);
    expect(events[0]).toMatchObject({ targetDestroyed: true, damageTaken: null });
    expect(after.units.u2).toBeUndefined();
    expect(usedSpace(after, rules, col(3))).toBe(0);
  });
});

describe("autoTarget (design doc 6.4)", () => {
  it("picks the enemy with the lowest effective defense on the hex", () => {
    let state = duel(); // u2: infantry, defense 6
    state = placeUnit(state, rules, { ownerId: "p2", typeId: "artillery", hex: col(3) }); // u3: defense 3
    state = placeUnit(state, rules, { ownerId: "p2", typeId: "tank", hex: col(3) }); // u4: defense 8
    expect(autoTarget(state, rules, "u1", col(3))?.id).toBe("u3");
  });
});
