import type { Hex } from "./hex";
import { planMove, type MovePlan } from "./movement";
import type { GameRules, GameState } from "./state";
import { getUnitType, type Unit } from "./units";

/**
 * Everything a player (or AI) can do is an Action: plain JSON data, so
 * actions can be logged, replayed, sent over a network or used as fixtures
 * for another engine implementation.
 */
export type Action =
  | { readonly type: "moveUnit"; readonly unitId: string; readonly to: Hex }
  | { readonly type: "endTurn" };

export type ActionRejection = Extract<MovePlan, { ok: false }> | { readonly ok: false; readonly reason: "not-your-unit" };

export type ActionResult =
  | { readonly ok: true; readonly state: GameState }
  | { readonly ok: false; readonly rejection: ActionRejection };

/** The single entry point for changing game state. Never mutates its input. */
export function applyAction(state: GameState, rules: GameRules, action: Action): ActionResult {
  switch (action.type) {
    case "moveUnit": {
      const unit = state.units[action.unitId];
      if (unit && unit.ownerId !== state.currentPlayerId) {
        return { ok: false, rejection: { ok: false, reason: "not-your-unit" } };
      }
      const plan = planMove(state, rules, action.unitId, action.to);
      if (!plan.ok) return { ok: false, rejection: plan };
      const moved = { ...unit!, hex: action.to, movesLeft: unit!.movesLeft - plan.cost };
      return { ok: true, state: { ...state, units: { ...state.units, [moved.id]: moved } } };
    }
    case "endTurn":
      return { ok: true, state: endTurn(state, rules) };
  }
}

/** Passes the turn to the next player and refreshes that player's units. */
function endTurn(state: GameState, rules: GameRules): GameState {
  const index = state.players.findIndex((p) => p.id === state.currentPlayerId);
  const nextIndex = (index + 1) % state.players.length;
  const next = state.players[nextIndex]!;

  const units: Record<string, Unit> = {};
  for (const unit of Object.values(state.units)) {
    units[unit.id] =
      unit.ownerId === next.id ? { ...unit, movesLeft: getUnitType(rules.units, unit.typeId).movementPoints } : unit;
  }

  return {
    ...state,
    units,
    currentPlayerId: next.id,
    turn: nextIndex === 0 ? state.turn + 1 : state.turn,
  };
}
