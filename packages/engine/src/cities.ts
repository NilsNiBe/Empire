import { hexEquals, hexKey, type Hex } from "./hex";
import { getTile } from "./map";
import type { GameState } from "./state";
import { RuleError } from "./units";

/** Terrain id of city tiles; movement and defense of a city come from this terrain (design doc 3.2). */
export const CITY_TERRAIN_ID = "city";

/** A city as part of the game state: its owner changes during play, so it lives here and not in the map. */
export type City = {
  readonly id: string;
  readonly name: string;
  readonly ownerId: string;
  readonly hex: Hex;
  /** A player's capital; capturing it will be the first victory condition (design doc 10.8). */
  readonly capital: boolean;
};

export type CityCapturedEvent = {
  readonly type: "cityCaptured";
  readonly cityId: string;
  readonly previousOwnerId: string;
  readonly newOwnerId: string;
};

export function cityAt(state: GameState, h: Hex): City | undefined {
  return Object.values(state.cities).find((c) => hexEquals(c.hex, h));
}

/** Adds a city, e.g. for scenario setup. Throws RuleError for invalid placements. */
export function addCity(state: GameState, city: City): GameState {
  if (state.cities[city.id]) throw new RuleError(`Duplicate city "${city.id}"`);
  if (!state.players.some((p) => p.id === city.ownerId)) throw new RuleError(`Unknown player "${city.ownerId}"`);
  if (getTile(state.map, city.hex)?.terrainId !== CITY_TERRAIN_ID) {
    throw new RuleError(`City "${city.id}" at ${hexKey(city.hex)} is not on a city tile`);
  }
  if (cityAt(state, city.hex)) throw new RuleError(`Two cities at ${hexKey(city.hex)}`);
  if (city.capital && Object.values(state.cities).some((c) => c.capital && c.ownerId === city.ownerId)) {
    throw new RuleError(`Player "${city.ownerId}" already has a capital`);
  }
  return { ...state, cities: { ...state.cities, [city.id]: city } };
}

/** Every city tile of the map needs a city object, so the map and the city list cannot drift apart. */
export function checkCityTiles(state: GameState): void {
  for (const tile of state.map.tiles) {
    if (tile.terrainId === CITY_TERRAIN_ID && !cityAt(state, tile.hex)) {
      throw new RuleError(`City tile ${hexKey(tile.hex)} has no city`);
    }
  }
}

/**
 * Capture by movement (design doc 6.5): a player whose units end a move in an
 * enemy city takes it over. Enemy defenders always block the move, so the city
 * is empty of them at this point.
 */
export function captureCity(
  state: GameState,
  playerId: string,
  h: Hex,
): { readonly state: GameState; readonly events: readonly CityCapturedEvent[] } {
  const city = cityAt(state, h);
  if (!city || city.ownerId === playerId) return { state, events: [] };
  const event: CityCapturedEvent = {
    type: "cityCaptured",
    cityId: city.id,
    previousOwnerId: city.ownerId,
    newOwnerId: playerId,
  };
  return { state: { ...state, cities: { ...state.cities, [city.id]: { ...city, ownerId: playerId } } }, events: [event] };
}
