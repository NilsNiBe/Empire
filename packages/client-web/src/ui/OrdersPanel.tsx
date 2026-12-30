import { useEffect } from "react";
import {
  brokenEdgesAt,
  checkBuildDepot,
  checkFortify,
  checkHold,
  checkRepairRail,
  checkSabotage,
  checkShell,
  cityAt,
  fortificationLevel,
  getUnitType,
  hasRail,
  hexKey,
  railNetwork,
  checkBoard,
  checkLeaveShip,
  checkUpgrade,
  domainOf,
  successorOf,
  transportsAt,
  unitsAt,
  upgradeCost,
  withoutUnit,
  type Action,
  type GameRules,
  type GameState,
  type Hex,
  type Unit,
} from "@empire/engine";
import { describeRejection } from "../game/moveText";

type Props = {
  state: GameState;
  rules: GameRules;
  unit: Unit;
  /** Hex under the pointer, the target for shelling. */
  hoveredHex: Hex | null;
  onAction: (action: Action) => void;
};

/** `key` is the shortcut; orders without one get "". */
type Order = { key: string; label: string; action: Action; problem: string | null };

/** Special orders of a single selected unit: hold position, fortify, depots, railways, shelling (design doc 5.2, 9). */
export function OrdersPanel({ state, rules, unit, hoveredHex, onAction }: Props) {
  const type = getUnitType(rules.units, unit.typeId);
  const orders: Order[] = [];
  if (unit.guard || unit.holding) {
    orders.push({ key: "h", label: "Stop holding position", action: { type: "releaseHold", unitId: unit.id }, problem: null });
  } else if (type.attack > 0) {
    const problem = checkHold(state, unit.id);
    orders.push({
      key: "h",
      label: "Hold position for good",
      action: { type: "holdPosition", unitId: unit.id },
      problem: problem && describeRejection(problem),
    });
  }
  if (unit.aboard) {
    // At sea passengers go ashore by moving.
    if (!checkLeaveShip(state, rules, unit.id)) {
      orders.push({ key: "e", label: "Leave the ship", action: { type: "leaveShip", unitId: unit.id }, problem: null });
    }
  } else if (domainOf(type) === "land" && transportsAt(state, rules, unit.ownerId, unit.hex).length > 0) {
    const problem = checkBoard(state, rules, unit.id);
    orders.push({ key: "e", label: "Go aboard the ship", action: { type: "boardShip", unitId: unit.id }, problem: problem && describeRejection(problem) });
  }
  if (type.transportCapacity) {
    for (const passenger of unitsAt(state, unit.hex)) {
      if (domainOf(getUnitType(rules.units, passenger.typeId)) !== "land" || checkBoard(state, rules, passenger.id)) continue;
      orders.push({ key: "", label: `Take aboard: ${getUnitType(rules.units, passenger.typeId).name}`, action: { type: "boardShip", unitId: passenger.id }, problem: null });
    }
  }
  const successor = successorOf(state, rules, unit.ownerId, unit.typeId);
  if (successor) {
    const problem = checkUpgrade(state, rules, unit.id);
    orders.push({
      key: "u",
      label: `Upgrade to ${successor.name} (${upgradeCost(rules, type, successor)} gold)`,
      action: { type: "upgradeUnit", unitId: unit.id },
      problem: problem && describeRejection(problem),
    });
  }
  if (type.canFortify) {
    const problem = checkFortify(state, rules, unit.id);
    orders.push({
      key: "f",
      label: `Fortify (level ${fortificationLevel(state, unit.hex)} → ${fortificationLevel(state, unit.hex) + 1})`,
      action: { type: "fortify", unitId: unit.id },
      problem: problem && describeRejection(problem),
    });
  }
  if (type.canBuildDepot) {
    const problem = checkBuildDepot(state, rules, unit.id);
    orders.push({
      key: "d",
      label: "Build supply depot",
      action: { type: "buildDepot", unitId: unit.id },
      problem: problem && describeRejection(problem),
    });
  }
  const broken = brokenEdgesAt(state, unit.hex).length > 0;
  if (type.canRepairRail && broken) {
    const problem = checkRepairRail(state, rules, unit.id);
    orders.push({
      key: "r",
      label: "Repair the railway here",
      action: { type: "repairRail", unitId: unit.id },
      problem: problem && describeRejection(problem),
    });
  }
  if (type.attack > 0 && hasRail(state, unit.hex) && !cityAt(state, unit.hex)) {
    const problem = checkSabotage(state, rules, unit.id);
    orders.push({
      key: "x",
      label: railNetwork(withoutUnit(state, unit.id), unit.ownerId).has(hexKey(unit.hex)) ? "Destroy your own railway here" : "Destroy the railway here",
      action: { type: "sabotageRail", unitId: unit.id },
      problem: problem && describeRejection(problem),
    });
  }
  if (type.rangedAttack && hoveredHex && fortificationLevel(state, hoveredHex) > 0) {
    const problem = checkShell(state, rules, unit.id, hoveredHex);
    orders.push({
      key: "s",
      label: `Shell hovered fortification (level ${fortificationLevel(state, hoveredHex)})`,
      action: { type: "shellFortification", unitId: unit.id, hex: hoveredHex },
      problem: problem && describeRejection(problem),
    });
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      const order = orders.find((o) => o.key === e.key.toLowerCase());
      if (order && !order.problem) onAction(order.action);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (orders.length === 0) return null;
  return (
    <section className="panel">
      <h2>Special orders</h2>
      <ul className="build-list">
        {orders.map((order, i) => (
          <li key={`${order.key}${i}`}>
            <button
              type="button"
              className="build-option"
              disabled={order.problem !== null}
              title={order.problem ?? undefined}
              onClick={(e) => {
                onAction(order.action);
                e.currentTarget.blur();
              }}
            >
              <span>
                {order.label}
                {(order.key === "u" || order.key === "e") && order.problem && <span className="build-note">{order.problem}</span>}
              </span>
              <span className="muted">{order.problem ? "–" : order.key.toUpperCase()}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="muted">
        Holding gives +{rules.combat.holdPositionPercent}% defense and lasts over all turns until you move the unit; after an attack
        it is back next turn. Fortifications help whoever defends the hex.
      </p>
    </section>
  );
}
