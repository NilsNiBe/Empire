import type { Action } from "./actions";
import { CITY_TERRAIN_ID, checkFoundCity, cityAt, suggestCityName, turnsToComplete, type City } from "./cities";
import {
  autoTarget,
  checkAttack,
  checkBombard,
  counterDamage,
  counterKind,
  damageRange,
  effectiveAttack,
  effectiveDefense,
  type DamageRange,
  type StrikeKind,
} from "./combat";
import { hexDistance, hexEquals, hexesInRange, hexKey, hexNeighbors, type Hex } from "./hex";
import { checkFortify, checkHold, checkShell, fortificationLevel, maxFortificationLevel } from "./fortification";
import { buyCost, checkBuy, playerBudget, treasury } from "./economy";
import { planRailProject } from "./infrastructure";
import {
  availableWonders,
  checkSetGovernment,
  getWonder,
  governmentChangeCost,
  governmentOf,
  type Government,
} from "./civics";
import { atWar, checkDeclareWar, checkPropose, relation } from "./diplomacy";
import { getTile } from "./map";
import { railTargets } from "./rail";
import { missingResources } from "./resources";
import { checkBuildDepot, supplyReport } from "./supply";
import { moveTargets } from "./movement";
import { unitsAt, type GameRules, type GameState } from "./state";
import { availableTechs, canBuildUnit, researchOf } from "./technology";
import { getUnitType, type Unit, type UnitType } from "./units";

/**
 * Simple computer opponent (design doc 13, phase 1). Pure and deterministic:
 * it looks at the state and returns the next action for the player to move,
 * ending with endTurn. Callers apply actions one at a time, so the AI always
 * reacts to combat results. Every action other than endTurn uses up movement,
 * a unit or an idle slot, so a turn always ends.
 *
 * Priorities: research, idle cities, then per unit: found cities, pioneers
 * fortify the most exposed city, attack or bombard with good odds, shell enemy
 * fortifications, take undefended cities, garrisons and artillery in firing
 * position hold, reinforce empty cities, advance on the nearest enemy city.
 */
export function nextAiAction(state: GameState, rules: GameRules): Action {
  return (
    diplomacyAction(state, rules) ??
    researchAction(state, rules) ??
    productionAction(state, rules) ??
    economyAction(state, rules) ??
    unitAction(state, rules) ?? { type: "endTurn" }
  );
}

/** Enemy units within this distance make a city keep its garrison. */
const THREAT_RANGE = 4;
/** Settlers look for city sites within this distance. */
const SETTLE_RANGE = 8;
/** The AI stops building settlers at this many cities. */
const MAX_CITIES = 5;
/** Longest build time the AI accepts for a military unit. */
const MAX_BUILD_TURNS = 5;

function researchAction(state: GameState, rules: GameRules): Action | null {
  if (researchOf(state, state.currentPlayerId).current !== null) return null;
  // Prefer the technology that unlocks the strongest unit.
  const options = availableTechs(state, rules, state.currentPlayerId);
  const strength = (techUnlocks: readonly string[]) =>
    Math.max(0, ...techUnlocks.map((id) => unitStrength(getUnitType(rules.units, id))));
  const best = maxBy(options, (t) => strength(t.unlocks) * 1000 - t.cost);
  return best ? { type: "setResearch", techId: best.id } : null;
}

/** Military strength: attack + defense of every combat unit, scaled by its health. */
function strength(state: GameState, rules: GameRules, playerId: string): number {
  return strengthNear(state, rules, playerId, { q: 0, r: 0 }, Infinity);
}

/**
 * Answers proposals (partnerships always, peace when weaker), offers peace when
 * clearly losing, a partnership in peace, and declares war when much stronger.
 */
function diplomacyAction(state: GameState, rules: GameRules): Action | null {
  const me = state.currentPlayerId;
  const ratio = (other: string) => strength(state, rules, me) / Math.max(1, strength(state, rules, other));
  const incoming = state.proposals.find((p) => p.toPlayerId === me);
  if (incoming) {
    const accept = incoming.treaty === "partnership" || ratio(incoming.fromPlayerId) < PEACE_ACCEPT_RATIO;
    return { type: "answerTreaty", fromPlayerId: incoming.fromPlayerId, treaty: incoming.treaty, accept };
  }
  for (const other of state.players.filter((p) => p.id !== me && !state.defeatedPlayerIds.includes(p.id))) {
    const rel = relation(state, me, other.id);
    if (rel.status === "war" && ratio(other.id) < PEACE_OFFER_RATIO && !checkPropose(state, other.id, "peace")) {
      return { type: "proposeTreaty", toPlayerId: other.id, treaty: "peace" };
    }
    if (rel.status === "peace" && ratio(other.id) > WAR_RATIO && !checkDeclareWar(state, rules, other.id)) {
      return { type: "declareWar", onPlayerId: other.id };
    }
    if (rel.status === "peace" && !rel.partnership && !checkPropose(state, other.id, "partnership")) {
      return { type: "proposeTreaty", toPlayerId: other.id, treaty: "partnership" };
    }
  }
  return null;
}

/** Military strength of a player within `distance` of `h`. */
function strengthNear(state: GameState, rules: GameRules, playerId: string, h: Hex, distance: number): number {
  return Object.values(state.units)
    .filter((u) => u.ownerId === playerId && hexDistance(u.hex, h) <= distance)
    .reduce((sum, u) => {
      const type = getUnitType(rules.units, u.typeId);
      return type.attack > 0 ? sum + ((type.attack + type.defense) * u.currentHp) / type.maxHp : sum;
    }, 0);
}

/** Distance from an enemy city where the AI gathers its army before attacking. */
const STAGING_DISTANCE = 3;
/** Needed ratio of gathered strength to the defenders of the city before advancing. */
const ATTACK_SUPERIORITY = 1.3;
/** Strength ratios (own / other) that drive diplomacy. */
const PEACE_ACCEPT_RATIO = 0.9;
const PEACE_OFFER_RATIO = 0.6;
const WAR_RATIO = 1.6;
/** First turn in which the AI considers wonders. */
const WONDER_FROM_TURN = 6;
/** Gold kept back for emergencies. */
const GOLD_RESERVE = 10;
/** Treasury the AI wants before starting a railway project. */
const RAIL_PROJECT_GOLD = 40;

/**
 * Province seats where administration eats a city's income; buying units for
 * cities that are threatened and empty, keeping a reserve.
 */
function economyAction(state: GameState, rules: GameRules): Action | null {
  const me = state.currentPlayerId;
  const budget = playerBudget(state, rules, me);
  const costly = budget.cities.find((c) => c.net < 0 && c.admin >= 3);
  if (costly) return { type: "setProvinceSeat", cityId: costly.cityId, seat: true };

  const gold = treasury(state, me);
  const government = bestGovernment(state, rules, me);
  if (government && gold - governmentChangeCost(state, rules, me) >= GOLD_RESERVE) {
    return { type: "setGovernment", governmentId: government.id };
  }
  const urgent = ownCities(state, me).find(
    (c) =>
      enemyNear(state, c.hex, me) &&
      militaryAt(state, rules, c.hex, me).length === 0 &&
      !checkBuy(state, rules, c.id) &&
      gold - buyCost(rules, c) >= GOLD_RESERVE,
  );
  if (urgent) return { type: "buyUnit", cityId: urgent.id };

  // With gold to spare, link the capital by rail to the city closest to the enemy.
  if (gold < RAIL_PROJECT_GOLD || Object.values(state.projects).some((p) => p.ownerId === me)) return null;
  const capital = ownCities(state, me).find((c) => c.capital);
  const enemyCities = Object.values(state.cities).filter((c) => c.ownerId !== me);
  const front = minBy(
    ownCities(state, me).filter((c) => c !== capital),
    (c) => Math.min(Infinity, ...enemyCities.map((e) => hexDistance(e.hex, c.hex))),
  );
  if (!capital || !front) return null;
  const plan = planRailProject(state, rules, capital.id, front.id);
  return "reason" in plan ? null : { type: "startRailProject", fromCityId: capital.id, toCityId: front.id };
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

function productionAction(state: GameState, rules: GameRules): Action | null {
  const me = state.currentPlayerId;
  const idle = ownCities(state, me).find((c) => c.producing === null);
  if (!idle) return null;
  return { type: "setProduction", cityId: idle.id, unitTypeId: chooseProduction(state, rules, idle).id };
}

/** What the AI (and a city governor) would build in `city` now. */
export function chooseProduction(state: GameState, rules: GameRules, city: City): { readonly id: string } {
  const me = city.ownerId;
  const buildable = rules.units.unitTypes.filter(
    (t) => canBuildUnit(state, rules, me, t.id) && missingResources(state, rules, me, t.id).length === 0,
  );
  const military = buildable.filter((t) => t.attack > 0);
  const settlers = buildable.find((t) => t.foundsCity);
  const fastest = minBy(military, (t) => t.productionCost)!;

  if (militaryAt(state, rules, city.hex, me).length === 0) return fastest;
  const settling =
    Object.values(state.units).some((u) => u.ownerId === me && getUnitType(rules.units, u.typeId).foundsCity) ||
    ownCities(state, me).some((c) => c.producing !== null && rules.units.unitTypes.some((t) => t.id === c.producing && t.foundsCity));
  if (settlers && !settling && ownCities(state, me).length < MAX_CITIES && !enemyNear(state, city.hex, me)) {
    return settlers;
  }
  // A safe, garrisoned capital builds wonders once the game is under way.
  if (city.capital && state.turn >= WONDER_FROM_TURN && !enemyNear(state, city.hex, me)) {
    const wonder = minBy(availableWonders(state, rules, me), (w) => w.cost);
    const racing = ownCities(state, me).some((c) => c.producing !== null && getWonder(rules, c.producing) !== undefined);
    if (wonder && !racing) return wonder;
  }
  const affordable = military.filter((t) => {
    const turns = turnsToComplete(state, rules, { ...city, producing: t.id, progress: 0 }) ?? Infinity;
    return turns <= MAX_BUILD_TURNS;
  });
  return maxBy(affordable, (t) => unitStrength(t) * 100 - t.productionCost) ?? fastest;
}

function unitAction(state: GameState, rules: GameRules): Action | null {
  const me = state.currentPlayerId;
  const units = Object.values(state.units)
    .filter((u) => u.ownerId === me && u.movesLeft > 0)
    .sort((a, b) => unitNumber(a) - unitNumber(b));
  for (const unit of units) {
    const type = getUnitType(rules.units, unit.typeId);
    const action = type.foundsCity
      ? settlerAction(state, rules, unit)
      : type.canFortify
        ? pioneerAction(state, rules, unit)
        : type.attack > 0
          ? militaryAction(state, rules, unit)
          : null;
    if (action) return action;
  }
  return null;
}

function settlerAction(state: GameState, rules: GameRules, unit: Unit): Action | null {
  const name = suggestCityName(state, rules);
  if (!checkFoundCity(state, rules, unit.id, name)) return { type: "foundCity", unitId: unit.id, name };

  const sites = state.map.tiles
    .map((t) => t.hex)
    .filter((h) => hexDistance(h, unit.hex) <= SETTLE_RANGE && isCitySite(state, rules, h, unit.ownerId));
  const capital = ownCities(state, unit.ownerId).find((c) => c.capital);
  const site = maxBy(sites, (h) => siteYield(state, rules, h) * 2 - hexDistance(h, capital?.hex ?? unit.hex) - hexDistance(h, unit.hex));
  return site ? moveTowards(state, rules, unit, site) : null;
}

/**
 * Pioneers first extend supply towards units that are cut off (a depot at the
 * edge of the network), otherwise fortify the own city closest to the enemy.
 */
function pioneerAction(state: GameState, rules: GameRules, unit: Unit): Action | null {
  const me = unit.ownerId;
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
  if (!site) return militaryAction(state, rules, unit);
  if (hexEquals(site.hex, unit.hex)) return checkFortify(state, rules, unit.id) ? null : { type: "fortify", unitId: unit.id };
  return moveTowards(state, rules, unit, site.hex) ?? militaryAction(state, rules, unit);
}

/** Holding position when possible, otherwise leaving the unit where it is. */
function holdOrStay(state: GameState, rules: GameRules, unit: Unit): Action | null {
  return checkHold(state, rules, unit.id) ? null : { type: "holdPosition", unitId: unit.id };
}

function militaryAction(state: GameState, rules: GameRules, unit: Unit): Action | null {
  const me = unit.ownerId;
  const attack = bestAttack(state, rules, unit);
  if (attack) return attack;
  const shelling = bestShelling(state, rules, unit);
  if (shelling) return shelling;

  const reachable = moveTargets(state, rules, unit.id);
  const undefended = reachable.find(({ hex }) => {
    const city = cityAt(state, hex);
    return city !== undefined && atWar(state, city.ownerId, me);
  });
  if (undefended) return { type: "moveUnit", unitId: unit.id, to: undefended.hex };

  // Artillery that has enemies within reach stays put so it can fire next turn.
  const type = getUnitType(rules.units, unit.typeId);
  if (type.rangedAttack && enemyWithin(state, unit.hex, me, type.range + 1)) return holdOrStay(state, rules, unit);

  const home = cityAt(state, unit.hex);
  if (home?.ownerId === me && needsGarrison(state, rules, home) && militaryAt(state, rules, home.hex, me).length <= 1) {
    return holdOrStay(state, rules, unit);
  }

  const unguarded = ownCities(state, me).filter((c) => needsGarrison(state, rules, c) && militaryAt(state, rules, c.hex, me).length === 0);
  const reinforce = minBy(
    unguarded.filter((c) => reachable.some((r) => hexEquals(r.hex, c.hex))),
    (c) => hexDistance(c.hex, unit.hex),
  );
  if (reinforce) return { type: "moveUnit", unitId: unit.id, to: reinforce.hex };

  const targets = Object.values(state.cities).filter((c) => atWar(state, c.ownerId, me));
  // A capital counts as two hexes closer: it decides the game.
  const target = minBy(targets, (c) => hexDistance(c.hex, unit.hex) - (c.capital ? 2 : 0));
  if (!target) return null;
  // Gather at the staging distance until the army near the target clearly outweighs its defenders.
  const gathered = strengthNear(state, rules, me, target.hex, STAGING_DISTANCE + 1);
  const defenders = strengthNear(state, rules, target.ownerId, target.hex, 2);
  if (hexDistance(unit.hex, target.hex) <= STAGING_DISTANCE && gathered < defenders * ATTACK_SUPERIORITY) {
    return holdOrStay(state, rules, unit);
  }
  return moveTowards(state, rules, unit, target.hex);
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
    const strike = damageRange(rules, attack, effectiveDefense(state, rules, target).total, target.currentHp);
    const counterWith = counterKind(rules, unit, target, kind);
    const dealt = expected(strike);
    let taken = 0;
    let destroyChance = 0;
    for (const outcome of strike.outcomes) {
      if (outcome.damage >= target.currentHp) destroyChance += outcome.chancePercent / 100;
      else if (counterWith) {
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
function moveTowards(state: GameState, rules: GameRules, unit: Unit, goal: Hex): Action | null {
  const current = hexDistance(unit.hex, goal);
  const best = minBy(
    moveTargets(state, rules, unit.id).filter((r) => hexDistance(r.hex, goal) < current),
    (r) => hexDistance(r.hex, goal) * 100 + r.cost,
  );
  const rail = minBy(railTargets(state, rules, unit.id), (h) => hexDistance(h, goal));
  const marched = best ? hexDistance(best.hex, goal) : current;
  if (rail && hexDistance(rail, goal) + 2 <= marched) return { type: "railMove", unitId: unit.id, to: rail };
  return best ? { type: "moveUnit", unitId: unit.id, to: best.hex } : null;
}

function isCitySite(state: GameState, rules: GameRules, h: Hex, playerId: string): boolean {
  const tile = getTile(state.map, h);
  if (!tile || tile.terrainId === CITY_TERRAIN_ID) return false;
  if (unitsAt(state, h).some((u) => u.ownerId !== playerId)) return false;
  return Object.values(state.cities).every((c) => hexDistance(c.hex, h) >= rules.cities.minCityDistance);
}

function siteYield(state: GameState, rules: GameRules, h: Hex): number {
  return hexNeighbors(h).reduce((sum, n) => {
    const terrainId = getTile(state.map, n)?.terrainId;
    return sum + (rules.terrain.terrains.find((t) => t.id === terrainId)?.productionYield ?? 0);
  }, 0);
}

/** Capitals, threatened cities and disloyal cities (which could secede) keep a garrison. */
function needsGarrison(state: GameState, rules: GameRules, city: City): boolean {
  return city.capital || enemyNear(state, city.hex, city.ownerId) || city.loyalty < rules.stability.revoltBelowLoyalty;
}

function enemyNear(state: GameState, h: Hex, playerId: string): boolean {
  return enemyWithin(state, h, playerId, THREAT_RANGE);
}

function enemyWithin(state: GameState, h: Hex, playerId: string, distance: number): boolean {
  return Object.values(state.units).some((u) => u.ownerId !== playerId && hexDistance(u.hex, h) <= distance);
}

function ownCities(state: GameState, playerId: string): City[] {
  return Object.values(state.cities)
    .filter((c) => c.ownerId === playerId)
    .sort((a, b) => a.id.localeCompare(b.id));
}

function militaryAt(state: GameState, rules: GameRules, h: Hex, playerId: string): Unit[] {
  return unitsAt(state, h).filter((u) => u.ownerId === playerId && getUnitType(rules.units, u.typeId).attack > 0);
}

function unitStrength(type: UnitType): number {
  return type.attack + type.defense;
}

function expected(range: DamageRange): number {
  return range.outcomes.reduce((sum, o) => sum + (o.damage * o.chancePercent) / 100, 0);
}

function unitNumber(unit: Unit): number {
  return Number(unit.id.slice(1));
}

function maxBy<T>(items: readonly T[], score: (item: T) => number): T | undefined {
  let best: T | undefined;
  let bestScore = -Infinity;
  for (const item of items) {
    const s = score(item);
    if (s > bestScore) {
      best = item;
      bestScore = s;
    }
  }
  return best;
}

function minBy<T>(items: readonly T[], score: (item: T) => number): T | undefined {
  return maxBy(items, (item) => -score(item));
}
