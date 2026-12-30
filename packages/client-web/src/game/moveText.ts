import { getResource, getTechnology, type ActionRejection } from "@empire/engine";
import { rules } from "./content";

const techName = (techId: string) => getTechnology(rules, techId)?.name ?? techId;
export const resourceName = (id: string) => getResource(rules, id)?.name ?? id;

/**
 * Player-facing explanation of why an action was rejected (design doc 11.2).
 * `unitName` resolves unit ids for group rejections that name a blocking unit.
 */
export function describeRejection(rejection: ActionRejection, unitName: (unitId: string) => string = (id) => id): string {
  switch (rejection.reason) {
    case "unknown-unit":
      return "Unit no longer exists.";
    case "game-over":
      return "The game is over.";
    case "not-your-unit":
      return "This unit belongs to another player.";
    case "off-map":
      return "Outside the map.";
    case "same-hex":
      return "The unit is already here.";
    case "unreachable":
      return "No path: enemy units block every route.";
    case "too-far":
      return `Too far: needs ${rejection.cost} MP, ${rejection.movesLeft} left.`;
    case "enemy-occupied":
      return "Enemy units hold this hex.";
    case "no-space":
      return `Not enough space: needs ${rejection.needed}, ${rejection.free} free.`;
    case "not-enemy":
      return "Cannot attack your own units.";
    case "not-adjacent":
      return "Target is not adjacent.";
    case "cannot-attack":
      return "This unit cannot attack.";
    case "not-enough-moves":
      return "No movement points left to attack.";
    case "empty-group":
      return "No units selected.";
    case "mixed-owners":
      return "Units of different players cannot move together.";
    case "units-blocked":
      return rejection.blocked.map((b) => `${unitName(b.unitId)}: ${describeRejection(b.problem, unitName)}`).join(" ");
    case "unknown-city":
      return "City no longer exists.";
    case "not-your-city":
      return "This city belongs to another player.";
    case "unknown-unit-type":
      return `Unknown unit type "${rejection.unitTypeId}".`;
    case "cannot-found":
      return "Only settlers can found cities.";
    case "invalid-name":
      return "The city needs a name.";
    case "already-city":
      return "There is already a city here.";
    case "too-close-to-city":
      return `Too close to another city: keep at least ${rejection.minDistance} hexes apart.`;
    case "tech-missing":
      return `Needs the technology ${techName(rejection.techId)}.`;
    case "obsolete":
      return "Outdated: your cities build its successor instead.";
    case "no-upgrade":
      return "There is no better unit you could turn it into yet.";
    case "upgrade-in-city":
      return "Units are upgraded in your own cities.";
    case "unknown-tech":
      return `Unknown technology "${rejection.techId}".`;
    case "already-known":
      return "This technology is already known.";
    case "prerequisites-missing":
      return `Research ${rejection.missing.map(techName).join(", ")} first.`;
    case "cannot-bombard":
      return "This unit has no ranged attack.";
    case "out-of-range":
      return `Out of range: ${rejection.distance} hexes, range ${rejection.range}.`;
    case "moved-this-turn":
      return "Only possible before the unit moves this turn.";
    case "not-visible":
      return "No unit or city of yours sees the target.";
    case "no-line-of-sight":
      return "No line of sight: mountains block the shot.";
    case "cannot-fortify":
      return "Only pioneers can build fortifications.";
    case "max-fortification":
      return "This hex is fully fortified.";
    case "not-holding":
      return "The unit is not holding its position.";
    case "already-holding":
      return "The unit is already holding position.";
    case "not-fortified":
      return "There is no fortification to shell.";
    case "no-enemy":
      return "No enemy units on this hex.";
    case "no-attackers":
      return "None of the selected units can strike this hex.";
    case "cannot-build-depot":
      return "Only pioneers can build supply depots.";
    case "depot-exists":
      return "There is already a depot here.";
    case "not-on-rail":
      return "The unit is not on a railway.";
    case "rail-not-yours":
      return "This track is not connected to any of your cities.";
    case "cannot-sabotage":
      return "Only fighting units can destroy track.";
    case "cannot-repair-rail":
      return "Only pioneers can repair track.";
    case "no-track":
      return "There is no track here.";
    case "track-in-city":
      return "Track inside a city cannot be destroyed.";
    case "track-intact":
      return "The track here is intact.";
    case "rail-unreachable":
      return "No connected track leads there.";
    case "rail-capacity":
      return `Rail capacity exhausted: needs ${rejection.needed}, ${rejection.left} left this turn.`;
    case "nothing-to-buy":
      return "The city is not building anything that could be bought.";
    case "foreign-land":
      return "This land belongs to another player. Found cities on free land or inside your own borders.";
    case "needs-base":
      return rejection.buildingId === "airfield"
        ? "Aircraft can only land in own cities with an airfield."
        : "Ships can only enter own cities with a harbor.";
    case "building-missing":
      return "The city lacks the building for this.";
    case "not-coastal":
      return "The city does not lie on the sea.";
    case "on-water":
      return "Not possible on the water.";
    case "needs-ship":
      return "Land units need a ship with room to cross water.";
    case "ship-full":
      return `No room aboard: needs ${rejection.needed}, ${rejection.free} free.`;
    case "cannot-board":
      return "Only land units travel aboard ships.";
    case "already-aboard":
      return "This unit is aboard already.";
    case "not-aboard":
      return "This unit is not aboard a ship in a harbor.";
    case "target-aboard":
      return "The target is aboard a ship: attack the ship.";
    case "at-sea":
      return "Land units cannot fight while they are at sea.";
    case "target-at-sea":
      return "The target is at sea: only ships, artillery and aircraft reach it.";
    case "target-on-land":
      return "The target is on land: only ships with long-range guns reach it.";
    case "cannot-use-rail":
      return "Ships and aircraft do not travel by rail.";
    case "city-too-small":
      return `The city needs ${rejection.needed} citizens for this: one leaves with the settlers.`;
    case "already-seat":
      return "This city is already a province seat.";
    case "capital-is-seat":
      return "The capital is always an administrative center.";
    case "not-enough-gold":
      return `Not enough gold: costs ${rejection.cost}, you have ${rejection.gold}.`;
    case "same-city":
      return "Choose two different cities.";
    case "no-route":
      return "No route: enemy units block every way.";
    case "already-connected":
      return "These cities are already connected by rail.";
    case "too-many-projects":
      return `At most ${rejection.max} projects can run at the same time.`;
    case "unknown-project":
      return "This project no longer exists.";
    case "resource-missing":
      return `Missing resources: ${rejection.missing.map(resourceName).join(", ")}.`;
    case "unknown-government":
      return "Unknown government.";
    case "already-adopted":
      return "This government is already in place.";
    case "wonder-built":
      return "This wonder has already been built.";
    case "building-exists":
      return "This building already stands in the city.";
    case "at-peace":
      return "You are at peace with this player.";
    case "unknown-player":
      return "This player is no longer in the game.";
    case "same-player":
      return "That is you.";
    case "already-at-peace":
      return "You are already at peace.";
    case "already-at-war":
      return "You are already at war.";
    case "needs-peace":
      return "Only possible in peacetime.";
    case "already-partners":
      return "You are already research partners.";
    case "no-proposal":
      return "There is no such proposal.";
    case "proposal-pending":
      return "This proposal is still waiting for an answer.";
    case "peace-too-recent":
      return `The peace is too recent: wait ${rejection.turnsLeft} more ${rejection.turnsLeft === 1 ? "turn" : "turns"}.`;
    case "refused-recently":
      return `This offer was turned down recently: wait ${rejection.turnsLeft} more ${rejection.turnsLeft === 1 ? "turn" : "turns"}.`;
    case "group-no-space":
      return `Not enough space for the group: needs ${rejection.needed}, ${rejection.free} free.`;
  }
}
