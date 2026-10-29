import type { Hex } from "./hex";
import { planMove, type MovePlan } from "./movement";
import type { GameRules, GameState } from "./state";

/**
 * Everything a player (or AI) can do is an Action: plain JSON data, so
 * actions can be logged, replayed, sent over a network or used as fixtures
 * for another engine implementation.
 */
export type Action = { readonly type: "moveUnit"; readonly unitId: string; readonly to: Hex };

export type ActionRejection = Extract<MovePlan, { ok: false }>;

export type ActionResult =
  | { readonly ok: true; readonly state: GameState }
  | { readonly ok: false; readonly rejection: ActionRejection };

/** The single entry point for changing game state. Never mutates its input. */
export function applyAction(state: GameState, rules: GameRules, action: Action): ActionResult {
  switch (action.type) {
    case "moveUnit": {
      const plan = planMove(state, rules, action.unitId, action.to);
      if (!plan.ok) return { ok: false, rejection: plan };
      const unit = state.units[action.unitId]!;
      const moved = { ...unit, hex: action.to, movesLeft: unit.movesLeft - plan.cost };
      return { ok: true, state: { ...state, units: { ...state.units, [unit.id]: moved } } };
    }
  }
}
