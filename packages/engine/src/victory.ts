import type { GameState } from "./state";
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

export type GameWonEvent = { readonly type: "gameWon"; readonly winnerId: string };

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
    next = { ...next, winnerId };
    events.push({ type: "gameWon", winnerId });
  }
  return { state: next, events };
}
