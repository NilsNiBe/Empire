import { getUnitType, isUnitForCivilization, type GameEvent, type GameRules, type GameState, type UnitType } from "@empire/engine";

/** The ages of humanity as the player lives through them; their order and names come from technologies.json. */

/** What changes with each age, in the order of the rules. */
const STORIES: readonly string[] = [
  "Your people settle down and light the first fires.",
  "Bronze and writing turn villages into cities. Trade, walls and disciplined troops follow.",
  "Castles and knights rule the land, guilds and monasteries keep its knowledge.",
  "Gunpowder ends the time of the knights. Printed books carry new ideas from city to city.",
  "Steam and steel: factories smoke, and railways join your cities.",
  "Engines and electric light. Tanks roll, aircraft take off, and radio waves cross the front.",
  "Computers and nuclear power open the way to the stars.",
];

export function ageName(rules: GameRules, epoch: number): string {
  return rules.technologies.epochs[epoch - 1] ?? `Age ${epoch}`;
}

export function ageStory(epoch: number): string {
  return STORIES[epoch - 1] ?? "";
}

export type NewAge = { readonly playerId: string; readonly epoch: number };

/** The new age to announce to whoever sits at this screen: a human's, online only the own one. */
export function newAgeFor(events: readonly GameEvent[], state: GameState, localId: string | null): NewAge | null {
  for (const e of events) {
    if (e.type !== "epochReached") continue;
    const human = state.players.find((p) => p.id === e.playerId)?.controller !== "ai";
    if (human && (localId === null || localId === e.playerId)) return { playerId: e.playerId, epoch: e.epoch };
  }
  return null;
}

/** What the technologies of an age offer a player: units, buildings and wonders. */
export function ageOffers(state: GameState, rules: GameRules, playerId: string, epoch: number): { readonly units: readonly UnitType[]; readonly buildings: readonly { readonly id: string; readonly name: string }[]; readonly wonders: readonly { readonly id: string; readonly name: string }[] } {
  const techs = rules.technologies.technologies.filter((t) => t.epoch === epoch);
  const ids = new Set(techs.map((t) => t.id));
  return {
    units: techs.flatMap((t) => t.unlocks.map((id) => getUnitType(rules.units, id))).filter((u) => isUnitForCivilization(state, playerId, u.uniqueTo)),
    buildings: rules.buildings.buildings.filter((b) => b.requires && ids.has(b.requires)),
    wonders: rules.wonders.wonders.filter((w) => w.requires && ids.has(w.requires)),
  };
}
