import type { GameState, Hex, Unit } from "@empire/engine";

/**
 * What the player has selected. UI state only; never part of GameState.
 * A unit selection with several ids is a command group (design doc 4.2);
 * `focusId` is the unit whose details and hex are shown.
 */
export type Selection =
  | { readonly kind: "units"; readonly unitIds: readonly string[]; readonly focusId: string }
  | { readonly kind: "hex"; readonly hex: Hex }
  | null;

export function selectUnit(unitId: string): Selection {
  return { kind: "units", unitIds: [unitId], focusId: unitId };
}

/** Selected units that still exist (destroyed units drop out automatically). */
export function selectedUnits(state: GameState, selection: Selection): Unit[] {
  if (selection?.kind !== "units") return [];
  return selection.unitIds.map((id) => state.units[id]).filter((u): u is Unit => u !== undefined);
}

export function selectedHex(state: GameState, selection: Selection): Hex | null {
  if (!selection) return null;
  if (selection.kind === "hex") return selection.hex;
  const units = selectedUnits(state, selection);
  return (state.units[selection.focusId] ?? units[0])?.hex ?? null;
}

/** Shift-click: adds the unit to the group, or removes it if already selected. */
export function toggleUnit(selection: Selection, unitId: string): Selection {
  if (selection?.kind !== "units") return selectUnit(unitId);
  if (!selection.unitIds.includes(unitId)) {
    return { kind: "units", unitIds: [...selection.unitIds, unitId], focusId: unitId };
  }
  const unitIds = selection.unitIds.filter((id) => id !== unitId);
  if (unitIds.length === 0) return null;
  const focusId = selection.focusId === unitId ? unitIds[unitIds.length - 1]! : selection.focusId;
  return { kind: "units", unitIds, focusId };
}

/** Adds several units (e.g. all units of a hex); with `extend` false the selection is replaced. */
export function addUnits(selection: Selection, unitIds: readonly string[], extend: boolean): Selection {
  const base = extend && selection?.kind === "units" ? selection.unitIds : [];
  const merged = [...base, ...unitIds.filter((id) => !base.includes(id))];
  if (merged.length === 0) return selection;
  return { kind: "units", unitIds: merged, focusId: unitIds[0] ?? merged[0]! };
}
