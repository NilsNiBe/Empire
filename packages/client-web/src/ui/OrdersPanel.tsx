import { useEffect } from "react";
import {
  checkBuildDepot,
  checkFortify,
  checkHold,
  checkShell,
  fortificationLevel,
  getUnitType,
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

type Order = { key: string; label: string; action: Action; problem: string | null };

/** Special orders of a single selected unit: hold position, fortify, shell fortifications (design doc 5.2, 9). */
export function OrdersPanel({ state, rules, unit, hoveredHex, onAction }: Props) {
  const type = getUnitType(rules.units, unit.typeId);
  const orders: Order[] = [];
  if (type.attack > 0) {
    const problem = checkHold(state, rules, unit.id);
    orders.push({
      key: "h",
      label: "Hold position",
      action: { type: "holdPosition", unitId: unit.id },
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
        {orders.map((order) => (
          <li key={order.key}>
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
              <span>{order.label}</span>
              <span className="muted">{order.problem ? "–" : order.key.toUpperCase()}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="muted">
        Holding gives +{rules.combat.holdPositionPercent}% defense until the unit moves or attacks. Fortifications help
        whoever defends the hex.
      </p>
    </section>
  );
}
