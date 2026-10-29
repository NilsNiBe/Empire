import type { ActionRejection } from "@empire/engine";

/** Player-facing explanation of why an action was rejected (design doc 11.2). */
export function describeRejection(rejection: ActionRejection): string {
  switch (rejection.reason) {
    case "unknown-unit":
      return "Unit no longer exists.";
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
      return `Moved too far to attack: needs ${rejection.needed} MP left, has ${rejection.movesLeft}.`;
  }
}
