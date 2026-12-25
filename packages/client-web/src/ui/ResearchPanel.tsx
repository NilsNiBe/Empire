import { describeTechnology } from "../game/effectText";
import {
  availableTechs,
  getTechnology,
  playerEpoch,
  researchOf,
  researchPerTurn,
  turnsToResearch,
  type GameRules,
  type GameState,
} from "@empire/engine";

type Props = {
  state: GameState;
  rules: GameRules;
  onSetResearch: (techId: string | null) => void;
};

/** Research of the player to move: technology tree with epochs and effects (design doc 13, phase 4). */
export function ResearchPanel({ state, rules, onSetResearch }: Props) {
  const playerId = state.currentPlayerId;
  const research = researchOf(state, playerId);
  const current = research.current ? getTechnology(rules, research.current) : undefined;
  const perTurn = researchPerTurn(state, rules, playerId);
  const turns = turnsToResearch(state, rules, playerId);
  const epoch = rules.technologies.epochs[playerEpoch(state, rules, playerId) - 1];
  const options = availableTechs(state, rules, playerId);

  return (
    <details className="panel research-panel" open={!current}>
      <summary>
        Research: {current ? `${current.name} (${turns} ${turns === 1 ? "turn" : "turns"})` : "nothing"} · {perTurn}/turn ·{" "}
        {epoch}
      </summary>
      {current ? (
        <>
          <div className="progress">
            <div className="progress-fill" style={{ width: `${Math.min(100, (100 * research.progress) / current.cost)}%` }} />
          </div>
          <p className="muted">
            {current.name}: {research.progress}/{current.cost}, {describeTechnology(state, rules, current)}
          </p>
        </>
      ) : (
        <p className="muted">{research.progress} points collected; they count towards the next technology.</p>
      )}
      {options.length > 0 ? (
        <ul className="build-list">
          {options.map((tech) => {
            const needed = Math.max(0, tech.cost - research.progress);
            const techTurns = perTurn > 0 ? Math.max(1, Math.ceil(needed / perTurn)) : null;
            return (
              <li key={tech.id}>
                <button
                  type="button"
                  className={tech.id === research.current ? "build-option active" : "build-option"}
                  onClick={(e) => {
                    onSetResearch(tech.id);
                    e.currentTarget.blur();
                  }}
                  title={describeTechnology(state, rules, tech)}
                >
                  <span>
                    {tech.name} <span className="muted">· {describeTechnology(state, rules, tech)}</span>
                  </span>
                  <span className="muted">
                    {tech.cost} · {techTurns === null ? "–" : `${techTurns} ${techTurns === 1 ? "turn" : "turns"}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">Every technology is known.</p>
      )}
      {research.known.length > 0 && (
        <p className="muted">Known: {research.known.map((id) => getTechnology(rules, id)?.name ?? id).join(", ")}</p>
      )}
    </details>
  );
}
