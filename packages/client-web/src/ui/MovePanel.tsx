import type { MovePlan, Unit } from "@empire/engine";
import { describeRejection } from "../game/moveText";

type Props = {
  unit: Unit;
  /** Plan for the hovered hex, or null when nothing useful is hovered. */
  plan: MovePlan | null;
  /** Explanation of the last rejected order, if any. */
  lastError: string | null;
};

export function MovePanel({ unit, plan, lastError }: Props) {
  return (
    <section className="panel">
      <h2>Move</h2>
      <p className="muted">
        {unit.movesLeft} MP left. Right-click a highlighted hex to move.
      </p>
      {plan &&
        (plan.ok ? (
          <p className="move-ok">
            Cost {plan.cost} MP, {unit.movesLeft - plan.cost} left after the move.
          </p>
        ) : (
          plan.reason !== "same-hex" && <p className="move-blocked">{describeRejection(plan)}</p>
        ))}
      {lastError && <p className="move-blocked">Order rejected: {lastError}</p>}
    </section>
  );
}
