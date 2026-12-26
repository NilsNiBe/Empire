import { applyAction, offsetToHex, placeUnit, previewAttack, type GameState } from "@empire/engine";
import { describe, expect, it } from "vitest";
import { averageDamage, battleReports, forecast, modifiers, outcomes, verdict } from "./battleReport";
import { DEFAULT_GAME, newGame, rules } from "./content";

const at = (col: number, row: number) => offsetToHex({ col, row });

/** Two empty plains hexes of Twin Rivers next to each other, with the given units. */
function field(red: [string, number?][], blue: [string, number?][], seed = 1): GameState {
  let state: GameState = { ...newGame({ ...DEFAULT_GAME, seed }), units: {} };
  for (const [typeId, currentHp] of red) state = placeUnit(state, rules, { ownerId: "p1", typeId, hex: at(4, 3), ...(currentHp ? { currentHp } : {}) });
  for (const [typeId, currentHp] of blue) state = placeUnit(state, rules, { ownerId: "p2", typeId, hex: at(5, 3), ...(currentHp ? { currentHp } : {}) });
  return state;
}
const ids = (state: GameState, owner: string) => Object.values(state.units).filter((u) => u.ownerId === owner).map((u) => u.id);

describe("forecast", () => {
  it("shows both blows and their modifiers in plain words", () => {
    const state = field([["infantry", 7]], [["tank"]]);
    const [a, b] = [ids(state, "p1")[0]!, ids(state, "p2")[0]!];
    const report = forecast(state, rules, a, b, "melee");
    expect(modifiers(state, rules, report.strike.attack, report.strike.striker, report.strike.target)).toEqual([
      { label: "wounded (7/10 HP)", percent: -30 },
      { label: "against armor", percent: -30 },
    ]);
    expect(report.counter?.striker.id).toBe(b);
    // The counterattack comes from a tank already weakened by the likeliest damage.
    expect(report.counter!.striker.currentHp).toBeLessThan(12);
    expect(verdict(report).tone).toBe("bad");
  });

  it("covers every possible loss of the attacker, as the engine does", () => {
    for (const hp of [2, 3, 4, 6, 9, 12]) {
      const state = field([["infantry"]], [["tank", hp]]);
      const [a, b] = [ids(state, "p1")[0]!, ids(state, "p2")[0]!];
      const engine = previewAttack(state, rules, a, b);
      if (!("counter" in engine)) throw new Error("rejected");
      const { counterRange } = forecast(state, rules, a, b, "melee");
      // The engine leaves out the cases without a counterattack; here they count as no loss.
      expect(counterRange!.max).toBe(engine.counter?.max ?? 0);
      expect(counterRange!.min).toBe(engine.destroyChancePercent > 0 ? 0 : engine.counter!.min);
    }
  });

  it("puts equal outcomes together and knows a certain kill", () => {
    const state = field([["tank"]], [["infantry", 1]]);
    const report = forecast(state, rules, ids(state, "p1")[0]!, ids(state, "p2")[0]!, "melee");
    expect(outcomes(report.strike.damage)).toEqual([{ damage: 1, chancePercent: 100 }]);
    expect(report).toMatchObject({ counter: null, noCounter: "destroyed" });
    expect(verdict(report)).toMatchObject({ tone: "good" });
    expect(averageDamage(report.strike.damage)).toBe(1);
  });
});

describe("battle reports", () => {
  it("explain every fight of a joint attack with exactly the damage that was dealt", () => {
    // Many seeds, so that all dice results and destroyed units occur.
    for (let seed = 1; seed <= 60; seed++) {
      const state = field([["infantry"], ["artillery"], ["tank"]], [["infantry"], ["cavalry", 4]], seed);
      const result = applyAction(state, rules, { type: "groupAttack", unitIds: ids(state, "p1"), hex: at(5, 3) });
      if (!result.ok) throw new Error(result.rejection.reason);
      const fights = result.events.flatMap((e) => (e.type === "combat" ? [e] : []));
      const reports = battleReports(state, rules, result.events);
      expect(reports).toHaveLength(fights.length);
      reports.forEach((report, i) => {
        expect(report.strike.rolled).toBe(fights[i]!.damageDealt);
        expect(outcomes(report.strike.damage).map((o) => o.damage)).toContain(report.strike.rolled);
        expect(report.counter?.rolled ?? null).toBe(fights[i]!.damageTaken);
        if (report.counter) expect(outcomes(report.counter.damage).map((o) => o.damage)).toContain(report.counter.rolled);
      });
    }
  });
});
