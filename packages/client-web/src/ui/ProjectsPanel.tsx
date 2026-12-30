import { useState } from "react";
import { canBuildRail, citiesLinkedToCapital, getTechnology, hexToOffset, parseHexKey, planRailProject, railNetwork, type Action, type GameRules, type GameState } from "@empire/engine";
import { describeRejection } from "../game/moveText";

type Props = {
  state: GameState;
  rules: GameRules;
  onAction: (action: Action) => void;
};

/** Infrastructure projects of the player to move (design doc 10.2): order a railway from a city to another one or to a depot. */
export function ProjectsPanel({ state, rules, onAction }: Props) {
  const own = Object.values(state.cities).filter((c) => c.ownerId === state.currentPlayerId);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const fromId = own.some((c) => c.id === from) ? from : (own[0]?.id ?? "");
  const depots = Object.keys(state.depots).filter((key) => state.depots[key] === state.currentPlayerId);
  const ends = [...own.map((c) => c.id), ...depots];
  const toId = ends.includes(to) ? to : (ends.find((id) => id !== fromId) ?? "");
  const plan = fromId && toId ? planRailProject(state, rules, fromId, toId) : null;
  const projects = Object.values(state.projects).filter((p) => p.ownerId === state.currentPlayerId);
  const cityName = (id: string) => {
    if (state.cities[id]) return state.cities[id].name;
    const { col, row } = hexToOffset(parseHexKey(id));
    return `Depot (${col}, ${row})`;
  };
  const linked = citiesLinkedToCapital(state, state.currentPlayerId);
  const torn = Object.keys(state.brokenRails).length;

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
      <p className="muted">
        {linked.length > 0
          ? `Joined to the capital: ${linked.map(cityName).join(", ")} (+${linked.length * rules.supply.railLinkSupply} supply).`
          : "No city is joined to the capital by rail."}{" "}
        Your railway carries supply along its whole length ({railNetwork(state, state.currentPlayerId).size} hexes).
        {torn > 0 && " Torn-up track is red on the map: pioneers repair it for free (R), a new project for gold."}
      </p>
      {!canBuildRail(state, rules, state.currentPlayerId) ? (
        <p className="muted">New railways need the technology {getTechnology(rules, rules.economy.railTechnology)?.name}.</p>
      ) : ends.length >= 2 ? (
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
            <select value={toId} onChange={(e) => setTo(e.target.value)} aria-label="To city or depot">
              {ends.map((id) => (
                <option key={id} value={id}>
                  {cityName(id)}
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
        <p className="muted">Railways lead from a city to another of your cities or to a supply depot.</p>
      )}
    </details>
  );
}
