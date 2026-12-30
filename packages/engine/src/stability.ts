import { buildingBonus } from "./buildings";
import { hasNoCity, type City } from "./cities";
import { treasury } from "./economy";
import { effectTotal } from "./effects";
import { hexDistance, hexEquals } from "./hex";
import { luxuryCount } from "./resources";
import type { GameRules, GameState } from "./state";
import { getUnitType } from "./units";

/**
 * Stability, culture and loyalty (design doc 10.4, 10.5). Stability is a
 * visible sum of named parts; problems grow through warning levels with
 * gradual effects instead of sudden riots. Captured cities start with low
 * loyalty that grows every turn. A city in crisis with low loyalty announces
 * its separation for several turns before it returns to its original owner;
 * a garrison prevents the separation itself.
 */

export type StabilityLevel = {
  /** E.g. content, unrest, protest, crisis; the lowest level counts as crisis. */
  readonly id: string;
  /** Lowest stability of this level. */
  readonly from: number;
  readonly productionPercent: number;
  readonly incomePercent: number;
};

export type StabilityRules = {
  readonly base: number;
  readonly capitalBonus: number;
  readonly garrisonBonus: number;
  readonly distanceFreeHexes: number;
  readonly distancePenaltyPerHex: number;
  readonly loyaltyPenaltyDivisor: number;
  readonly debtPenalty: number;
  readonly culturePerTurn: number;
  readonly capitalCulturePerTurn: number;
  readonly culturePerStabilityPoint: number;
  readonly maxCultureBonus: number;
  readonly loyaltyAfterCapture: number;
  /** Loyalty the new capital loses when the old one has been captured (victory.ts). */
  readonly loyaltyLostWithCapital: number;
  readonly loyaltyGainPerTurn: number;
  /** From the highest level down. */
  readonly levels: readonly StabilityLevel[];
  readonly revoltAfterCrisisTurns: number;
  readonly revoltBelowLoyalty: number;
};

export type StabilitySource =
  | "effects"
  | "buildings"
  | "base"
  | "capital"
  | "garrison"
  | "distance"
  | "loyalty"
  | "debt"
  | "culture"
  | "luxury"
  | "technology";
export type StabilityPart = { readonly source: StabilitySource; readonly amount: number };

export type Stability = {
  readonly parts: readonly StabilityPart[];
  /** Sum of the parts, clamped to 0..100. */
  readonly value: number;
  readonly level: StabilityLevel;
};

export type CityLifeEvent =
  | { readonly type: "separationWarning"; readonly cityId: string; readonly crisisTurns: number; readonly of: number }
  | { readonly type: "cityRevolted"; readonly cityId: string; readonly fromPlayerId: string; readonly toPlayerId: string };

function levelFor(rules: GameRules, value: number): StabilityLevel {
  return rules.stability.levels.find((l) => value >= l.from) ?? rules.stability.levels[rules.stability.levels.length - 1]!;
}

export function isCrisis(rules: GameRules, level: StabilityLevel): boolean {
  return level === rules.stability.levels[rules.stability.levels.length - 1];
}

export function cityStability(state: GameState, rules: GameRules, city: City): Stability {
  const s = rules.stability;
  const parts: StabilityPart[] = [{ source: "base", amount: s.base }];
  if (city.capital) parts.push({ source: "capital", amount: s.capitalBonus });
  const garrisoned = Object.values(state.units).some(
    (u) => u.ownerId === city.ownerId && hexEquals(u.hex, city.hex) && getUnitType(rules.units, u.typeId).attack > 0,
  );
  if (garrisoned) parts.push({ source: "garrison", amount: s.garrisonBonus });
  const centers = Object.values(state.cities).filter((c) => c.ownerId === city.ownerId && (c.capital || c.provinceSeat));
  const distance = centers.length === 0 ? 0 : Math.min(...centers.map((c) => hexDistance(c.hex, city.hex)));
  const far = Math.max(0, distance - s.distanceFreeHexes);
  if (far > 0) parts.push({ source: "distance", amount: -far * s.distancePenaltyPerHex });
  const disloyal = Math.floor((100 - city.loyalty) / s.loyaltyPenaltyDivisor);
  if (disloyal > 0) parts.push({ source: "loyalty", amount: -disloyal });
  if (treasury(state, city.ownerId) < 0) parts.push({ source: "debt", amount: -s.debtPenalty });
  const culture = Math.min(s.maxCultureBonus, Math.floor(city.culture / s.culturePerStabilityPoint));
  if (culture > 0) parts.push({ source: "culture", amount: culture });
  const luxuries = luxuryCount(state, rules, city.ownerId);
  if (luxuries > 0) parts.push({ source: "luxury", amount: luxuries * rules.resources.luxuryStabilityBonus });
  const built = buildingBonus(rules, city, "stability");
  if (built > 0) parts.push({ source: "buildings", amount: built });
  const bonus = effectTotal(state, rules, city.ownerId, "stability");
  if (bonus !== 0) parts.push({ source: "effects", amount: bonus });
  const value = Math.max(0, Math.min(100, parts.reduce((sum, p) => sum + p.amount, 0)));
  return { parts, value, level: levelFor(rules, value) };
}

/**
 * Start of the owner's turn: culture grows, loyalty recovers, and crisis turns
 * are counted. A city in crisis long enough, and not loyal to its owner, goes
 * back to its original owner if that player is still in the game.
 */
export function runCityLife(state: GameState, rules: GameRules, playerId: string): { state: GameState; events: CityLifeEvent[] } {
  const s = rules.stability;
  const events: CityLifeEvent[] = [];
  let next = state;
  const own = Object.values(state.cities)
    .filter((c) => c.ownerId === playerId)
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const city of own) {
    const stability = cityStability(next, rules, city);
    const crisisTurns = isCrisis(rules, stability.level) ? city.crisisTurns + 1 : 0;
    const wonders = Object.values(next.wonders).filter((w) => w.cityId === city.id).length;
    let updated: City = {
      ...city,
      culture:
        city.culture +
        (city.capital ? s.capitalCulturePerTurn : s.culturePerTurn) +
        wonders * rules.wonders.wonderCulturePerTurn +
        buildingBonus(rules, city, "culture"),
      loyalty: Math.min(100, city.loyalty + s.loyaltyGainPerTurn),
      crisisTurns,
    };
    const separatist =
      crisisTurns > 0 &&
      city.loyalty < s.revoltBelowLoyalty &&
      city.originalOwnerId !== playerId &&
      !next.defeatedPlayerIds.includes(city.originalOwnerId);
    if (separatist && crisisTurns >= s.revoltAfterCrisisTurns && !stability.parts.some((p) => p.source === "garrison")) {
      updated = { ...updated, ownerId: city.originalOwnerId, capital: hasNoCity(next, city.originalOwnerId), loyalty: 100, crisisTurns: 0, producing: null, progress: 0, governor: false, provinceSeat: false };
      events.push({ type: "cityRevolted", cityId: city.id, fromPlayerId: playerId, toPlayerId: city.originalOwnerId });
    } else if (separatist) {
      events.push({ type: "separationWarning", cityId: city.id, crisisTurns, of: s.revoltAfterCrisisTurns });
    }
    next = { ...next, cities: { ...next.cities, [city.id]: updated } };
  }
  return { state: next, events };
}
