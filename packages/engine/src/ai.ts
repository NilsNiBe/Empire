import type { Action } from "./actions";
import {
  enemyWithin,
  isCitySite,
  maxBy,
  militaryAt,
  minBy,
  needsGarrison,
  needsSea,
  onOpenSea,
  ownCities,
  SETTLE_RANGE,
  strength,
  strengthNear,
  unitStrength,
} from "./aiCommon";
import { railProject, repairAction, repairSite, sabotageAction } from "./aiRail";
import { buyAction, GOLD_RESERVE, productionAction, upgradeAction } from "./aiProduction";
import { checkFoundCity, cityAt, suggestCityName } from "./cities";
import {
  autoTarget,
  checkAttack,
  checkBombard,
  counterDamage,
  counterKind,
  damageRange,
  interceptDamage,
  interceptorFor,
  effectiveAttack,
  effectiveDefense,
  type DamageRange,
  type StrikeKind,
} from "./combat";
import { distanceField } from "./distance";
import { domainOf, isWater, moveMode, unitDomain } from "./domain";
import { hexDistance, hexEquals, hexesInRange, hexKey, hexNeighbors, type Hex } from "./hex";
import { checkFortify, checkHold, checkShell, fortificationLevel, maxFortificationLevel } from "./fortification";
import { playerBudget, treasury } from "./economy";
import { checkSetGovernment, governmentChangeCost, governmentOf, isUnitForCivilization, type Government } from "./civics";
import { atWar, checkDeclareWar, checkPropose, relation } from "./diplomacy";
import { rememberedUnits, UNKNOWN_TERRAIN_ID } from "./knowledge";
import { getTile } from "./map";
import { railTargets } from "./rail";
import { checkBuildDepot, supplyReport } from "./supply";
import { crossingAction, ferryAction, landingAction, makeRoom } from "./aiSea";
import { moveTargets, needsShip } from "./movement";
import { cargoOf, isCargo } from "./transport";
import { unitsAt, type GameRules, type GameState } from "./state";
import { availableTechs, canBuildUnit, knowsTech, missingTechs, researchOf, type Technology } from "./technology";
import { getUnitType, type Unit, type UnitType } from "./units";
import { canSee, viewForPlayer } from "./vision";

export { chooseProduction } from "./aiProduction";

/**
 * Computer opponent (design doc 13, phase 1). Pure and deterministic: it
 * returns the next action for the player to move, ending with endTurn. It plays
 * under the fog of war like a human: units it does not see are not considered.
 * Only public knowledge comes from the full state: overall army strength and
 * whether the own deposits, rails and projects are usable. Callers apply actions one at a time, so the AI always
 * reacts to combat results. Every action other than endTurn uses up movement,
 * a unit or an idle slot, so a turn always ends.
 *
 * Priorities: diplomacy, research, production (aiProduction.ts), gold, then per unit: found cities, pioneers
 * fortify the most exposed city, attack or bombard with good odds, shell enemy
 * fortifications, take undefended cities, garrisons and artillery in firing
 * position hold, reinforce empty cities, advance on the nearest enemy city.
 */
export function nextAiAction(state: GameState, rules: GameRules): Action {
  const view = viewForPlayer(state, rules, state.currentPlayerId);
  return (
    diplomacyAction(state, rules) ??
    researchAction(view, rules) ??
    productionAction(view, rules, state) ??
    economyAction(view, rules, state) ??
    unitAction(view, rules, state) ?? { type: "endTurn" }
  );
}

/** Rough value of an effect every city of a player gets, and of what else a technology brings. */
const EFFECT_VALUE: Readonly<Record<string, number>> = {
  cityProduction: 3, cityResearch: 3, cityIncome: 2, cityFood: 2.5, stability: 0.3, healing: 1, supplyRange: 1, adminStep: 0.7, sight: 0.5, railCapacity: 0.2,
};
const BUILDING_VALUE = 3;
const WONDER_VALUE = 1;
const GOVERNMENT_VALUE = 1.5;
/** Weight of these peaceful gains against fighting value (squared), growing with the ages like the armies do. */
const PEACEFUL_WEIGHT = 6;
/** Units no stronger than what the player can build already count for little. */
const NO_PROGRESS = 0.25;

/**
 * Aims for the technology worth most for the research still needed, prerequisites included, and studies
 * the cheapest step on the way there: stronger units, but also buildings, wonders, governments and bonuses.
 */
function researchAction(state: GameState, rules: GameRules): Action | null {
  const me = state.currentPlayerId;
  if (researchOf(state, me).current !== null) return null;
  const options = availableTechs(state, rules, me);
  const usable = (type: UnitType) => isUnitForCivilization(state, me, type.uniqueTo) && (domainOf(type) !== "sea" || needsSea(state, rules, me));
  // Without the enemy in reach by land, crossing the sea comes first.
  const embark = rules.technologies.technologies.find((t) => t.unlocks.some((id) => getUnitType(rules.units, id).transportCapacity));
  if (embark && !knowsTech(state, me, embark.id) && state.turn >= SEA_FROM_TURN && needsSea(state, rules, me)) {
    const step = minBy(options.filter((t) => missingTechs(state, rules, me, embark.id).includes(t)), (t) => t.cost);
    if (step) return { type: "setResearch", techId: step.id };
  }
  const best = Math.max(0, ...rules.units.unitTypes.filter((t) => canBuildUnit(state, rules, me, t.id)).map(unitStrength));
  const value = (tech: Technology) => {
    const strongest = Math.max(0, ...tech.unlocks.map((id) => getUnitType(rules.units, id)).filter(usable).map(unitStrength));
    const peaceful =
      (tech.effects ?? []).reduce((sum, e) => sum + (EFFECT_VALUE[e.kind] ?? 0) * e.amount, 0) +
      BUILDING_VALUE * rules.buildings.buildings.filter((b) => b.requires === tech.id && !b.coastal).length +
      WONDER_VALUE * rules.wonders.wonders.filter((w) => w.requires === tech.id && !state.wonders[w.id]).length +
      GOVERNMENT_VALUE * rules.governments.governments.filter((g) => g.requires === tech.id).length;
    return strongest ** 2 * (strongest > best ? 1 : NO_PROGRESS) + PEACEFUL_WEIGHT * tech.epoch * peaceful;
  };
  const goals = rules.technologies.technologies
    .filter((t) => !knowsTech(state, me, t.id) && value(t) > 0)
    .map((t) => ({ tech: t, path: missingTechs(state, rules, me, t.id) }));
  // What lies on the way counts as well.
  const goal = maxBy(goals, ({ path }) => path.reduce((sum, t) => sum + value(t), 0) / path.reduce((sum, t) => sum + t.cost, 0));
  const next = minBy(goal ? options.filter((t) => goal.path.includes(t)) : options, (t) => t.cost);
  return next ? { type: "setResearch", techId: next.id } : null;
}

/**
 * Answers proposals (partnerships always, peace when weaker), offers peace when
 * clearly losing, a partnership in peace, and declares war when much stronger.
 */
function diplomacyAction(state: GameState, rules: GameRules): Action | null {
  const me = state.currentPlayerId;
  const ratio = (other: string) =>
    (strength(state, rules, me) + STRENGTH_BASE) / (strength(state, rules, other) + STRENGTH_BASE);
  const incoming = state.proposals.find((p) => p.toPlayerId === me);
  if (incoming) {
    const accept = incoming.treaty === "partnership" || ratio(incoming.fromPlayerId) < PEACE_ACCEPT_RATIO;
    return { type: "answerTreaty", fromPlayerId: incoming.fromPlayerId, treaty: incoming.treaty, accept };
  }
  for (const other of state.players.filter((p) => p.id !== me && !state.defeatedPlayerIds.includes(p.id))) {
    const rel = relation(state, me, other.id);
    if (rel.status === "war" && ratio(other.id) < PEACE_OFFER_RATIO && !checkPropose(state, rules, other.id, "peace")) {
      return { type: "proposeTreaty", toPlayerId: other.id, treaty: "peace" };
    }
    if (rel.status === "peace" && ratio(other.id) > WAR_RATIO && !checkDeclareWar(state, rules, other.id)) {
      return { type: "declareWar", onPlayerId: other.id };
    }
    if (rel.status === "peace" && !rel.partnership && !checkPropose(state, rules, other.id, "partnership")) {
      return { type: "proposeTreaty", toPlayerId: other.id, treaty: "partnership" };
    }
  }
  return null;
}

/** Distance from an enemy city where the AI gathers its army before attacking. */
const STAGING_DISTANCE = 3;
/** Needed ratio of gathered strength to the defenders of the city before advancing. */
const ATTACK_SUPERIORITY = 1.3;
/**
 * Added to both sides before comparing them (about five infantry units), so that the first few
 * units of a game do not look like a decided war.
 */
const STRENGTH_BASE = 60;
/** Strength ratios (own / other) that drive diplomacy. */
const PEACE_ACCEPT_RATIO = 0.9;
const PEACE_OFFER_RATIO = 0.6;
const WAR_RATIO = 1.6;
/** Treasury the AI wants before starting a railway project. */
const RAIL_PROJECT_GOLD = 40;

/**
 * Province seats where administration eats a city's income, a better
 * government, defenders for threatened cities, railways, and finally buying
 * whatever the cities are building; always keeping a reserve.
 */
function economyAction(state: GameState, rules: GameRules, truth: GameState): Action | null {
  const me = state.currentPlayerId;
  const budget = playerBudget(state, rules, me);
  const costly = budget.cities.find((c) => c.net < 0 && c.admin >= 3);
  if (costly) return { type: "setProvinceSeat", cityId: costly.cityId, seat: true };

  const gold = treasury(state, me);
  const government = bestGovernment(state, rules, me);
  if (government && gold - governmentChangeCost(state, rules, me) >= GOLD_RESERVE) {
    return { type: "setGovernment", governmentId: government.id };
  }
  const urgent = buyAction(state, rules, true);
  if (urgent) return urgent;
  return upgradeAction(truth, rules) ?? railProjectAction(truth, rules, gold) ?? buyAction(state, rules, false);
}

/** With gold to spare, builds one railway at a time (aiRail.ts). */
function railProjectAction(state: GameState, rules: GameRules, gold: number): Action | null {
  const me = state.currentPlayerId;
  if (gold < RAIL_PROJECT_GOLD || Object.values(state.projects).some((p) => p.ownerId === me)) return null;
  return railProject(state, rules, gold);
}

/** A clearly better government the player may adopt, by a rough value of its effects for this empire. */
function bestGovernment(state: GameState, rules: GameRules, playerId: string): Government | null {
  const cities = ownCities(state, playerId).length;
  const weights: Readonly<Record<string, number>> = {
    cityProduction: 4 * cities,
    cityIncome: 3 * cities,
    cityResearch: 2 * cities,
    stability: 1.5 * cities,
    adminStep: 2,
  };
  const value = (g: Government) => g.effects.reduce((sum, e) => sum + (weights[e.kind] ?? 1) * e.amount, 0);
  const current = governmentOf(state, rules, playerId);
  const options = rules.governments.governments.filter((g) => !checkSetGovernment(state, rules, g.id) || g.id === current.id);
  const best = maxBy(options, value);
  return best && best.id !== current.id && value(best) > value(current) + 2 ? best : null;
}

function unitAction(state: GameState, rules: GameRules, truth: GameState): Action | null {
  const me = state.currentPlayerId;
  const units = Object.values(state.units)
    .filter((u) => u.ownerId === me && u.movesLeft > 0)
    // Ships last: their passengers board and go ashore first.
    .sort((a, b) => Number(unitDomain(rules, a) === "sea") - Number(unitDomain(rules, b) === "sea") || unitNumber(a) - unitNumber(b));
  for (const unit of units) {
    const type = getUnitType(rules.units, unit.typeId);
    const domain = unitDomain(rules, unit);
    const action = domain === "air"
      ? airAction(state, rules, unit)
      : domain === "sea"
        ? shipAction(state, rules, unit, truth)
        : unit.aboard
      ? isCargo(state, rules, unit) ? landingAction(state, rules, unit) : null
        : type.foundsCity
      ? settlerAction(state, rules, unit, truth)
      : type.canFortify
        ? pioneerAction(state, rules, unit, truth)
        : type.attack > 0
          ? militaryAction(state, rules, unit, truth)
          : null;
    if (action) return action;
  }
  return null;
}

/** Value of a first place at the sea, compared with the fields around it. */
const COAST_BONUS = 10;

function settlerAction(state: GameState, rules: GameRules, unit: Unit, truth: GameState): Action | null {
  const name = suggestCityName(truth, rules);
  if (!checkFoundCity(state, rules, unit.id, name)) return { type: "foundCity", unitId: unit.id, name };

  const reach = distanceField(state, rules, unit.hex, moveMode(state, rules, unit), getUnitType(rules.units, unit.typeId).movementPoints);
  const sites = state.map.tiles
    .map((t) => t.hex)
    .filter((h) => hexDistance(h, unit.hex) <= SETTLE_RANGE && reach.has(hexKey(h)) && isCitySite(state, rules, h, unit.ownerId));
  const capital = ownCities(state, unit.ownerId).find((c) => c.capital);
  if (sites.length === 0) {
    const crossing = crossingAction(state, rules, unit, (to) => moveTowards(state, rules, unit, to, truth));
    if (crossing !== undefined) return crossing;
  }
  // Whoever has to cross the sea needs a harbor sooner or later.
  const coastWanted = needsSea(state, rules, unit.ownerId) && !ownCities(state, unit.ownerId).some((c) => onOpenSea(state, rules, c.hex));
  const site = maxBy(sites, (h) => (coastWanted && onOpenSea(state, rules, h) ? COAST_BONUS : 0) + siteYield(state, rules, h) * 2 - hexDistance(h, capital?.hex ?? unit.hex) - hexDistance(h, unit.hex));
  return site ? moveTowards(state, rules, unit, site, truth) : explore(state, rules, unit, truth);
}

/** From this turn on the AI looks across the sea when it has not found an enemy city by land. */
const SEA_FROM_TURN = 15;

/** Heads for the nearest unexplored hex, rather away from home than back. */
function explore(state: GameState, rules: GameRules, unit: Unit, truth: GameState): Action | null {
  const unknown = state.map.tiles.filter((t) => t.terrainId === UNKNOWN_TERRAIN_ID).map((t) => t.hex);
  const homes = ownCities(state, unit.ownerId);
  const fromHome = (h: Hex) => Math.min(...homes.map((c) => hexDistance(c.hex, h)), Infinity);
  const reach = distanceField(state, rules, unit.hex, moveMode(state, rules, unit), getUnitType(rules.units, unit.typeId).movementPoints);
  const goal = minBy(
    unknown.filter((h) => reach.has(hexKey(h))),
    (h) => reach.get(hexKey(h))! * 3 - (homes.length > 0 ? fromHome(h) : 0),
  );
  return goal ? moveTowards(state, rules, unit, goal, truth) : null;
}

/** Fast units look for unexplored land this close, even when an enemy city is known. */
const SCOUT_RANGE = 5;
const SCOUT_MOVES = 5;

/**
 * Pioneers first repair own railways, then extend supply towards units that are cut off (a depot at the
 * edge of the network), otherwise fortify the own city closest to the enemy.
 */
function pioneerAction(state: GameState, rules: GameRules, unit: Unit, truth: GameState): Action | null {
  const me = unit.ownerId;
  const broken = repairSite(state, unit);
  if (broken) {
    const work = repairAction(state, rules, unit, broken) ?? moveTowards(state, rules, unit, broken, truth);
    if (work) return work;
  }
  const report = supplyReport(state, rules, me);
  const cutOff = Object.values(state.units).filter(
    (u) => u.ownerId === me && report.units[u.id]?.distance === null && getUnitType(rules.units, u.typeId).attack > 0,
  );
  const here = report.network.get(hexKey(unit.hex));
  if (cutOff.length > 0 && here !== undefined) {
    if (here >= rules.supply.supplyRange - 2 && !checkBuildDepot(state, rules, unit.id)) {
      return { type: "buildDepot", unitId: unit.id };
    }
    // Walk towards the cut-off units without leaving the network, so the depot links up.
    const front = minBy(cutOff, (u) => hexDistance(u.hex, unit.hex))!;
    const closer = moveTargets(state, rules, unit.id).filter(
      (r) => report.network.has(hexKey(r.hex)) && hexDistance(r.hex, front.hex) < hexDistance(unit.hex, front.hex),
    );
    const step = minBy(closer, (r) => hexDistance(r.hex, front.hex) * 100 + r.cost);
    if (step) return { type: "moveUnit", unitId: unit.id, to: step.hex };
  }

  const enemyCities = Object.values(state.cities).filter((c) => c.ownerId !== me);
  const exposure = (h: Hex) => Math.min(Infinity, ...enemyCities.map((c) => hexDistance(c.hex, h)));
  const site = minBy(
    ownCities(state, me).filter((c) => fortificationLevel(state, c.hex) < maxFortificationLevel(rules)),
    (c) => exposure(c.hex) * 100 + hexDistance(c.hex, unit.hex),
  );
  if (!site) return militaryAction(state, rules, unit, truth);
  if (hexEquals(site.hex, unit.hex)) return checkFortify(state, rules, unit.id) ? null : { type: "fortify", unitId: unit.id };
  return moveTowards(state, rules, unit, site.hex, truth) ?? militaryAction(state, rules, unit, truth);
}

/** Holding position when possible, otherwise leaving the unit where it is. */
function holdOrStay(state: GameState, unit: Unit): Action | null {
  return checkHold(state, unit.id) ? null : { type: "holdPosition", unitId: unit.id };
}

function militaryAction(state: GameState, rules: GameRules, unit: Unit, truth: GameState): Action | null {
  const me = unit.ownerId;
  const attack = bestAttack(state, rules, unit);
  if (attack) return attack;
  const shelling = bestShelling(state, rules, unit);
  if (shelling) return shelling;

  const reachable = moveTargets(state, rules, unit.id);
  const undefended = reachable.find(({ hex }) => {
    const city = cityAt(state, hex);
    return city !== undefined && atWar(state, city.ownerId, me) && canSee(state, rules, me, hex);
  });
  if (undefended) return { type: "moveUnit", unitId: unit.id, to: undefended.hex };

  // Artillery that has enemies within reach stays put so it can fire next turn.
  const type = getUnitType(rules.units, unit.typeId);
  if (type.rangedAttack && enemyWithin(state, unit.hex, me, type.range + 1)) return holdOrStay(state, unit);

  const home = cityAt(state, unit.hex);
  if (home?.ownerId === me && needsGarrison(state, rules, home) && militaryAt(state, rules, home.hex, me).length <= 1) {
    return holdOrStay(state, unit);
  }

  const unguarded = ownCities(state, me).filter((c) => needsGarrison(state, rules, c) && militaryAt(state, rules, c.hex, me).length === 0);
  const reinforce = minBy(
    unguarded.filter((c) => reachable.some((r) => hexEquals(r.hex, c.hex))),
    (c) => hexDistance(c.hex, unit.hex),
  );
  if (reinforce) return { type: "moveUnit", unitId: unit.id, to: reinforce.hex };

  const cut = sabotageAction(state, rules, unit);
  if (cut) return cut;

  const targets = Object.values(state.cities).filter((c) => atWar(state, c.ownerId, me));
  const scouting =
    getUnitType(rules.units, unit.typeId).movementPoints >= SCOUT_MOVES &&
    !enemyWithin(state, unit.hex, me, SCOUT_RANGE) &&
    hexesInRange(unit.hex, SCOUT_RANGE).some((h) => getTile(state.map, h)?.terrainId === UNKNOWN_TERRAIN_ID);
  if (targets.length === 0 || scouting) {
    const step = explore(state, rules, unit, truth);
    if (step) return step;
    if (targets.length === 0) {
      const over = crossingAction(state, rules, unit, (to) => moveTowards(state, rules, unit, to, truth));
      return over ?? makeRoom(state, rules, unit) ?? holdOrStay(state, unit);
    }
  }
  const crossing = crossingAction(state, rules, unit, (to) => moveTowards(state, rules, unit, to, truth));
  if (crossing !== undefined) return crossing ?? holdOrStay(state, unit);
  // A capital counts as closer: it decides the game. What cannot be reached at all comes last.
  const reach = distanceField(state, rules, unit.hex, moveMode(state, rules, unit), getUnitType(rules.units, unit.typeId).movementPoints);
  const target = minBy(targets, (c) => (reach.get(hexKey(c.hex)) ?? 1000 + hexDistance(c.hex, unit.hex)) - (c.capital ? 3 : 0));
  if (!target) return null;
  // Gather at the staging distance until the army near the target clearly outweighs its defenders.
  const gathered = strengthNear(state, rules, me, target.hex, STAGING_DISTANCE + 1);
  // An unseen garrison is assumed to be an average share of the enemy's army.
  const defenders = canSee(state, rules, me, target.hex)
    ? strengthNear(withRemembered(state, me), rules, target.ownerId, target.hex, 2)
    : strength(truth, rules, target.ownerId) / ownCities(state, target.ownerId).length;
  if (hexDistance(unit.hex, target.hex) <= STAGING_DISTANCE && gathered < defenders * ATTACK_SUPERIORITY) {
    return holdOrStay(state, unit);
  }
  return moveTowards(state, rules, unit, target.hex, truth);
}

/** The view with enemies added where they were last seen; for judging strength only, not for planning attacks. */
function withRemembered(state: GameState, me: string): GameState {
  const lately = rememberedUnits(state, me);
  return lately.length === 0 ? state : { ...state, units: { ...state.units, ...Object.fromEntries(lately.map((u) => [u.id, u])) } };
}

/** Aircraft strike from their airfield and move to the one closest to the enemy. */
function airAction(state: GameState, rules: GameRules, unit: Unit): Action | null {
  const strike = bestAttack(state, rules, unit) ?? bestShelling(state, rules, unit);
  if (strike) return strike;
  const enemies = Object.values(state.cities).filter((c) => atWar(state, c.ownerId, unit.ownerId));
  const toEnemy = (h: Hex) => Math.min(Infinity, ...enemies.map((c) => hexDistance(c.hex, h)));
  const base = minBy(moveTargets(state, rules, unit.id), (r) => toEnemy(r.hex));
  return base && toEnemy(base.hex) < toEnemy(unit.hex) ? { type: "moveUnit", unitId: unit.id, to: base.hex } : holdOrStay(state, unit);
}

/** Ships carry passengers, hunt what is on the water, then shell enemy cities on the coast, otherwise they explore. */
function shipAction(state: GameState, rules: GameRules, unit: Unit, truth: GameState): Action | null {
  const strike = cargoOf(state, unit).length > 0 ? null : (bestAttack(state, rules, unit) ?? bestShelling(state, rules, unit));
  if (strike) return strike;
  const ferry = ferryAction(state, rules, unit, (to) => moveTowards(state, rules, unit, to, truth));
  if (ferry !== undefined) return ferry;
  const reach = distanceField(state, rules, unit.hex, "sea");
  const prey = Object.values(state.units).filter((u) => atWar(state, u.ownerId, unit.ownerId) && isWater(state, rules, u.hex));
  const ports = Object.values(state.cities).filter((c) => atWar(state, c.ownerId, unit.ownerId));
  const goal = minBy(
    [...prey.map((u) => u.hex), ...ports.map((c) => c.hex)].filter((h) => reach.has(hexKey(h))),
    (h) => reach.get(hexKey(h))!,
  );
  return (goal ? moveTowards(state, rules, unit, goal, truth) : explore(state, rules, unit, truth)) ?? holdOrStay(state, unit);
}

/** Best melee attack on a neighbor or bombardment in range, if the expected result is worth it. */
function bestAttack(state: GameState, rules: GameRules, unit: Unit): Action | null {
  const candidates: { target: Unit; kind: StrikeKind }[] = [];
  for (const h of hexNeighbors(unit.hex)) {
    const target = autoTarget(state, rules, unit.id, h);
    if (target && !checkAttack(state, rules, unit.id, target.id)) candidates.push({ target, kind: "melee" });
  }
  const type = getUnitType(rules.units, unit.typeId);
  if (type.rangedAttack) {
    for (const h of hexesInRange(unit.hex, type.range)) {
      for (const target of unitsAt(state, h)) {
        if (!checkBombard(state, rules, unit.id, target.id)) candidates.push({ target, kind: "ranged" });
      }
    }
  }

  let best: { action: Action; score: number } | null = null;
  for (const { target, kind } of candidates) {
    const attack = effectiveAttack(rules, unit, target, unit.currentHp, kind).total;
    const fighter = interceptorFor(state, rules, unit, target);
    const strike = damageRange(rules, attack, effectiveDefense(state, rules, target).total, target.currentHp);
    const counterWith = counterKind(rules, unit, target, kind);
    const dealt = expected(strike);
    let taken = fighter ? expected(interceptDamage(state, rules, unit, fighter)) : 0;
    let destroyChance = 0;
    for (const outcome of strike.outcomes) {
      if (outcome.damage >= target.currentHp) destroyChance += outcome.chancePercent / 100;
      else if (counterWith && !fighter) {
        const counter = counterDamage(state, rules, unit, target, target.currentHp - outcome.damage, counterWith);
        taken += (outcome.chancePercent / 100) * expected(counter);
      }
    }
    // Attack when likely to kill or when trading damage favorably; never suicide.
    if (taken >= unit.currentHp) continue;
    const score = dealt + destroyChance * 5 - taken;
    if ((destroyChance >= 0.5 || dealt >= taken) && dealt > 0 && (!best || score > best.score)) {
      const action: Action =
        kind === "melee"
          ? { type: "attack", attackerId: unit.id, targetId: target.id }
          : { type: "bombard", attackerId: unit.id, targetId: target.id };
      best = { action, score };
    }
  }
  return best?.action ?? null;
}

/** Artillery shells the most fortified enemy-held hex in range. */
function bestShelling(state: GameState, rules: GameRules, unit: Unit): Action | null {
  const type = getUnitType(rules.units, unit.typeId);
  if (!type.rangedAttack) return null;
  const targets = hexesInRange(unit.hex, type.range).filter(
    (h) =>
      fortificationLevel(state, h) > 0 &&
      unitsAt(state, h).some((u) => atWar(state, u.ownerId, unit.ownerId)) &&
      !checkShell(state, rules, unit.id, h),
  );
  const target = maxBy(targets, (h) => fortificationLevel(state, h));
  return target ? { type: "shellFortification", unitId: unit.id, hex: target } : null;
}

/**
 * Moves as close to `goal` as possible this turn; null if no move gets closer.
 * Takes the railway when it ends at least two hexes closer than marching.
 */
function moveTowards(state: GameState, rules: GameRules, unit: Unit, goal: Hex, truth: GameState): Action | null {
  // Way around mountains and water; as the crow flies only where no way leads there (yet).
  const field = distanceField(state, rules, goal, moveMode(state, rules, unit), getUnitType(rules.units, unit.typeId).movementPoints);
  const far = (h: Hex) => (field.has(hexKey(unit.hex)) ? (field.get(hexKey(h)) ?? Infinity) : hexDistance(h, goal));
  const current = far(unit.hex);
  // Going aboard is decided in aiSea.ts, not by passing a ship.
  const best = minBy(
    moveTargets(state, rules, unit.id).filter((r) => far(r.hex) < current && !needsShip(state, rules, unit, r.hex)),
    (r) => far(r.hex) * 100 + r.cost,
  );
  const rail = minBy(railTargets(truth, rules, unit.id), far);
  const marched = best ? far(best.hex) : current;
  if (rail && far(rail) + 2 <= marched) return { type: "railMove", unitId: unit.id, to: rail };
  return best ? { type: "moveUnit", unitId: unit.id, to: best.hex } : null;
}

/** The second ring of fields counts this much for a city site: it is only worked once the city has grown. */
const OUTER_FIELDS = 0.25;

/** What the hexes around a city site give, food counting half: it only makes the city grow. */
function siteYield(state: GameState, rules: GameRules, h: Hex): number {
  return hexesInRange(h, 2).reduce((sum, n) => {
    const terrain = rules.terrain.terrains.find((t) => t.id === getTile(state.map, n)?.terrainId);
    const distance = hexDistance(n, h);
    if (!terrain || distance === 0) return sum;
    return sum + (terrain.productionYield + (terrain.foodYield ?? 0) / 2) * (distance === 1 ? 1 : OUTER_FIELDS);
  }, 0);
}

function expected(range: DamageRange): number {
  return range.outcomes.reduce((sum, o) => sum + (o.damage * o.chancePercent) / 100, 0);
}

function unitNumber(unit: Unit): number {
  return Number(unit.id.slice(1));
}
