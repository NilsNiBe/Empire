import {
  checkSetGovernment,
  getTechnology,
  governmentChangeCost,
  governmentOf,
  type GameRules,
  type GameState,
} from "@empire/engine";
import { describeEffect } from "../game/effectText";

type Props = {
  state: GameState;
  rules: GameRules;
  onAdopt: (governmentId: string) => void;
};

/** Government of the player to move and the ones it could adopt (design doc 13, phase 4). */
export function GovernmentPanel({ state, rules, onAdopt }: Props) {
  const playerId = state.currentPlayerId;
  const current = governmentOf(state, rules, playerId);
  const cost = governmentChangeCost(state, rules, playerId);
  const effects = (g: { effects: readonly { kind: string; amount: number }[] }) =>
    g.effects.length > 0 ? g.effects.map(describeEffect).join(", ") : "no special effects";

  return (
    <details className="panel">
      <summary>Government: {current.name}</summary>
      <p className="muted">{effects(current)}</p>
      <ul className="build-list">
        {rules.governments.governments
          .filter((g) => g.id !== current.id)
          .map((g) => {
            const problem = checkSetGovernment(state, rules, g.id);
            const needs = g.requires ? getTechnology(rules, g.requires)?.name : undefined;
            return (
              <li key={g.id}>
                <button
                  type="button"
                  className="build-option"
                  disabled={problem !== null}
                  onClick={(e) => {
                    onAdopt(g.id);
                    e.currentTarget.blur();
                  }}
                >
                  <span>
                    {g.name} <span className="muted">· {effects(g)}</span>
                  </span>
                  <span className="muted">
                    {problem?.reason === "tech-missing" ? `needs ${needs}` : `${cost} gold`}
                  </span>
                </button>
              </li>
            );
          })}
      </ul>
    </details>
  );
}
