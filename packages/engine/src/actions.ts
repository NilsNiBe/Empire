import {
  captureCity,
  checkFoundCity,
  checkSetProduction,
  foundCity,
  runProduction,
  type CityCapturedEvent,
  type CityFoundedEvent,
  type FoundCityRejection,
  type ProductionEvent,
  type ProductionRejection,
  type UnitProducedEvent,
} from "./cities";
import {
  autoTarget,
  checkAttack,
  checkBombard,
  counterDamage,
  counterKind,
  interceptDamage,
  interceptorFor,
  damageRange,
  effectiveAttack,
  effectiveDefense,
  pickOutcome,
  type AttackRejection,
  type BombardRejection,
  type GroupAttackRejection,
  planGroupAttack,
  type StrikeKind,
} from "./combat";
import { gainExperience, type UnitPromotedEvent } from "./experience";
import { hexKey, type Hex } from "./hex";
import { checkBase, moveMode } from "./domain";
import { recordTurn } from "./history";
import { learn, seenOnTheWay } from "./knowledge";
import {
  checkFortify,
  checkHold,
  checkRelease,
  checkShell,
  fortify,
  hold,
  release,
  shell,
  withoutGuard,
  type FortificationChangedEvent,
  type FortificationRejection,
  type HoldRejection,
  type ShellRejection,
} from "./fortification";
import { checkPlace, isPeaceCity, needsShip, planGroupMove, planMove, stepCost, type GroupMovePlan, type MovePlan, type UnitMove } from "./movement";
import { buy, checkBuy, checkProvinceSeat, collectIncome, setProvinceSeat, type EconomyRejection, type GoldChangedEvent } from "./economy";
import { checkRailMove, railMove, type RailRejection } from "./rail";
import { checkRepairRail, checkSabotage, repairRail, sabotage, type RailWorkEvent, type RailWorkRejection } from "./sabotage";
import { runCityLife, type CityLifeEvent } from "./stability";
import { chooseProduction } from "./ai";
import { rollEvents, type WorldEvent } from "./world";
import {
  answer,
  checkAnswer,
  checkDeclareWar,
  checkPropose,
  declareWar,
  expireProposals,
  propose,
  type DiplomacyEvent,
  type DiplomacyRejection,
  type Treaty,
} from "./diplomacy";
import { checkSetGovernment, setGovernment, type CivicsEvent, type GovernmentRejection } from "./civics";
import { cancelProject, runProjects, startRailProject, type ProjectEvent, type ProjectRejection } from "./infrastructure";
import { runGrowth, type CityGrewEvent } from "./population";
import { nextRandom } from "./rng";
import { applySupply, buildDepot, checkBuildDepot, destroyDepot, type DepotEvent, type DepotRejection } from "./supply";
import { unitsAt, type GameRules, type GameState } from "./state";
import {
  checkSetResearch,
  checkSetResearchGoal,
  runResearch,
  setResearch,
  setResearchGoal,
  type ResearchRejection,
  type EpochReachedEvent,
  type TechResearchedEvent,
} from "./technology";
import { getUnitType, type Unit } from "./units";
import { ashore, board, carryAlong, checkBoard, checkLeaveShip, checkRoomAboard, leaveShip, settleCargo, takeAboard, type BoardRejection, type CargoLostEvent } from "./transport";
import { checkUpgrade, modernizeProduction, upgradeUnit, type UnitUpgradedEvent, type UpgradeRejection } from "./upgrade";
import { applyVictoryRules, isDefeated, type CapitalMovedEvent, type GameWonEvent, type PlayerDefeatedEvent } from "./victory";
import { viewForPlayer } from "./vision";

/**
 * Everything a player (or AI) can do is an Action: plain JSON data, so
 * actions can be logged, replayed, sent over a network or used as fixtures
 * for another engine implementation.
 */
export type Action =
  | { readonly type: "moveUnit"; readonly unitId: string; readonly to: Hex }
  | { readonly type: "moveGroup"; readonly unitIds: readonly string[]; readonly to: Hex }
  | { readonly type: "railMove"; readonly unitId: string; readonly to: Hex }
  | { readonly type: "attack"; readonly attackerId: string; readonly targetId: string }
  | { readonly type: "bombard"; readonly attackerId: string; readonly targetId: string }
  | { readonly type: "groupAttack"; readonly unitIds: readonly string[]; readonly hex: Hex }
  | { readonly type: "foundCity"; readonly unitId: string; readonly name: string }
  | { readonly type: "fortify"; readonly unitId: string }
  | { readonly type: "buildDepot"; readonly unitId: string }
  | { readonly type: "sabotageRail"; readonly unitId: string }
  | { readonly type: "repairRail"; readonly unitId: string }
  | { readonly type: "holdPosition"; readonly unitId: string }
  | { readonly type: "releaseHold"; readonly unitId: string }
  | { readonly type: "upgradeUnit"; readonly unitId: string }
  | { readonly type: "boardShip"; readonly unitId: string }
  | { readonly type: "leaveShip"; readonly unitId: string }
  | { readonly type: "shellFortification"; readonly unitId: string; readonly hex: Hex }
  | { readonly type: "setProduction"; readonly cityId: string; readonly unitTypeId: string | null }
  | { readonly type: "buyUnit"; readonly cityId: string }
  | { readonly type: "setProvinceSeat"; readonly cityId: string; readonly seat: boolean }
  | { readonly type: "setGovernor"; readonly cityId: string; readonly on: boolean }
  | { readonly type: "startRailProject"; readonly fromCityId: string; readonly toCityId: string }
  | { readonly type: "cancelProject"; readonly projectId: string }
  | { readonly type: "setResearch"; readonly techId: string | null }
  | { readonly type: "setResearchGoal"; readonly techId: string }
  | { readonly type: "setGovernment"; readonly governmentId: string }
  | { readonly type: "proposeTreaty"; readonly toPlayerId: string; readonly treaty: Treaty }
  | { readonly type: "answerTreaty"; readonly fromPlayerId: string; readonly treaty: Treaty; readonly accept: boolean }
  | { readonly type: "declareWar"; readonly onPlayerId: string }
  | { readonly type: "endTurn" };

/** What happened as a result of an action; plain data for logs and UI messages. */
export type GameEvent =
  | CombatEvent
  | MoveInterruptedEvent
  | MarchHaltedEvent
  | UnitPromotedEvent
  | CityCapturedEvent
  | CityFoundedEvent
  | UnitProducedEvent
  | ProductionEvent
  | CityGrewEvent
  | TechResearchedEvent
  | EpochReachedEvent
  | UnitUpgradedEvent
  | CargoLostEvent
  | FortificationChangedEvent
  | DepotEvent
  | GoldChangedEvent
  | ProjectEvent
  | RailWorkEvent
  | CivicsEvent
  | WorldEvent
  | DiplomacyEvent
  | CityLifeEvent
  | PlayerDefeatedEvent
  | CapitalMovedEvent
  | GameWonEvent;

/** A march through unexplored land ended early: the terrain was harder than hoped, or a city of a player at peace lay there. */
export type MarchHaltedEvent = { readonly type: "marchHalted"; readonly unitId: string; readonly hex: Hex };

/** A marching unit ran into enemies hidden by the fog of war and stopped; its turn is over. */
export type MoveInterruptedEvent = {
  readonly type: "moveInterrupted";
  readonly unitId: string;
  /** Where the unit stopped, and the hex the enemies hold. */
  readonly hex: Hex;
  readonly enemyHex: Hex;
};

export type CombatEvent = {
  readonly type: "combat";
  readonly kind: StrikeKind;
  readonly attackerId: string;
  readonly targetId: string;
  readonly damageDealt: number;
  /** Null when the target did not strike back. */
  readonly damageTaken: number | null;
  readonly targetDestroyed: boolean;
  readonly attackerDestroyed: boolean;
  /** Enemy fighter that dealt damageTaken in an air raid. */
  readonly interceptorId?: string;
};

export type ActionRejection =
  | Extract<MovePlan, { ok: false }>
  | Extract<GroupMovePlan, { ok: false }>
  | AttackRejection
  | BombardRejection
  | GroupAttackRejection
  | ProductionRejection
  | FoundCityRejection
  | ResearchRejection
  | FortificationRejection
  | HoldRejection
  | ShellRejection
  | UpgradeRejection
  | BoardRejection
  | DepotRejection
  | RailRejection
  | RailWorkRejection
  | EconomyRejection
  | ProjectRejection
  | GovernmentRejection
  | DiplomacyRejection
  | { readonly ok: false; readonly reason: "not-your-unit" | "game-over" | "at-peace" };

export type ActionResult =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly rejection: ActionRejection };

/** The single entry point for changing game state. Never mutates its input. */
export function applyAction(state: GameState, rules: GameRules, action: Action): ActionResult {
  if (state.winnerId !== null) return reject({ ok: false, reason: "game-over" });
  const result = applyRules(state, rules, action);
  if (!result.ok) return result;
  const capitalsLost = result.events.flatMap((e) => (e.type === "cityCaptured" && e.capital ? [e.previousOwnerId] : []));
  const cargo = settleCargo(result.state, rules);
  const victory = applyVictoryRules(rules, state, cargo.state, state.currentPlayerId, capitalsLost);
  // After the action both the player and, when the turn changes, the next one look around.
  const learned = [...new Set([state.currentPlayerId, victory.state.currentPlayerId])].reduce((s, id) => learn(s, rules, id), victory.state);
  return { ok: true, state: learned, events: [...result.events, ...cargo.events, ...victory.events] };
}

function applyRules(state: GameState, rules: GameRules, action: Action): ActionResult {
  switch (action.type) {
    case "moveUnit": {
      const unit = state.units[action.unitId];
      if (unit && unit.ownerId !== state.currentPlayerId) return reject({ ok: false, reason: "not-your-unit" });
      const plan = planMove(viewForPlayer(state, rules, state.currentPlayerId), rules, action.unitId, action.to);
      if (!plan.ok) return reject(plan);
      return { ok: true, ...march(state, rules, [{ unitId: action.unitId, path: plan.path, cost: plan.cost }]) };
    }
    case "moveGroup": {
      if (action.unitIds.some((id) => state.units[id] && state.units[id].ownerId !== state.currentPlayerId)) {
        return reject({ ok: false, reason: "not-your-unit" });
      }
      const plan = planGroupMove(viewForPlayer(state, rules, state.currentPlayerId), rules, action.unitIds, action.to);
      if (!plan.ok) return reject(plan);
      return { ok: true, ...march(state, rules, plan.moves) };
    }
    case "railMove": {
      const rejection = checkRailMove(state, rules, action.unitId, action.to);
      if (rejection) return reject(rejection);
      return { ok: true, ...arrive(railMove(state, rules, action.unitId, action.to), rules, state.currentPlayerId, action.to) };
    }
    case "attack": {
      const attacker = state.units[action.attackerId];
      if (attacker && attacker.ownerId !== state.currentPlayerId) return reject({ ok: false, reason: "not-your-unit" });
      const rejection = checkAttack(state, rules, action.attackerId, action.targetId);
      if (rejection) return reject(rejection);
      return resolveAttack(state, rules, attacker!, state.units[action.targetId]!, "melee");
    }
    case "bombard": {
      const attacker = state.units[action.attackerId];
      if (attacker && attacker.ownerId !== state.currentPlayerId) return reject({ ok: false, reason: "not-your-unit" });
      const rejection = checkBombard(state, rules, action.attackerId, action.targetId);
      if (rejection) return reject(rejection);
      return resolveAttack(state, rules, attacker!, state.units[action.targetId]!, "ranged");
    }
    case "groupAttack": {
      if (action.unitIds.some((id) => state.units[id] && state.units[id].ownerId !== state.currentPlayerId)) {
        return reject({ ok: false, reason: "not-your-unit" });
      }
      const plan = planGroupAttack(state, rules, action.unitIds, action.hex);
      if (!plan.ok) return reject(plan);
      let current = state;
      const events: GameEvent[] = [];
      for (const strike of plan.strikes) {
        const attacker = current.units[strike.attackerId];
        const target = attacker && autoTarget(current, rules, attacker.id, action.hex);
        if (!attacker || !target) break;
        const result = resolveAttack(current, rules, attacker, target, strike.kind);
        if (!result.ok) break;
        current = result.state;
        events.push(...result.events);
      }
      return { ok: true, state: current, events };
    }
    case "foundCity": {
      const rejection = checkFoundCity(state, rules, action.unitId, action.name);
      if (rejection) return reject(rejection);
      return { ok: true, ...foundCity(state, rules, action.unitId, action.name) };
    }
    case "fortify": {
      const rejection = checkFortify(state, rules, action.unitId);
      if (rejection) return reject(rejection);
      return { ok: true, ...fortify(state, action.unitId) };
    }
    case "buildDepot": {
      const rejection = checkBuildDepot(state, rules, action.unitId);
      if (rejection) return reject(rejection);
      return { ok: true, ...buildDepot(state, action.unitId) };
    }
    case "sabotageRail": {
      const rejection = checkSabotage(state, rules, action.unitId);
      if (rejection) return reject(rejection);
      return { ok: true, ...sabotage(state, action.unitId) };
    }
    case "repairRail": {
      const rejection = checkRepairRail(state, rules, action.unitId);
      if (rejection) return reject(rejection);
      return { ok: true, ...repairRail(state, action.unitId) };
    }
    case "holdPosition": {
      const rejection = checkHold(state, action.unitId);
      if (rejection) return reject(rejection);
      return { ok: true, state: hold(state, rules, action.unitId), events: [] };
    }
    case "releaseHold": {
      const rejection = checkRelease(state, action.unitId);
      if (rejection) return reject(rejection);
      return { ok: true, state: release(state, action.unitId), events: [] };
    }
    case "boardShip": {
      const rejection = checkBoard(state, rules, action.unitId);
      if (rejection) return reject(rejection);
      return { ok: true, state: board(state, rules, action.unitId), events: [] };
    }
    case "leaveShip": {
      const rejection = checkLeaveShip(state, rules, action.unitId);
      if (rejection) return reject(rejection);
      return { ok: true, state: leaveShip(state, action.unitId), events: [] };
    }
    case "upgradeUnit": {
      const rejection = checkUpgrade(state, rules, action.unitId);
      if (rejection) return reject(rejection);
      return { ok: true, ...upgradeUnit(state, rules, action.unitId) };
    }
    case "shellFortification": {
      const rejection = checkShell(state, rules, action.unitId, action.hex);
      if (rejection) return reject(rejection);
      return { ok: true, ...shell(state, action.unitId, action.hex) };
    }
    case "setProduction": {
      const rejection = checkSetProduction(state, rules, action.cityId, action.unitTypeId);
      if (rejection) return reject(rejection);
      const city = { ...state.cities[action.cityId]!, producing: action.unitTypeId };
      return { ok: true, state: { ...state, cities: { ...state.cities, [city.id]: city } }, events: [] };
    }
    case "buyUnit": {
      const rejection = checkBuy(state, rules, action.cityId);
      if (rejection) return reject(rejection);
      return { ok: true, state: buy(state, rules, action.cityId), events: [] };
    }
    case "setProvinceSeat": {
      const rejection = checkProvinceSeat(state, action.cityId, action.seat);
      if (rejection) return reject(rejection);
      return { ok: true, state: setProvinceSeat(state, action.cityId, action.seat), events: [] };
    }
    case "setGovernor": {
      const rejection = checkCityOwner(state, action.cityId);
      if (rejection) return reject(rejection);
      const city = { ...state.cities[action.cityId]!, governor: action.on };
      const governed = action.on && city.producing === null ? { ...city, producing: chooseProduction(viewForPlayer(state, rules, city.ownerId), rules, city, state).id } : city;
      return { ok: true, state: { ...state, cities: { ...state.cities, [city.id]: governed } }, events: [] };
    }
    case "startRailProject": {
      const result = startRailProject(state, rules, action.fromCityId, action.toCityId);
      return "reason" in result ? reject(result) : { ok: true, state: result.state, events: [] };
    }
    case "cancelProject": {
      const result = cancelProject(state, action.projectId);
      return "reason" in result ? reject(result) : { ok: true, state: result.state, events: [] };
    }
    case "proposeTreaty": {
      const rejection = checkPropose(state, rules, action.toPlayerId, action.treaty);
      if (rejection) return reject(rejection);
      return { ok: true, ...propose(state, action.toPlayerId, action.treaty) };
    }
    case "answerTreaty": {
      const rejection = checkAnswer(state, action.fromPlayerId, action.treaty);
      if (rejection) return reject(rejection);
      return { ok: true, ...answer(state, action.fromPlayerId, action.treaty, action.accept) };
    }
    case "declareWar": {
      const rejection = checkDeclareWar(state, rules, action.onPlayerId);
      if (rejection) return reject(rejection);
      return { ok: true, ...declareWar(state, action.onPlayerId) };
    }
    case "setGovernment": {
      const rejection = checkSetGovernment(state, rules, action.governmentId);
      if (rejection) return reject(rejection);
      return { ok: true, state: setGovernment(state, rules, action.governmentId), events: [] };
    }
    case "setResearch": {
      const rejection = checkSetResearch(state, rules, action.techId);
      if (rejection) return reject(rejection);
      return { ok: true, state: setResearch(state, action.techId), events: [] };
    }
    case "setResearchGoal": {
      const rejection = checkSetResearchGoal(state, rules, action.techId);
      if (rejection) return reject(rejection);
      return { ok: true, state: setResearchGoal(state, rules, action.techId), events: [] };
    }
    case "endTurn":
      return { ok: true, ...endTurn(state, rules) };
  }
}

/**
 * Moves units along paths planned with what the player sees. A unit whose path
 * leads into enemies hidden by the fog of war stops at the last hex before them
 * that has room, and loses the rest of its movement. On unexplored land it also
 * stops where the terrain turns out to be too hard to go on, or at a city that
 * peace forbids to enter, and keeps what movement is left.
 */
function march(state: GameState, rules: GameRules, moves: readonly UnitMove[]): { state: GameState; events: GameEvent[] } {
  const playerId = state.currentPlayerId;
  const events: GameEvent[] = [];
  const stops = new Map<string, Hex>();
  let next = state;
  for (const { unitId, path } of moves) {
    const unit = next.units[unitId]!;
    const mode = moveMode(state, rules, unit);
    const boards = (h: Hex) => needsShip(state, rules, unit, h);
    const canStop = (h: Hex) =>
      !checkBase(state, rules, unit, h) && checkPlace(next, rules, unit, h).ok && !isPeaceCity(state, playerId, h) && !(boards(h) && checkRoomAboard(next, rules, unit, h));
    /** Index of the last hex that can be paid for, with the movement left there. */
    let last = 0;
    const left = [unit.movesLeft];
    while (last + 1 < path.length) {
      const step = boards(path[last + 1]!) ? rules.terrain.embarkedMoveCost : stepCost(state, rules, path[last]!, path[last + 1]!, mode);
      const rest = left[last]! - (step ?? Infinity);
      if (rest < 0) break;
      left.push(rest);
      last++;
    }
    const ambush = mode === "air" ? -1 : path.findIndex((h) => unitsAt(state, h).some((u) => u.ownerId !== playerId));
    const ambushed = ambush > 0 && ambush <= last;
    if (ambushed) last = ambush - 1;
    while (last > 0 && !canStop(path[last]!)) last--;
    const hex = path[last]!;
    const movesLeft = ambushed ? 0 : left[last]!;
    if (ambushed) events.push({ type: "moveInterrupted", unitId, hex, enemyHex: path[ambush]! });
    else if (last < path.length - 1) events.push({ type: "marchHalted", unitId, hex });
    next = learn(next, rules, playerId, seenOnTheWay(state, rules, unit, path.slice(0, last + 1)));
    const moved = withoutGuard({ ...ashore(unit), hex, movesLeft, holding: false });
    // Stopped at once, a passenger stays aboard and a ship keeps its passengers.
    if (last === 0) next = { ...next, units: { ...next.units, [unitId]: unit.aboard ? { ...moved, aboard: unit.aboard } : moved } };
    else if (boards(hex)) next = takeAboard(next, rules, moved);
    else next = carryAlong({ ...next, units: { ...next.units, [unitId]: moved } }, unitId, unit.hex);
    stops.set(hexKey(hex), hex);
  }
  for (const hex of stops.values()) {
    const arrived = arrive(next, rules, playerId, hex);
    next = arrived.state;
    events.push(...arrived.events);
  }
  return { state: next, events };
}

/** Effects of ending a move on `h`: enemy cities are captured, enemy depots destroyed. */
function arrive(state: GameState, rules: GameRules, playerId: string, h: Hex): { state: GameState; events: GameEvent[] } {
  const capture = captureCity(state, rules, playerId, h);
  const depot = destroyDepot(capture.state, playerId, h);
  return { state: depot.state, events: [...capture.events, ...depot.events] };
}

function reject(rejection: ActionRejection): ActionResult {
  return { ok: false, rejection };
}

/**
 * Melee attack or bombardment, then a counterattack if the target survives and can reach the attacker
 * (design doc 6.5). Uses the same functions as the previews, so they always match the result. The attacker's turn ends.
 */
function resolveAttack(state: GameState, rules: GameRules, attacker: Unit, target: Unit, kind: StrikeKind): ActionResult {
  let rng = state.rngState;
  const roll = () => {
    const r = nextRandom(rng);
    rng = r.state;
    return r.value;
  };

  const strike = damageRange(
    rules,
    effectiveAttack(rules, attacker, target, attacker.currentHp, kind).total,
    effectiveDefense(state, rules, target).total,
    target.currentHp,
  );
  const damageDealt = pickOutcome(strike, roll());
  const targetHp = target.currentHp - damageDealt;

  let damageTaken: number | null = null;
  const counterWith = counterKind(rules, attacker, target, kind);
  const fighter = interceptorFor(state, rules, attacker, target);
  if (fighter) damageTaken = pickOutcome(interceptDamage(state, rules, attacker, fighter), roll());
  else if (targetHp > 0 && counterWith !== null) {
    damageTaken = pickOutcome(counterDamage(state, rules, attacker, target, targetHp, counterWith), roll());
  }
  const attackerHp = attacker.currentHp - (damageTaken ?? 0);

  const units = { ...state.units };
  const promotions: UnitPromotedEvent[] = [];
  /** Stores a unit after the fight: gone, or with its damage and new experience. */
  const settle = (unit: Unit, killed: boolean) => {
    if (unit.currentHp <= 0) {
      delete units[unit.id];
      return;
    }
    const gained = gainExperience(rules, unit, killed);
    units[unit.id] = gained.unit;
    promotions.push(...gained.events);
  };
  settle({ ...target, currentHp: targetHp }, !fighter && attackerHp <= 0);
  if (fighter) settle(fighter, attackerHp <= 0);
  settle({ ...attacker, currentHp: attackerHp, movesLeft: 0, holding: false }, targetHp <= 0);

  const event: CombatEvent = {
    type: "combat",
    kind,
    attackerId: attacker.id,
    targetId: target.id,
    damageDealt,
    damageTaken,
    targetDestroyed: targetHp <= 0,
    attackerDestroyed: attackerHp <= 0,
    ...(fighter ? { interceptorId: fighter.id } : {}),
  };
  return { ok: true, state: { ...state, units, rngState: rng }, events: [event, ...promotions] };
}

/** Passes the turn to the next player, refreshes that player's units and runs their production and research. */
function endTurn(state: GameState, rules: GameRules): { state: GameState; events: readonly GameEvent[] } {
  // Defeated players are skipped; the turn counter advances whenever the order wraps around.
  let nextIndex = state.players.findIndex((p) => p.id === state.currentPlayerId);
  let wrapped = false;
  do {
    nextIndex = (nextIndex + 1) % state.players.length;
    if (nextIndex === 0) wrapped = true;
  } while (isDefeated(state, state.players[nextIndex]!.id));
  const next = state.players[nextIndex]!;

  // Supply and healing are settled once per full round (design doc 8.5); then new historical events may start.
  const supplied = wrapped ? applySupply(recordTurn(state, rules), rules) : state;
  const world = wrapped ? rollEvents(supplied, rules, state.turn + 1) : { state: supplied, events: [] };
  const settled = world.state;
  const units: Record<string, Unit> = {};
  for (const unit of Object.values(settled.units)) {
    if (unit.ownerId !== next.id) {
      units[unit.id] = unit;
      continue;
    }
    // Units with a standing order take up their position again, e.g. after an attack.
    units[unit.id] = { ...unit, movesLeft: getUnitType(rules.units, unit.typeId).movementPoints, holding: unit.holding || unit.guard === true };
  }

  const passed: GameState = {
    ...expireProposals(settled, next.id),
    units,
    currentPlayerId: next.id,
    turn: wrapped ? state.turn + 1 : state.turn,
    railCapacityUsed: 0,
  };
  // Nobody collects anything before their very first turn; otherwise those who move later would be a turn ahead.
  if (passed.turn === 1) return { state: passed, events: [] };
  const life = runCityLife(passed, rules, next.id);
  const income = collectIncome(life.state, rules, next.id);
  const projects = runProjects(income.state, rules, next.id);
  const production = runProduction(projects.state, rules, next.id);
  const growth = runGrowth(production.state, rules, next.id);
  const governed = runGovernors(growth.state, rules, next.id, production.events);
  const research = runResearch(governed, rules, next.id);
  return {
    state: research.events.length > 0 ? modernizeProduction(research.state, rules, next.id) : research.state,
    events: [...world.events, ...life.events, ...income.events, ...projects.events, ...production.events, ...growth.events, ...research.events],
  };
}

/** Governors pick the next unit for idle cities and for cities that just finished one. */
function runGovernors(state: GameState, rules: GameRules, playerId: string, events: readonly GameEvent[]): GameState {
  const finished = new Set(events.flatMap((e) => (e.type === "unitProduced" ? [e.cityId] : [])));
  let next = state;
  for (const city of Object.values(state.cities).sort((a, b) => a.id.localeCompare(b.id))) {
    if (city.ownerId !== playerId || !city.governor || (city.producing !== null && !finished.has(city.id))) continue;
    const producing = chooseProduction(viewForPlayer(next, rules, playerId), rules, city, next).id;
    next = { ...next, cities: { ...next.cities, [city.id]: { ...city, producing } } };
  }
  return next;
}

function checkCityOwner(state: GameState, cityId: string): ProductionRejection | null {
  const city = state.cities[cityId];
  if (!city) return { ok: false, reason: "unknown-city" };
  return city.ownerId === state.currentPlayerId ? null : { ok: false, reason: "not-your-city" };
}
