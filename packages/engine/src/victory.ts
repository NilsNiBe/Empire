import type { GameRules, GameState } from "./state";
import type { Unit } from "./units";

/**
 * Simplified military victory for the prototype (design doc 10.8): a player who
 * loses their capital, or who has neither cities nor units left, is defeated.
 * The last player standing wins.
 */

export type PlayerDefeatedEvent = {
  readonly type: "playerDefeated";
  readonly playerId: string;
  /** Player whose action caused the defeat; receives the remaining cities. */
  readonly byPlayerId: string;
  readonly cause: "capital-lost" | "eliminated";
};

/** Conquest (last player standing), science (victory technology) or culture (culture points). */
export type VictoryCondition = "conquest" | "science" | "culture";

export type GameWonEvent = { readonly type: "gameWon"; readonly winnerId: string; readonly condition: VictoryCondition };

export function isDefeated(state: GameState, playerId: string): boolean {
  return state.defeatedPlayerIds.includes(playerId);
}

function ownsSomething(state: GameState, playerId: string): boolean {
  return (
    Object.values(state.cities).some((c) => c.ownerId === playerId) ||
    Object.values(state.units).some((u) => u.ownerId === playerId)
  );
}

/**
 * Applies defeats after an action by `actingPlayerId` that turned `before` into
 * `state`. `capitalsLost` are the players whose capital that action captured.
 * Losing the last city and unit also defeats a player (not having had any, as in
 * test setups, does not). A defeated player's units are removed and their
 * other cities go to the acting player.
 */
export function applyVictoryRules(
  rules: GameRules,
  before: GameState,
  state: GameState,
  actingPlayerId: string,
  capitalsLost: readonly string[],
): { readonly state: GameState; readonly events: readonly (PlayerDefeatedEvent | GameWonEvent)[] } {
  const events: (PlayerDefeatedEvent | GameWonEvent)[] = [];
  let next = state;
  for (const player of state.players) {
    if (player.id === actingPlayerId || isDefeated(next, player.id)) continue;
    const eliminated = ownsSomething(before, player.id) && !ownsSomething(next, player.id);
    const cause = capitalsLost.includes(player.id) ? "capital-lost" : eliminated ? "eliminated" : null;
    if (!cause) continue;

    const units: Record<string, Unit> = {};
    for (const unit of Object.values(next.units)) if (unit.ownerId !== player.id) units[unit.id] = unit;
    const cities = Object.fromEntries(
      Object.values(next.cities).map((c) => [
        c.id,
        c.ownerId === player.id
          ? { ...c, ownerId: actingPlayerId, capital: false, provinceSeat: false, governor: false, producing: null, progress: 0 }
          : c,
      ]),
    );
    next = { ...next, units, cities, defeatedPlayerIds: [...next.defeatedPlayerIds, player.id] };
    events.push({ type: "playerDefeated", playerId: player.id, byPlayerId: actingPlayerId, cause });
  }

  const standing = next.players.filter((p) => !isDefeated(next, p.id));
  if (next.winnerId === null && standing.length === 1) {
    const winnerId = standing[0]!.id;
    next = { ...next, winnerId, victoryCondition: "conquest" };
    events.push({ type: "gameWon", winnerId, condition: "conquest" });
  }
  // Peaceful victories (design doc 10.8), checked in player order.
  for (const player of standing) {
    if (next.winnerId !== null) break;
    const condition = peacefulVictory(next, rules, player.id);
    if (condition) {
      next = { ...next, winnerId: player.id, victoryCondition: condition };
      events.push({ type: "gameWon", winnerId: player.id, condition });
    }
  }
  return { state: next, events };
}

export function cultureTotal(state: GameState, playerId: string): number {
  return Object.values(state.cities)
    .filter((c) => c.ownerId === playerId)
    .reduce((sum, c) => sum + c.culture, 0);
}

function peacefulVictory(state: GameState, rules: GameRules, playerId: string): VictoryCondition | null {
  if (state.research[playerId]?.known.includes(rules.diplomacy.scienceVictoryTech)) return "science";
  if (cultureTotal(state, playerId) >= rules.diplomacy.cultureVictoryPoints) return "culture";
  return null;
}
