import { checkHold, type GameState, type Unit } from "@empire/engine";

type Props = {
  state: GameState;
  units: readonly Unit[];
  onHold: () => void;
  onSkip: () => void;
};

/** For units that stay on purpose, so that they are not taken for forgotten ones. */
export function StayPanel({ state, units, onHold, onSkip }: Props) {
  const canHold = units.some((u) => checkHold(state, u.id) === null);
  const allHold = units.every((u) => u.guard || u.holding);
  return (
    <section className="panel">
      <h2>Stay here</h2>
      <div className="new-game-row">
        {units.length > 1 && (
          <button type="button" className="secondary-button" disabled={!canHold && !allHold} onClick={onHold} title="Defense bonus, every turn until they are moved (H)">
            {allHold ? "All stop holding (H)" : "All hold position (H)"}
          </button>
        )}
        <button type="button" className="secondary-button" onClick={onSkip} title="No orders this turn, on to the next unit (Space)">
          Skip this turn (Space)
        </button>
      </div>
      <p className="muted">Units that hold their position are never reported as forgotten, skipped ones not until next turn.</p>
    </section>
  );
}
