import {
  autoTarget,
  checkAttack,
  checkBombard,
  getUnitType,
  hexDistance,
  hexesInRange,
  hexNeighbors,
  isCargo,
  previewAttack,
  previewBombard,
  unitsAt,
  type Action,
  type AttackPreview,
  type AttackRejection,
  type BombardRejection,
  type GameRules,
  type GameState,
  type Hex,
  type StrikeKind,
  type Unit,
} from "@empire/engine";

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
  // Passengers cannot be hit, their ship can.
  if (pointed && pointed.ownerId !== attacker.ownerId) return isCargo(state, rules, pointed) ? (state.units[pointed.aboard!] ?? null) : pointed;
  return autoTarget(state, rules, attacker.id, hex);
}

export type Strike = { readonly target: Unit; readonly kind: StrikeKind };

/**
 * What a right-click on an enemy hex does: units with a ranged attack bombard
 * whenever they may (and always beyond melee distance, so a rejection explains
 * why they cannot fire); everything else attacks in melee.
 */
export function strikeFor(
  state: GameState,
  rules: GameRules,
  attacker: Unit,
  hex: Hex,
  pointedUnitId: string | null,
): Strike | null {
  const target = attackTargetFor(state, rules, attacker, hex, pointedUnitId);
  if (!target) return null;
  const ranged = getUnitType(rules.units, attacker.typeId).rangedAttack !== undefined;
  const useRanged = ranged && (hexDistance(attacker.hex, hex) > 1 || checkBombard(state, rules, attacker.id, target.id) === null);
  return { target, kind: useRanged ? "ranged" : "melee" };
}

export function previewStrike(
  state: GameState,
  rules: GameRules,
  attacker: Unit,
  strike: Strike,
): AttackPreview | AttackRejection | BombardRejection {
  return strike.kind === "ranged"
    ? previewBombard(state, rules, attacker.id, strike.target.id)
    : previewAttack(state, rules, attacker.id, strike.target.id);
}

export function strikeAction(attacker: Unit, strike: Strike): Action {
  return strike.kind === "ranged"
    ? { type: "bombard", attackerId: attacker.id, targetId: strike.target.id }
    : { type: "attack", attackerId: attacker.id, targetId: strike.target.id };
}

/** Hexes with enemies that `attacker` may attack or bombard right now. */
export function attackableHexes(state: GameState, rules: GameRules, attacker: Unit): Hex[] {
  const type = getUnitType(rules.units, attacker.typeId);
  const candidates = type.rangedAttack ? hexesInRange(attacker.hex, type.range) : hexNeighbors(attacker.hex);
  return candidates.filter((h) =>
    unitsAt(state, h).some(
      (u) =>
        u.ownerId !== attacker.ownerId &&
        (checkAttack(state, rules, attacker.id, u.id) === null || checkBombard(state, rules, attacker.id, u.id) === null),
    ),
  );
}
