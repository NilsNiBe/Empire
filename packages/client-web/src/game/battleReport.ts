import {
  counterKind,
  damageRange,
  effectiveAttack,
  effectiveDefense,
  fortificationLevel,
  gainExperience,
  getTile,
  getUnitType,
  interceptorFor,
  type CombatEvent,
  type CombatValue,
  type DamageRange,
  type Factor,
  type GameEvent,
  type GameRules,
  type GameState,
  type StrikeKind,
  type Unit,
} from "@empire/engine";
import { terrainById } from "./content";
import { className } from "./unitFacts";

/**
 * Explains a fight step by step, before it happens (forecast) or afterwards
 * (with the damage that was rolled). All numbers come from the engine's own
 * combat functions, so the explanation always matches the result.
 */

/** One blow: the attack itself or the counterattack. */
export type Blow = {
  readonly kind: StrikeKind;
  readonly striker: Unit;
  readonly target: Unit;
  readonly attack: CombatValue;
  readonly defense: CombatValue;
  readonly damage: DamageRange;
  /** Damage that was rolled; null in a forecast. */
  readonly rolled: number | null;
};

export type BattleReport = {
  /** The game right before the fight. */
  readonly state: GameState;
  readonly strike: Blow;
  /** In a forecast: the counterattack after the most likely damage. */
  readonly counter: Blow | null;
  /** Forecast only: least and most damage to the attacker over everything that may happen. */
  readonly counterRange?: { readonly min: number; readonly max: number };
  /** Why there is no counterattack. */
  readonly noCounter: "destroyed" | "out-of-reach" | null;
};

function blow(state: GameState, rules: GameRules, striker: Unit, target: Unit, kind: StrikeKind, rolled: number | null, airborne = false): Blow {
  const attack = effectiveAttack(rules, striker, target, striker.currentHp, kind);
  const defense = effectiveDefense(state, rules, target, target.currentHp, airborne);
  return { kind, striker, target, attack, defense, damage: damageRange(rules, attack.total, defense.total, target.currentHp), rolled };
}

/** Outcomes with the same damage put together (they are cut at the target's HP), lowest damage first. */
export function outcomes(damage: DamageRange): { readonly damage: number; readonly chancePercent: number }[] {
  const chances = new Map<number, number>();
  for (const o of damage.outcomes) chances.set(o.damage, (chances.get(o.damage) ?? 0) + o.chancePercent);
  return [...chances].map(([value, chancePercent]) => ({ damage: value, chancePercent })).sort((a, b) => a.damage - b.damage);
}

export function likeliestDamage(damage: DamageRange): number {
  return outcomes(damage).reduce((best, o) => (o.chancePercent > best.chancePercent ? o : best)).damage;
}

export function averageDamage(damage: DamageRange): number {
  return damage.outcomes.reduce((sum, o) => sum + (o.damage * o.chancePercent) / 100, 0);
}

/** What would happen if `attackerId` struck `targetId` now. */
export function forecast(state: GameState, rules: GameRules, attackerId: string, targetId: string, kind: StrikeKind): BattleReport {
  const attacker = state.units[attackerId]!;
  const target = state.units[targetId]!;
  const strike = blow(state, rules, attacker, target, kind, null);
  const fighter = interceptorFor(state, rules, attacker, target);
  if (fighter) {
    const counter = blow(state, rules, fighter, attacker, "melee", null, true);
    return { state, strike, counter, counterRange: { min: counter.damage.min, max: counter.damage.max }, noCounter: null };
  }
  const back = counterKind(rules, attacker, target, kind);
  const hpLeft = target.currentHp - likeliestDamage(strike.damage);
  if (back === null) return { state, strike, counter: null, noCounter: "out-of-reach" };
  const answer = (hp: number) => blow(state, rules, { ...target, currentHp: hp }, attacker, back, null);
  const cases = strike.damage.outcomes.map((o) => {
    const hp = target.currentHp - o.damage;
    return hp > 0 ? answer(hp).damage : { min: 0, max: 0 };
  });
  const counterRange = { min: Math.min(...cases.map((c) => c.min)), max: Math.max(...cases.map((c) => c.max)) };
  if (hpLeft <= 0) return { state, strike, counter: null, counterRange, noCounter: "destroyed" };
  return { state, strike, counter: answer(hpLeft), counterRange, noCounter: null };
}

/** The game after one fight, as far as later fights of the same joint attack depend on it. */
function afterFight(state: GameState, rules: GameRules, event: CombatEvent): GameState {
  const units = { ...state.units };
  const settle = (unit: Unit, damage: number, killed: boolean) => {
    const currentHp = unit.currentHp - damage;
    if (currentHp <= 0) delete units[unit.id];
    else units[unit.id] = gainExperience(rules, { ...unit, currentHp }, killed).unit;
  };
  const fighter = event.interceptorId ? state.units[event.interceptorId] : undefined;
  settle(state.units[event.targetId]!, event.damageDealt, !fighter && event.attackerDestroyed);
  if (fighter) settle(fighter, 0, event.attackerDestroyed);
  settle({ ...state.units[event.attackerId]!, movesLeft: 0, holding: false }, event.damageTaken ?? 0, event.targetDestroyed);
  return { ...state, units };
}

/** One report per fight in `events`, in order; `before` is the game before the whole action. */
export function battleReports(before: GameState, rules: GameRules, events: readonly GameEvent[]): BattleReport[] {
  const reports: BattleReport[] = [];
  let state = before;
  for (const event of events) {
    if (event.type !== "combat") continue;
    const attacker = state.units[event.attackerId];
    const target = state.units[event.targetId];
    if (!attacker || !target) break;
    const strike = blow(state, rules, attacker, target, event.kind, event.damageDealt);
    const back = counterKind(rules, attacker, target, event.kind);
    const survivor = { ...target, currentHp: target.currentHp - event.damageDealt };
    const fighter = event.interceptorId ? state.units[event.interceptorId] : undefined;
    const counter =
      event.damageTaken === null
        ? null
        : fighter
          ? blow(state, rules, fighter, attacker, "melee", event.damageTaken, true)
          : back !== null
            ? blow(state, rules, survivor, attacker, back, event.damageTaken)
            : null;
    reports.push({ state, strike, counter, noCounter: counter ? null : event.targetDestroyed ? "destroyed" : "out-of-reach" });
    state = afterFight(state, rules, event);
  }
  return reports;
}

export type Modifier = { readonly label: string; readonly percent: number };

/** The factors that matter (everything but ×1), in plain words with their bonus or penalty. */
export function modifiers(state: GameState, rules: GameRules, value: CombatValue, unit: Unit, opponent: Unit): Modifier[] {
  const type = getUnitType(rules.units, unit.typeId);
  const label = (factor: Factor): string => {
    switch (factor.kind) {
      case "strength":
        return `wounded (${unit.currentHp}/${type.maxHp} HP${factor.multiplier <= rules.combat.minStrengthFactor ? ", the most it can lose" : ""})`;
      case "experience":
        return `${unit.experience} unit`;
      case "terrain":
        return terrainById[getTile(state.map, unit.hex)?.terrainId ?? ""]?.name.toLowerCase() ?? "terrain";
      case "fortification":
        return `fortification level ${fortificationLevel(state, unit.hex)}`;
      case "embarked":
        return "at sea";
      case "walls":
        return "city walls";
      case "position":
        return "holding position";
      case "supply":
        return unit.supply === "none" ? "cut off from supply" : "short of supply";
      case "targetClass":
        return `against ${className(getUnitType(rules.units, opponent.typeId).targetClass)}`;
    }
  };
  return value.factors
    .filter((f) => Math.abs(f.multiplier - 1) > 0.001)
    .map((f) => ({ label: label(f), percent: Math.round((f.multiplier - 1) * 100) }));
}

export type Verdict = { readonly tone: "good" | "even" | "bad"; readonly text: string };

/** A one-line judgment of a forecast from the attacker's point of view. */
export function verdict(report: BattleReport): Verdict {
  const { strike, counter, counterRange } = report;
  const kill = strike.damage.outcomes.filter((o) => o.damage >= strike.target.currentHp).reduce((sum, o) => sum + o.chancePercent, 0);
  if (kill === 100) return { tone: "good", text: "Destroys the target for certain" };
  if (counterRange && counterRange.max >= strike.striker.currentHp) return { tone: "bad", text: "Your unit could be destroyed" };
  if (kill >= 50) return { tone: "good", text: "Will probably destroy the target" };
  const dealt = averageDamage(strike.damage);
  const taken = counter ? averageDamage(counter.damage) : 0;
  if (taken === 0 && dealt > 0) return { tone: "good", text: "The target cannot strike back" };
  if (dealt >= taken * 1.4) return { tone: "good", text: "In your favor" };
  if (dealt >= taken * 0.8) return { tone: "even", text: "An even exchange" };
  return { tone: "bad", text: "You lose more than you gain" };
}
