import type { GameRules } from "./state";
import type { Experience, Unit } from "./units";

/**
 * Battle experience: every fight a unit survives earns points, destroying an
 * enemy earns more. Enough points raise the unit's level, which adds to its
 * attack and defense (combat.ts, experienceBonusPercent).
 */

export type ExperienceRules = {
  /** Points for every fight survived, as attacker or defender. */
  readonly pointsPerFight: number;
  /** Extra points for destroying the other unit. */
  readonly pointsPerKill: number;
  /** Points needed for each level. */
  readonly thresholds: Readonly<Record<Experience, number>>;
};

export type UnitPromotedEvent = {
  readonly type: "unitPromoted";
  readonly unitId: string;
  readonly unitTypeId: string;
  readonly ownerId: string;
  readonly experience: Experience;
};

/** Levels from lowest to highest. */
export const EXPERIENCE_LEVELS: readonly Experience[] = ["recruit", "regular", "veteran", "elite"];

export function levelFor(rules: GameRules, points: number): Experience {
  return [...EXPERIENCE_LEVELS].reverse().find((level) => points >= rules.combat.experience.thresholds[level]) ?? "recruit";
}

/** Points still missing for the next level, or null for elite units. */
export function pointsToNextLevel(rules: GameRules, unit: Unit): number | null {
  const next = EXPERIENCE_LEVELS[EXPERIENCE_LEVELS.indexOf(unit.experience) + 1];
  return next === undefined ? null : rules.combat.experience.thresholds[next] - unit.xp;
}

/** The unit after a survived fight, with an event if it reached a new level. */
export function gainExperience(rules: GameRules, unit: Unit, killed: boolean): { unit: Unit; events: UnitPromotedEvent[] } {
  const { pointsPerFight, pointsPerKill } = rules.combat.experience;
  const xp = unit.xp + pointsPerFight + (killed ? pointsPerKill : 0);
  const experience = levelFor(rules, xp);
  const promoted = { ...unit, xp, experience };
  if (experience === unit.experience) return { unit: promoted, events: [] };
  return {
    unit: promoted,
    events: [{ type: "unitPromoted", unitId: unit.id, unitTypeId: unit.typeId, ownerId: unit.ownerId, experience }],
  };
}
