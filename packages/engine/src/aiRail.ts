import type { Action } from "./actions";
import { enemyWithin, maxBy, minBy, ownCities } from "./aiCommon";
import { cityAt } from "./cities";
import { atWar } from "./diplomacy";
import { hexDistance, hexKey, parseHexKey, type Hex } from "./hex";
import { planRailProject } from "./infrastructure";
import { parseEdgeKey } from "./map";
import { moveTargets } from "./movement";
import { citiesLinkedToCapital, hasRail, railNetwork } from "./rail";
import { brokenEdgesAt, checkRepairRail, checkSabotage, withoutUnit, withTrackBroken } from "./sabotage";
import type { GameRules, GameState } from "./state";
import { getUnitType, type Unit } from "./units";

/** How the computer opponent treats railways: cutting the enemy's, repairing and extending its own. */

/** Units with at least this many movement points go out of their way to cut a line. */
const RAIDER_MOVES = 5;
/** Pioneers repair track up to this far away. */
const REPAIR_RANGE = 8;
/** The AI starts lines it can pay for within a few turns: at most this multiple of its gold. */
const MAX_COST_RATIO = 2;

/** What a player's railway is worth: cities joined to the capital, and depots joined to any city. */
function railValue(state: GameState, playerId: string): number {
  const network = railNetwork(state, playerId);
  const depots = Object.entries(state.depots).filter(([key, owner]) => owner === playerId && network.has(key));
  return citiesLinkedToCapital(state, playerId).length + depots.length;
}

/** How much enemies lose when the track at `h` is torn up. */
function damageDone(state: GameState, me: string, h: Hex): number {
  const broken = withTrackBroken(state, h);
  return state.players
    .filter((p) => atWar(state, p.id, me) && railNetwork(state, p.id).has(hexKey(h)))
    .reduce((sum, p) => sum + railValue(state, p.id) - railValue(broken, p.id), 0);
}

/** Tears up track under the unit, or sends a fast unit to a hex where it still can this turn; only where it cuts something off. */
export function sabotageAction(state: GameState, rules: GameRules, unit: Unit): Action | null {
  const me = unit.ownerId;
  const line = withoutUnit(state, unit.id);
  if (!checkSabotage(state, rules, unit.id) && damageDone(line, me, unit.hex) > 0) return { type: "sabotageRail", unitId: unit.id };
  if (getUnitType(rules.units, unit.typeId).movementPoints < RAIDER_MOVES) return null;
  const spots = moveTargets(state, rules, unit.id).filter(
    ({ hex, cost }) => cost < unit.movesLeft && hasRail(state, hex) && !cityAt(state, hex) && !enemyWithin(state, hex, me, 1),
  );
  const best = maxBy(spots.map((s) => ({ ...s, value: damageDone(line, me, s.hex) })).filter((s) => s.value > 0), (s) => s.value * 100 - s.cost);
  return best ? { type: "moveUnit", unitId: unit.id, to: best.hex } : null;
}

/** Hex where pioneers should repair track next: part of the own lines and not under attack. */
export function repairSite(state: GameState, unit: Unit): Hex | null {
  const broken = Object.keys(state.brokenRails);
  if (broken.length === 0) return null;
  const me = unit.ownerId;
  const restored: GameState = { ...state, brokenRails: {} };
  if (railValue(restored, me) <= railValue(state, me)) return null;
  const network = railNetwork(restored, me);
  const sites = [...new Set(broken.flatMap((edge) => parseEdgeKey(edge).map(hexKey)))]
    .filter((key) => network.has(key))
    .map(parseHexKey)
    .filter((h) => hexDistance(h, unit.hex) <= REPAIR_RANGE && !enemyWithin(state, h, me, 1));
  // Where several torn-up segments meet, one repair mends them all.
  return minBy(sites, (h) => hexDistance(h, unit.hex) * 10 - brokenEdgesAt(state, h).length) ?? null;
}

/** Repairs track where the pioneers stand if that is the place to do it. */
export function repairAction(state: GameState, rules: GameRules, unit: Unit, site: Hex): Action | null {
  return hexDistance(site, unit.hex) === 0 && !checkRepairRail(state, rules, unit.id) ? { type: "repairRail", unitId: unit.id } : null;
}

/** The next line worth building: capital to the city closest to the enemy, then to depots without a line. */
export function railProject(state: GameState, rules: GameRules, gold: number): Action | null {
  const me = state.currentPlayerId;
  const capital = ownCities(state, me).find((c) => c.capital);
  if (!capital) return null;
  const enemyCities = Object.values(state.cities).filter((c) => c.ownerId !== me);
  const toEnemy = (h: Hex) => Math.min(Infinity, ...enemyCities.map((e) => hexDistance(e.hex, h)));
  const front = minBy(
    ownCities(state, me).filter((c) => c !== capital),
    (c) => toEnemy(c.hex),
  );
  const network = railNetwork(state, me);
  const depots = Object.entries(state.depots)
    .filter(([key, owner]) => owner === me && !network.has(key))
    .map(([key]) => key)
    .sort((a, b) => toEnemy(parseHexKey(a)) - toEnemy(parseHexKey(b)) || a.localeCompare(b));
  for (const end of [...(front ? [front.id] : []), ...depots]) {
    const plan = planRailProject(state, rules, capital.id, end);
    if (!("reason" in plan) && plan.goldCost <= gold * MAX_COST_RATIO) return { type: "startRailProject", fromCityId: capital.id, toCityId: end };
  }
  return null;
}
