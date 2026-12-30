import type { GameRules, GroupMovePlan, Unit } from "@empire/engine";
import { describeRejection } from "../game/moveText";
import { spaceNeeded } from "../render/spaceGauge";

type Props = {
  rules: GameRules;
  /** Units that receive the order: a single unit or a command group. */
  units: readonly Unit[];
  /** The same with the passengers of ships among them, who need space as well. */
  travelling: readonly Unit[];
  /** Plan for the hovered hex, or null when nothing useful is hovered. */
  plan: GroupMovePlan | null;
  unitName: (unitId: string) => string;
  /** Why the hovered enemy cannot be attacked, if that is the case. */
  attackProblem: string | null;
  /** Explanation of the last rejected order, if any. */
  lastError: string | null;
};

export function MovePanel({ rules, units, travelling, plan, unitName, attackProblem, lastError }: Props) {
  const single = units.length === 1 ? units[0] : undefined;
  return (
    <section className="panel">
      <h2>Orders</h2>
      <p className="muted">
        {single ? `${single.movesLeft} MP left. ` : ""}Right-click a blue hex to move
        {single ? ", a red hex to attack" : ""}. {single ? "Needs" : "Together they need"} {spaceNeeded(rules, travelling)} free
        space on the hex.
      </p>
      {plan &&
        (plan.ok ? (
          single ? (
            <p className="move-ok">
              Cost {plan.moves[0]!.cost} MP, {single.movesLeft - plan.moves[0]!.cost} left after the move.
            </p>
          ) : (
            <p className="move-ok">
              Cost: {plan.moves.map((m) => `${unitName(m.unitId)} ${m.cost}`).join(", ")} MP.
            </p>
          )
        ) : (
          plan.reason !== "same-hex" && <p className="move-blocked">{describeRejection(plan, unitName)}</p>
        ))}
      {attackProblem && <p className="move-blocked">Cannot attack: {attackProblem}</p>}
      {lastError && <p className="move-blocked">Order rejected: {lastError}</p>}
    </section>
  );
}
