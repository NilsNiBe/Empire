import type { GameRules, GameState } from "./state";
import { getUnitType } from "./units";

/**
 * Military victory (design doc 10.8): a player who has neither a city nor
 * settlers to found one is defeated, and the last player standing wins. Whoever
 * loses the capital governs from the largest city left, at the price of unrest there.
 */

export type PlayerDefeatedEvent = {
  readonly type: "playerDefeated";
  readonly playerId: string;
  /** Player whose action caused the defeat. */
  readonly byPlayerId: string;
};

export type CapitalMovedEvent = { readonly type: "capitalMoved"; readonly playerId: string; readonly cityId: string };

/** Conquest (last player standing), science (victory technology) or culture (culture points). */
export type VictoryCondition = "conquest" | "science" | "culture";

export type GameWonEvent = { readonly type: "gameWon"; readonly winnerId: string; readonly condition: VictoryCondition };

export function isDefeated(state: GameState, playerId: string): boolean {
  return state.defeatedPlayerIds.includes(playerId);
}

/** Whether the player holds a city or can still found one. */
function hasFuture(state: GameState, rules: GameRules, playerId: string): boolean {
  return (
    Object.values(state.cities).some((c) => c.ownerId === playerId) ||
    Object.values(state.units).some((u) => u.ownerId === playerId && getUnitType(rules.units, u.typeId).foundsCity)
  );
}

/** Gives every player who lost the capital a new one: the largest city, then the one with most culture. */
function moveCapitals(state: GameState, rules: GameRules, capitalsLost: readonly string[]): { readonly state: GameState; readonly events: readonly CapitalMovedEvent[] } {
  let next = state;
  const events: CapitalMovedEvent[] = [];
  for (const playerId of capitalsLost) {
    const own = Object.values(next.cities).filter((c) => c.ownerId === playerId);
    if (own.length === 0 || own.some((c) => c.capital)) continue;
    const seat = own.sort((a, b) => b.population - a.population || b.culture - a.culture || Number(a.id.slice(1)) - Number(b.id.slice(1)))[0]!;
    const loyalty = Math.max(0, seat.loyalty - rules.stability.loyaltyLostWithCapital);
    next = { ...next, cities: { ...next.cities, [seat.id]: { ...seat, capital: true, provinceSeat: false, loyalty } } };
    events.push({ type: "capitalMoved", playerId, cityId: seat.id });
  }
  return { state: next, events };
}

/**
 * Applies the results of an action by `actingPlayerId` that turned `before` into `state`.
 * `capitalsLost` are the players whose capital that action captured. Losing the last city
 * defeats a player (never having had one, as in test setups, does not); their units are removed.
 */
export function applyVictoryRules(
  rules: GameRules,
  before: GameState,
  state: GameState,
  actingPlayerId: string,
  capitalsLost: readonly string[],
): { readonly state: GameState; readonly events: readonly (PlayerDefeatedEvent | CapitalMovedEvent | GameWonEvent)[] } {
  const moved = moveCapitals(state, rules, capitalsLost);
  const events: (PlayerDefeatedEvent | CapitalMovedEvent | GameWonEvent)[] = [...moved.events];
  let next = moved.state;
  for (const player of state.players) {
    if (player.id === actingPlayerId || isDefeated(next, player.id)) continue;
    if (!hasFuture(before, rules, player.id) || hasFuture(next, rules, player.id)) continue;
    const units = Object.fromEntries(Object.entries(next.units).filter(([, u]) => u.ownerId !== player.id));
    next = { ...next, units, defeatedPlayerIds: [...next.defeatedPlayerIds, player.id] };
    events.push({ type: "playerDefeated", playerId: player.id, byPlayerId: actingPlayerId });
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
