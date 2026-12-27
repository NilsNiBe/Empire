import type { City } from "./cities";
import { hexDistance, hexesInRange, hexKey, type Hex, type HexKey } from "./hex";
import { getTile } from "./map";
import type { GameRules, GameState } from "./state";

/**
 * Borders: every city claims the land around it, further the more culture it
 * has collected. Where claims overlap, the city whose border reaches further
 * beyond the hex wins, then the one with more culture. Resources belong to
 * whoever owns the land, and nobody founds cities on the land of others.
 */

/** Hexes a city's border lies away from it. */
export function borderRadius(rules: GameRules, city: City): number {
  return rules.cities.borderCulture.filter((culture) => city.culture >= culture).length;
}

/** Culture at which the border grows next, or null at the largest size. */
export function nextBorderCulture(rules: GameRules, city: City): number | null {
  return rules.cities.borderCulture.find((culture) => culture > city.culture) ?? null;
}

type Claim = { readonly city: City; readonly reach: number };

function stronger(a: Claim, b: Claim): boolean {
  if (a.reach !== b.reach) return a.reach > b.reach;
  if (a.city.culture !== b.city.culture) return a.city.culture > b.city.culture;
  return Number(a.city.id.slice(1)) < Number(b.city.id.slice(1));
}

const cache = new WeakMap<GameState["cities"], { readonly rules: GameRules; readonly land: ReadonlyMap<HexKey, City> }>();

/** The city every claimed hex belongs to. */
export function territory(state: GameState, rules: GameRules): ReadonlyMap<HexKey, City> {
  const cached = cache.get(state.cities);
  if (cached && cached.rules === rules) return cached.land;
  const claims = new Map<HexKey, Claim>();
  for (const city of Object.values(state.cities)) {
    const radius = borderRadius(rules, city);
    for (const h of hexesInRange(city.hex, radius)) {
      if (!getTile(state.map, h)) continue;
      const key = hexKey(h);
      const distance = hexDistance(h, city.hex);
      // The ground a city stands on is never lost to a neighbor.
      const claim = { city, reach: distance === 0 ? Infinity : radius - distance };
      const rival = claims.get(key);
      if (!rival || stronger(claim, rival)) claims.set(key, claim);
    }
  }
  const land = new Map([...claims].map(([key, claim]) => [key, claim.city]));
  cache.set(state.cities, { rules, land });
  return land;
}

/** Player who owns the land at `h`, or null where nobody does. */
export function landOwner(state: GameState, rules: GameRules, h: Hex): string | null {
  return territory(state, rules).get(hexKey(h))?.ownerId ?? null;
}
