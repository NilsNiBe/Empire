import type { GameState, Hex } from "@empire/engine";

/** What the player has selected. UI state only; never part of GameState. */
export type Selection = { readonly kind: "unit"; readonly unitId: string } | { readonly kind: "hex"; readonly hex: Hex } | null;

export function selectedHex(state: GameState, selection: Selection): Hex | null {
  if (!selection) return null;
  if (selection.kind === "hex") return selection.hex;
  return state.units[selection.unitId]?.hex ?? null;
}
