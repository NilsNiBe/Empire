import { getTechnology, playerEpoch, researchOf, researchPath, researchPerTurn, turnsToResearch, type GameRules, type GameState } from "@empire/engine";
import { ageName } from "../game/ages";
import { describeTechnology } from "../game/effectText";

type Props = { state: GameState; rules: GameRules; onOpenTree: () => void };

/** Current research and goal in the Empire tab; the choice is made in the tree (TechTreeOverlay). */
export function ResearchPanel({ state, rules, onOpenTree }: Props) {
  const playerId = state.currentPlayerId;
  const research = researchOf(state, playerId);
  const current = research.current ? getTechnology(rules, research.current) : undefined;
  const turns = turnsToResearch(state, rules, playerId);
  const path = research.goal ? researchPath(state, rules, playerId, research.goal) : [];
  return (
    <section className="panel">
      <h2>Research</h2>
      <p className="muted">
        {ageName(rules, playerEpoch(state, rules, playerId))} · {researchPerTurn(state, rules, playerId)} points per turn
      </p>
      {current ? (
        <>
          <p>
            <strong>{current.name}</strong> · {turns === null ? "no progress" : `${turns} ${turns === 1 ? "turn" : "turns"}`}
          </p>
          <div className="progress">
            <div className="progress-fill" style={{ width: `${Math.min(100, (100 * research.progress) / current.cost)}%` }} />
          </div>
          <p className="muted">{describeTechnology(state, rules, current)}</p>
        </>
      ) : (
        <p className="move-blocked">Nothing chosen. {research.progress} points are waiting.</p>
      )}
      {path.length > 1 && <p className="muted">Goal: {path.map((t) => t.name).join(" → ")}</p>}
      <button type="button" className="secondary-button" onClick={onOpenTree} title="Open the technology tree (T)">
        Technology tree
      </button>
    </section>
  );
}
