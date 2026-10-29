import type { MovePlan, Unit } from "@empire/engine";
import { describeRejection } from "../game/moveText";

type Props = {
  unit: Unit;
  /** Plan for the hovered hex, or null when nothing useful is hovered. */
  plan: MovePlan | null;
  /** Why the hovered enemy cannot be attacked, if that is the case. */
  attackProblem: string | null;
  /** Explanation of the last rejected order, if any. */
  lastError: string | null;
};

export function MovePanel({ unit, plan, attackProblem, lastError }: Props) {
  return (
    <section className="panel">
      <h2>Orders</h2>
      <p className="muted">
        {unit.movesLeft} MP left. Right-click a blue hex to move, a red hex to attack.
      </p>
      {plan &&
        (plan.ok ? (
          <p className="move-ok">
            Cost {plan.cost} MP, {unit.movesLeft - plan.cost} left after the move.
          </p>
        ) : (
          plan.reason !== "same-hex" && <p className="move-blocked">{describeRejection(plan)}</p>
        ))}
      {attackProblem && <p className="move-blocked">Cannot attack: {attackProblem}</p>}
      {lastError && <p className="move-blocked">Order rejected: {lastError}</p>}
    </section>
  );
}
