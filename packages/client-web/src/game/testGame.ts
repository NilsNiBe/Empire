/** Test-only: fixed games for tests, independent of the lots drawn for new games. */
import { hexDistance, hexNeighbors, placeUnit, type GameState, type Hex } from "@empire/engine";
import { settledTwinRivers } from "../../../engine/src/testing";
import { DEFAULT_GAME, newGame, rules, type NewGameOptions } from "./content";

/** Red Ardenians against Blue Valerians. */
export const DUEL: NewGameOptions = {
  ...DEFAULT_GAME,
  seed: 1,
  sides: [
    { controller: "human", civilizationId: "ardenians", color: "Red" },
    { controller: "ai", civilizationId: "valerians", color: "Blue" },
  ],
};

/** The duel on Twin Rivers with two cities on each side: Redhold and Westford against Bluecrest and Eastmere. */
export function settledGame(): GameState {
  const { players } = newGame(DUEL);
  return { ...settledTwinRivers(), players };
}

/** The settled duel with twelve units on each side, their ids alternating between the players. */
export function gameWithArmies(): GameState {
  let state: GameState = { ...settledGame(), units: {}, nextUnitId: 1 };
  const places = (["p1", "p2"] as const).map((ownerId) => {
    const own = Object.values(state.cities).filter((c) => c.ownerId === ownerId);
    const capital = own.find((c) => c.capital)!.hex;
    const second = own.find((c) => !c.capital)!.hex;
    const ring = (h: Hex, to: Hex) => hexNeighbors(h).sort((a, b) => hexDistance(a, to) - hexDistance(b, to));
    const around = ring(capital, second);
    return { ownerId, capital, second, front: around[0]!, flank: around[1]!, rear: around[5]!, outpost: ring(second, capital)[0]! };
  });
  const army = [
    ["infantry", "capital"], ["infantry", "capital"], ["tank", "front"], ["artillery", "front"], ["cavalry", "flank"], ["cavalry", "flank"],
    ["infantry", "outpost"], ["infantry", "outpost"], ["pioneers", "outpost"], ["infantry", "second"], ["infantry", "second"], ["settlers", "rear"],
  ] as const;
  for (const [typeId, place] of army) for (const p of places) state = placeUnit(state, rules, { ownerId: p.ownerId, typeId, hex: p[place] });
  return state;
}
