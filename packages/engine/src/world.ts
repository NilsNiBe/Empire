import type { Effect } from "./effects";
import { nextRandom } from "./rng";
import type { GameRules, GameState } from "./state";
import { playerEpoch } from "./technology";

/**
 * Climate and historical events (design doc 13, phase 5). Both affect every
 * player alike through effects (effects.ts). Seasons follow the turn counter;
 * events are drawn at the end of each round with the game's random generator,
 * so replays and golden scenarios stay deterministic.
 */

export type Season = { readonly id: string; readonly name: string; readonly effects: readonly Effect[] };

export type ClimateRules = {
  /** Turns per season. */
  readonly seasonLength: number;
  readonly seasons: readonly Season[];
};

export type HistoricalEvent = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Chance per round while it has not happened yet. */
  readonly chancePercent: number;
  readonly durationTurns: number;
  /** Only once some player has reached this age. */
  readonly fromEpoch?: number;
  readonly effects: readonly Effect[];
};

export type EventRules = { readonly events: readonly HistoricalEvent[] };

export type ActiveEvent = { readonly id: string; readonly untilTurn: number };

export type WorldEvent = { readonly type: "historicalEvent"; readonly eventId: string; readonly untilTurn: number };

export function currentSeason(state: GameState, rules: GameRules): Season {
  const seasons = rules.climate.seasons;
  return seasons[Math.floor((state.turn - 1) / rules.climate.seasonLength) % seasons.length]!;
}

export function getHistoricalEvent(rules: GameRules, id: string): HistoricalEvent | undefined {
  return rules.events.events.find((e) => e.id === id);
}

/** Events in force this turn. */
export function activeEvents(state: GameState, rules: GameRules): HistoricalEvent[] {
  return state.activeEvents
    .filter((a) => a.untilTurn >= state.turn)
    .map((a) => getHistoricalEvent(rules, a.id))
    .filter((e): e is HistoricalEvent => e !== undefined);
}

/**
 * End of a round (`turn` is the new turn): expired events end, and every event
 * that has not happened yet gets one roll; at most one new event starts.
 */
export function rollEvents(state: GameState, rules: GameRules, turn: number): { state: GameState; events: WorldEvent[] } {
  let rng = state.rngState;
  const ongoing = state.activeEvents.filter((a) => a.untilTurn >= turn);
  const happened = new Set(state.pastEventIds);
  const epoch = Math.max(...state.players.map((p) => playerEpoch(state, rules, p.id)));
  for (const event of rules.events.events) {
    if (happened.has(event.id) || epoch < (event.fromEpoch ?? 1)) continue;
    const roll = nextRandom(rng);
    rng = roll.state;
    if (roll.value * 100 < event.chancePercent) {
      const untilTurn = turn + event.durationTurns - 1;
      return {
        state: {
          ...state,
          rngState: rng,
          activeEvents: [...ongoing, { id: event.id, untilTurn }],
          pastEventIds: [...state.pastEventIds, event.id],
        },
        events: [{ type: "historicalEvent", eventId: event.id, untilTurn }],
      };
    }
  }
  return { state: { ...state, rngState: rng, activeEvents: ongoing }, events: [] };
}
