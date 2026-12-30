import type { Hex } from "./hex";
import type { SupplyStatus } from "./supply";

export type UnitType = {
  readonly id: string;
  readonly name: string;
  /** Target class for attack modifiers (design doc 6.4), e.g. infantry, armor. */
  readonly targetClass: string;
  /** Internal space points occupied in a hex. Never depends on HP. */
  readonly spaceCost: number;
  readonly maxHp: number;
  readonly attack: number;
  readonly defense: number;
  /** Present only for units that can fire at range (e.g. artillery). */
  readonly rangedAttack?: number;
  /** Attack range in hexes; 1 means adjacent only. */
  readonly range: number;
  readonly movementPoints: number;
  /** Hexes the unit sees around itself (vision.ts). */
  readonly sight: number;
  readonly supplyCost: number;
  /** Production points a city needs to build one unit. */
  readonly productionCost: number;
  /** Strategic resources the owner needs to build this type (resources.ts). */
  readonly requiresResources?: readonly string[];
  /** Only this civilization may build the type (civics.ts). */
  readonly uniqueTo?: string;
  /** The type that takes its place in a later age (upgrade.ts). */
  readonly upgradesTo?: string;
  /** Pioneers: can build field fortifications. */
  readonly canFortify?: boolean;
  /** Pioneers: can build supply depots. */
  readonly canBuildDepot?: boolean;
  /** Pioneers: can repair torn-up railways. */
  readonly canRepairRail?: boolean;
  /** "land" (when missing), "sea" or "air" (domain.ts). */
  readonly domain?: string;
  /** Building a city needs to produce the unit and to be its base. */
  readonly needsBuilding?: string;
  /** Ships: space points of land units they can carry (transport.ts). */
  readonly transportCapacity?: number;
  /** Fighters: strike at enemy aircraft that attack within their range. */
  readonly intercepts?: boolean;
  /** Citizens the city gives up when the unit is finished (settlers); the last citizen always stays. */
  readonly populationCost?: number;
  /** Settlers: can found a city and is used up doing so. */
  readonly foundsCity?: boolean;
};

export type UnitRules = {
  /** Space points available in every land hex. */
  readonly hexCapacity: number;
  readonly unitTypes: readonly UnitType[];
};

export type Experience = "recruit" | "regular" | "veteran" | "elite";

/**
 * A unit instance. Static stats (max HP, space cost, attack, ...) are looked
 * up from its UnitType so they have a single source of truth.
 */
export type Unit = {
  readonly id: string;
  readonly ownerId: string;
  readonly typeId: string;
  readonly hex: Hex;
  readonly currentHp: number;
  /** Movement points left this turn. */
  readonly movesLeft: number;
  readonly experience: Experience;
  /** Experience points from fights (experience.ts); they set the level above. */
  readonly xp: number;
  /** Holding position (design doc 5.2): defense bonus until the unit moves or attacks. */
  readonly holding: boolean;
  /** Standing order to hold: the unit takes up its position again every turn until it is moved or released. */
  readonly guard?: boolean;
  /** Id of the ship that carries this land unit (transport.ts). */
  readonly aboard?: string;
  /** Supply status for this round (supply.ts), updated at the end of every round. */
  readonly supply: SupplyStatus;
};

export class RuleError extends Error {
  override name = "RuleError";
}

export function getUnitType(rules: UnitRules, typeId: string): UnitType {
  const type = rules.unitTypes.find((t) => t.id === typeId);
  if (!type) throw new RuleError(`Unknown unit type "${typeId}"`);
  return type;
}

/** Returns a list of problems; empty when the rules are consistent. */
export function validateUnitRules(rules: UnitRules): string[] {
  const problems: string[] = [];
  if (!(rules.hexCapacity > 0)) problems.push("hexCapacity must be positive");
  const seen = new Set<string>();
  for (const t of rules.unitTypes) {
    if (seen.has(t.id)) problems.push(`Duplicate unit type "${t.id}"`);
    seen.add(t.id);
    if (!(t.spaceCost > 0)) problems.push(`${t.id}: spaceCost must be positive`);
    if (t.spaceCost > rules.hexCapacity) problems.push(`${t.id}: spaceCost exceeds hexCapacity`);
    if (!(t.maxHp > 0)) problems.push(`${t.id}: maxHp must be positive`);
    if (!(t.range >= 1)) problems.push(`${t.id}: range must be at least 1`);
    if (!(t.movementPoints >= 0)) problems.push(`${t.id}: movementPoints must not be negative`);
    if (!(t.productionCost > 0)) problems.push(`${t.id}: productionCost must be positive`);
    if (t.upgradesTo && !rules.unitTypes.some((o) => o.id === t.upgradesTo)) problems.push(`${t.id}: unknown successor "${t.upgradesTo}"`);
  }
  return problems;
}
