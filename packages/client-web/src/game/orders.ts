import { autoTarget, checkAttack, hexNeighbors, unitsAt, type GameRules, type GameState, type Hex, type Unit } from "@empire/engine";

/**
 * Enemy unit an attack on `hex` would hit: the hovered/clicked enemy unit if
 * there is one, otherwise the openly shown auto-target (design doc 6.4).
 */
export function attackTargetFor(
  state: GameState,
  rules: GameRules,
  attacker: Unit,
  hex: Hex,
  pointedUnitId: string | null,
): Unit | null {
  const pointed = pointedUnitId ? state.units[pointedUnitId] : undefined;
  if (pointed && pointed.ownerId !== attacker.ownerId) return pointed;
  return autoTarget(state, rules, attacker.id, hex);
}

/** Adjacent hexes with enemies that `attacker` may attack right now. */
export function attackableHexes(state: GameState, rules: GameRules, attacker: Unit): Hex[] {
  return hexNeighbors(attacker.hex).filter((h) =>
    unitsAt(state, h).some((u) => u.ownerId !== attacker.ownerId && checkAttack(state, rules, attacker.id, u.id) === null),
  );
}
