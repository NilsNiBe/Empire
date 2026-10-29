import { checkAttack, counterDamage, damageRange, effectiveAttack, effectiveDefense, pickOutcome, type AttackRejection } from "./combat";
import type { Hex } from "./hex";
import { planMove, type MovePlan } from "./movement";
import { nextRandom } from "./rng";
import type { GameRules, GameState } from "./state";
import { getUnitType, type Unit } from "./units";

/**
 * Everything a player (or AI) can do is an Action: plain JSON data, so
 * actions can be logged, replayed, sent over a network or used as fixtures
 * for another engine implementation.
 */
export type Action =
  | { readonly type: "moveUnit"; readonly unitId: string; readonly to: Hex }
  | { readonly type: "attack"; readonly attackerId: string; readonly targetId: string }
  | { readonly type: "endTurn" };

/** What happened as a result of an action; plain data for logs and UI messages. */
export type GameEvent = {
  readonly type: "combat";
  readonly attackerId: string;
  readonly targetId: string;
  readonly damageDealt: number;
  /** Null when the target did not strike back. */
  readonly damageTaken: number | null;
  readonly targetDestroyed: boolean;
  readonly attackerDestroyed: boolean;
};

export type ActionRejection =
  | Extract<MovePlan, { ok: false }>
  | AttackRejection
  | { readonly ok: false; readonly reason: "not-your-unit" };

export type ActionResult =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly rejection: ActionRejection };

/** The single entry point for changing game state. Never mutates its input. */
export function applyAction(state: GameState, rules: GameRules, action: Action): ActionResult {
  switch (action.type) {
    case "moveUnit": {
      const unit = state.units[action.unitId];
      if (unit && unit.ownerId !== state.currentPlayerId) return reject({ ok: false, reason: "not-your-unit" });
      const plan = planMove(state, rules, action.unitId, action.to);
      if (!plan.ok) return reject(plan);
      const moved = { ...unit!, hex: action.to, movesLeft: unit!.movesLeft - plan.cost };
      return { ok: true, state: { ...state, units: { ...state.units, [moved.id]: moved } }, events: [] };
    }
    case "attack": {
      const attacker = state.units[action.attackerId];
      if (attacker && attacker.ownerId !== state.currentPlayerId) return reject({ ok: false, reason: "not-your-unit" });
      const rejection = checkAttack(state, rules, action.attackerId, action.targetId);
      if (rejection) return reject(rejection);
      return resolveAttack(state, rules, attacker!, state.units[action.targetId]!);
    }
    case "endTurn":
      return { ok: true, state: endTurn(state, rules), events: [] };
  }
}

function reject(rejection: ActionRejection): ActionResult {
  return { ok: false, rejection };
}

/**
 * Attack, then (if the target survives and has not struck back this turn) one
 * counterattack. Uses the same functions as previewAttack, so the preview
 * always matches the result. The attacker's turn ends.
 */
function resolveAttack(state: GameState, rules: GameRules, attacker: Unit, target: Unit): ActionResult {
  let rng = state.rngState;
  const roll = () => {
    const r = nextRandom(rng);
    rng = r.state;
    return r.value;
  };

  const strike = damageRange(
    rules,
    effectiveAttack(rules, attacker).total,
    effectiveDefense(state, rules, target).total,
    target.currentHp,
  );
  const damageDealt = pickOutcome(strike, roll());
  const targetHp = target.currentHp - damageDealt;

  let damageTaken: number | null = null;
  if (targetHp > 0 && !target.hasCountered) {
    damageTaken = pickOutcome(counterDamage(state, rules, attacker, target, targetHp), roll());
  }
  const attackerHp = attacker.currentHp - (damageTaken ?? 0);

  const units = { ...state.units };
  if (targetHp > 0) {
    units[target.id] = { ...target, currentHp: targetHp, hasCountered: target.hasCountered || damageTaken !== null };
  } else {
    delete units[target.id];
  }
  if (attackerHp > 0) {
    units[attacker.id] = { ...attacker, currentHp: attackerHp, movesLeft: 0 };
  } else {
    delete units[attacker.id];
  }

  const event: GameEvent = {
    type: "combat",
    attackerId: attacker.id,
    targetId: target.id,
    damageDealt,
    damageTaken,
    targetDestroyed: targetHp <= 0,
    attackerDestroyed: attackerHp <= 0,
  };
  return { ok: true, state: { ...state, units, rngState: rng }, events: [event] };
}

/** Passes the turn to the next player, refreshes that player's units and resets counterattacks. */
function endTurn(state: GameState, rules: GameRules): GameState {
  const index = state.players.findIndex((p) => p.id === state.currentPlayerId);
  const nextIndex = (index + 1) % state.players.length;
  const next = state.players[nextIndex]!;

  const units: Record<string, Unit> = {};
  for (const unit of Object.values(state.units)) {
    const movesLeft = unit.ownerId === next.id ? getUnitType(rules.units, unit.typeId).movementPoints : unit.movesLeft;
    units[unit.id] = { ...unit, movesLeft, hasCountered: false };
  }

  return {
    ...state,
    units,
    currentPlayerId: next.id,
    turn: nextIndex === 0 ? state.turn + 1 : state.turn,
  };
}
