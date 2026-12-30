import { buildingBonus } from "./buildings";
import { isUnitForCivilization } from "./civics";
import { effectTotal, type Effect } from "./effects";
import { getUnitType } from "./units";
import { successorOf } from "./upgrade";
import type { GameRules, GameState } from "./state";

/** A technology from packages/data/technologies.json. */
export type Technology = {
  readonly id: string;
  readonly name: string;
  /** 1-based index into TechnologyRules.epochs. */
  readonly epoch: number;
  /** Research points needed. */
  readonly cost: number;
  /** Technologies that must be known first. */
  readonly requires: readonly string[];
  /** Unit types that can only be built once this technology is known. */
  readonly unlocks: readonly string[];
  /** Permanent bonuses for the player who knows it (effects.ts). */
  readonly effects?: readonly Effect[];
};

export type TechnologyRules = {
  /** Names of the historical epochs, in order. */
  readonly epochs: readonly string[];
  readonly technologies: readonly Technology[];
};

/** A player's first technology of a new age. */
export type EpochReachedEvent = { readonly type: "epochReached"; readonly playerId: string; readonly epoch: number };

/** The latest epoch a player has reached through research (1 at the start). */
export function playerEpoch(state: GameState, rules: GameRules, playerId: string): number {
  const known = researchOf(state, playerId).known;
  return Math.max(1, ...rules.technologies.technologies.filter((t) => known.includes(t.id)).map((t) => t.epoch));
}

/** Research status of one player. */
export type PlayerResearch = {
  readonly known: readonly string[];
  /** Technology being researched, or null. */
  readonly current: string | null;
  /** Collected research points; kept when switching and also collected while idle. */
  readonly progress: number;
  /** Technology to work towards; its missing prerequisites are researched one after the other. */
  readonly goal?: string;
};

export type TechResearchedEvent = { readonly type: "techResearched"; readonly playerId: string; readonly techId: string };

export type ResearchRejection =
  | { readonly ok: false; readonly reason: "unknown-tech" | "already-known"; readonly techId: string }
  | { readonly ok: false; readonly reason: "prerequisites-missing"; readonly techId: string; readonly missing: readonly string[] };

const NO_RESEARCH: PlayerResearch = { known: [], current: null, progress: 0 };

export function getTechnology(rules: GameRules, techId: string): Technology | undefined {
  return rules.technologies.technologies.find((t) => t.id === techId);
}

export function researchOf(state: GameState, playerId: string): PlayerResearch {
  return state.research[playerId] ?? NO_RESEARCH;
}

export function knowsTech(state: GameState, playerId: string, techId: string): boolean {
  return researchOf(state, playerId).known.includes(techId);
}

/** Technology needed to build `unitTypeId`, or null if it is available from the start. */
export function requiredTech(rules: GameRules, unitTypeId: string): Technology | null {
  return rules.technologies.technologies.find((t) => t.unlocks.includes(unitTypeId)) ?? null;
}

/** Technology known, the right civilization, and nothing better of the same kind available (upgrade.ts). */
export function canBuildUnit(state: GameState, rules: GameRules, playerId: string, unitTypeId: string): boolean {
  if (!isUnitForCivilization(state, playerId, getUnitType(rules.units, unitTypeId).uniqueTo)) return false;
  const tech = requiredTech(rules, unitTypeId);
  return (tech === null || knowsTech(state, playerId, tech.id)) && successorOf(state, rules, playerId, unitTypeId) === null;
}

/** Research points a player collects per turn: every owned city adds the base value, capitals and libraries more. */
export function researchPerTurn(state: GameState, rules: GameRules, playerId: string): number {
  const bonus = effectTotal(state, rules, playerId, "cityResearch");
  return Object.values(state.cities)
    .filter((c) => c.ownerId === playerId)
    .reduce((sum, c) => sum + rules.cities.baseResearch + (c.capital ? rules.cities.capitalResearch : 0) + bonus + buildingBonus(rules, c, "research"), 0);
}

/** Technologies the player could start now: not known, all prerequisites known. */
export function availableTechs(state: GameState, rules: GameRules, playerId: string): Technology[] {
  return rules.technologies.technologies.filter(
    (t) => !knowsTech(state, playerId, t.id) && t.requires.every((r) => knowsTech(state, playerId, r)),
  );
}

/** Everything a player still has to research to know `techId`, that technology included. */
export function missingTechs(state: GameState, rules: GameRules, playerId: string, techId: string): Technology[] {
  const missing = new Set<Technology>();
  const visit = (id: string) => {
    const tech = getTechnology(rules, id);
    if (!tech || knowsTech(state, playerId, id) || missing.has(tech)) return;
    missing.add(tech);
    tech.requires.forEach(visit);
  };
  visit(techId);
  return [...missing];
}

export function checkSetResearch(state: GameState, rules: GameRules, techId: string | null): ResearchRejection | null {
  if (techId === null) return null;
  const tech = getTechnology(rules, techId);
  if (!tech) return { ok: false, reason: "unknown-tech", techId };
  const playerId = state.currentPlayerId;
  if (knowsTech(state, playerId, techId)) return { ok: false, reason: "already-known", techId };
  const missing = tech.requires.filter((r) => !knowsTech(state, playerId, r));
  if (missing.length > 0) return { ok: false, reason: "prerequisites-missing", techId, missing };
  return null;
}

/** Researches exactly this technology next; a goal set before is given up. */
export function setResearch(state: GameState, techId: string | null): GameState {
  const playerId = state.currentPlayerId;
  const { goal: _dropped, ...research } = researchOf(state, playerId);
  return { ...state, research: { ...state.research, [playerId]: { ...research, current: techId } } };
}

/** Technologies still needed for `techId`, in the order a goal researches them: always the cheapest possible step. */
export function researchPath(state: GameState, rules: GameRules, playerId: string, techId: string): Technology[] {
  const open = missingTechs(state, rules, playerId, techId);
  const known = new Set(researchOf(state, playerId).known);
  const path: Technology[] = [];
  while (open.length > 0) {
    const ready = open.filter((t) => t.requires.every((r) => known.has(r)));
    const next = ready.sort((a, b) => a.cost - b.cost)[0];
    if (!next) break;
    path.push(next);
    known.add(next.id);
    open.splice(open.indexOf(next), 1);
  }
  return path;
}

export function checkSetResearchGoal(state: GameState, rules: GameRules, techId: string): ResearchRejection | null {
  if (!getTechnology(rules, techId)) return { ok: false, reason: "unknown-tech", techId };
  return knowsTech(state, state.currentPlayerId, techId) ? { ok: false, reason: "already-known", techId } : null;
}

/** Works towards `techId`; what is being researched now goes on if it lies on the way. */
export function setResearchGoal(state: GameState, rules: GameRules, techId: string): GameState {
  const playerId = state.currentPlayerId;
  const research = researchOf(state, playerId);
  const path = researchPath(state, rules, playerId, techId);
  const current = path.some((t) => t.id === research.current) ? research.current : (path[0]?.id ?? null);
  return { ...state, research: { ...state.research, [playerId]: { ...research, current, goal: techId } } };
}

/** Turns until the current technology is known, counting this turn's research; null when idle or without research. */
export function turnsToResearch(state: GameState, rules: GameRules, playerId: string): number | null {
  const research = researchOf(state, playerId);
  const tech = research.current ? getTechnology(rules, research.current) : undefined;
  const perTurn = researchPerTurn(state, rules, playerId);
  if (!tech || perTurn <= 0) return null;
  return Math.max(1, Math.ceil((tech.cost - research.progress) / perTurn));
}

/** Research at the start of a player's turn; completes at most one technology. */
export function runResearch(
  state: GameState,
  rules: GameRules,
  playerId: string,
): { readonly state: GameState; readonly events: readonly (TechResearchedEvent | EpochReachedEvent)[] } {
  const research = researchOf(state, playerId);
  const epoch = playerEpoch(state, rules, playerId);
  let next: PlayerResearch = { ...research, progress: research.progress + researchPerTurn(state, rules, playerId) };
  const events: (TechResearchedEvent | EpochReachedEvent)[] = [];
  const tech = next.current ? getTechnology(rules, next.current) : undefined;
  if (tech && next.progress >= tech.cost) {
    const { goal, ...done } = { ...next, known: [...next.known, tech.id], current: null, progress: next.progress - tech.cost };
    next = done;
    if (goal !== undefined && goal !== tech.id) {
      const after = { ...state, research: { ...state.research, [playerId]: done } };
      const step = researchPath(after, rules, playerId, goal)[0];
      if (step) next = { ...done, current: step.id, goal };
    }
    events.push({ type: "techResearched", playerId, techId: tech.id });
    if (tech.epoch > epoch) events.push({ type: "epochReached", playerId, epoch: tech.epoch });
  }
  return { state: { ...state, research: { ...state.research, [playerId]: next } }, events };
}

/** Returns a list of problems; empty when the technology data is consistent. */
export function validateTechnologyRules(rules: GameRules): string[] {
  const problems: string[] = [];
  const ids = new Set(rules.technologies.technologies.map((t) => t.id));
  const unlocked = new Set<string>();
  for (const tech of rules.technologies.technologies) {
    if (!(tech.cost > 0)) problems.push(`${tech.id}: cost must be positive`);
    if (!(tech.epoch >= 1 && tech.epoch <= rules.technologies.epochs.length)) problems.push(`${tech.id}: unknown epoch ${tech.epoch}`);
    for (const r of tech.requires) if (!ids.has(r)) problems.push(`${tech.id}: unknown prerequisite "${r}"`);
    for (const u of tech.unlocks) {
      if (!rules.units.unitTypes.some((t) => t.id === u)) problems.push(`${tech.id}: unknown unit type "${u}"`);
      if (unlocked.has(u)) problems.push(`${u} is unlocked by more than one technology`);
      unlocked.add(u);
    }
  }
  return problems;
}
