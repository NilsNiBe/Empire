import { checkHold, type GameRules, type GameState, type Unit } from "@empire/engine";

type Props = {
  state: GameState;
  rules: GameRules;
  units: readonly Unit[];
  onHold: () => void;
  onSkip: () => void;
};

/** For units that stay on purpose, so that they are not taken for forgotten ones. */
export function StayPanel({ state, rules, units, onHold, onSkip }: Props) {
  const canHold = units.some((u) => checkHold(state, rules, u.id) === null);
  return (
    <section className="panel">
      <h2>Stay here</h2>
      <div className="new-game-row">
        {units.length > 1 && (
          <button type="button" className="secondary-button" disabled={!canHold} onClick={onHold} title="Defense bonus until they move (H)">
            All hold position (H)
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
