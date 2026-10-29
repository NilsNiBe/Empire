import { useState } from "react";
import { planRailProject, type Action, type GameRules, type GameState } from "@empire/engine";
import { describeRejection } from "../game/moveText";

type Props = {
  state: GameState;
  rules: GameRules;
  onAction: (action: Action) => void;
};

/** Infrastructure projects of the player to move (design doc 10.2): order a railway between two own cities. */
export function ProjectsPanel({ state, rules, onAction }: Props) {
  const own = Object.values(state.cities).filter((c) => c.ownerId === state.currentPlayerId);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const fromId = own.some((c) => c.id === from) ? from : (own[0]?.id ?? "");
  const toId = own.some((c) => c.id === to) ? to : (own[1]?.id ?? "");
  const plan = fromId && toId ? planRailProject(state, rules, fromId, toId) : null;
  const projects = Object.values(state.projects).filter((p) => p.ownerId === state.currentPlayerId);
  const cityName = (id: string) => state.cities[id]?.name ?? id;

  return (
    <details className="panel">
      <summary>Infrastructure ({projects.length} running)</summary>
      {projects.map((p) => (
        <div key={p.id} className="save-row">
          <span>
            Railway {cityName(p.fromCityId)} – {cityName(p.toCityId)}
          </span>
          <button
            type="button"
            className="icon-button"
            title="Cancel project"
            onClick={() => onAction({ type: "cancelProject", projectId: p.id })}
          >
            ×
          </button>
        </div>
      ))}
      {own.length >= 2 ? (
        <>
          <div className="save-row">
            <select value={fromId} onChange={(e) => setFrom(e.target.value)} aria-label="From city">
              {own.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <span>→</span>
            <select value={toId} onChange={(e) => setTo(e.target.value)} aria-label="To city">
              {own.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          {plan && "reason" in plan ? (
            <p className="move-blocked">{describeRejection(plan)}</p>
          ) : (
            plan && (
              <>
                <p className="muted">
                  {plan.newSegments} new segments, {plan.goldCost} gold, about {plan.turns}{" "}
                  {plan.turns === 1 ? "turn" : "turns"}. Gold is paid as the track is laid; the project waits when the
                  treasury is empty.
                </p>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => onAction({ type: "startRailProject", fromCityId: fromId, toCityId: toId })}
                >
                  Build railway
                </button>
              </>
            )
          )}
        </>
      ) : (
        <p className="muted">Railways connect two of your cities.</p>
      )}
    </details>
  );
}
