import type { Effect } from "./effects";
import type { GameRules, GameState } from "./state";
import { RuleError } from "./units";

/**
 * Difficulty: named bonuses or penalties for players run by the computer
 * (packages/data/difficulty.json). They work like every other effect and never
 * change what the AI knows or how it decides.
 */

export type DifficultyLevel = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Effects every AI player gets. */
  readonly aiEffects: readonly Effect[];
};

export type DifficultyRules = { readonly default: string; readonly levels: readonly DifficultyLevel[] };

export function getDifficulty(rules: GameRules, id: string): DifficultyLevel | undefined {
  return rules.difficulty.levels.find((d) => d.id === id);
}

export function setDifficulty(state: GameState, rules: GameRules, id: string): GameState {
  if (!getDifficulty(rules, id)) throw new RuleError(`Unknown difficulty "${id}"`);
  return { ...state, difficulty: id };
}
