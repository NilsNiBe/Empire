import { strength } from "./aiCommon";
import type { GameRules, GameState } from "./state";
import { cultureTotal } from "./victory";

/** How the players stood at the end of a round; kept for the review after the game. */

export type PlayerRecord = {
  readonly cities: number;
  readonly citizens: number;
  /** Fighting value of all units (as in the diplomacy panel). */
  readonly army: number;
  readonly culture: number;
  readonly technologies: number;
  readonly gold: number;
};

export type TurnRecord = { readonly turn: number; readonly players: Readonly<Record<string, PlayerRecord>> };

export function recordTurn(state: GameState, rules: GameRules): GameState {
  const players = Object.fromEntries(
    state.players.map((p) => {
      const cities = Object.values(state.cities).filter((c) => c.ownerId === p.id);
      const record: PlayerRecord = {
        cities: cities.length,
        citizens: cities.reduce((sum, c) => sum + c.population, 0),
        army: Math.round(strength(state, rules, p.id)),
        culture: cultureTotal(state, p.id),
        technologies: state.research[p.id]?.known.length ?? 0,
        gold: state.treasury[p.id] ?? 0,
      };
      return [p.id, record];
    }),
  );
  return { ...state, history: [...(state.history ?? []), { turn: state.turn, players }] };
}
