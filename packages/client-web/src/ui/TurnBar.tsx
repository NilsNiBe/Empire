import {
  accessibleResources,
  activeEvents,
  currentSeason,
  availableTechs,
  civilizationOf,
  getResource,
  cityStability,
  playerBudget,
  researchOf,
  supplyDemand,
  supplyPool,
  treasury,
  type GameRules,
  type GameState,
} from "@empire/engine";

type Props = {
  state: GameState;
  rules: GameRules;
  playerColors: Readonly<Record<string, string>>;
  onEndTurn: () => void;
};

export function TurnBar({ state, rules, playerColors, onEndTurn }: Props) {
  if (state.winnerId !== null) {
    const winner = state.players.find((p) => p.id === state.winnerId);
    return (
      <section className="turn-bar" style={{ borderColor: playerColors[state.winnerId] }}>
        <div>
          <div className="turn-label">Game over after turn {state.turn}</div>
          <div className="turn-player">
            <span className="swatch" style={{ background: playerColors[state.winnerId] }} />
            {winner?.name ?? state.winnerId} wins
          </div>
        </div>
      </section>
    );
  }

  const player = state.players.find((p) => p.id === state.currentPlayerId);
  if (player?.controller === "ai") {
    return (
      <section className="turn-bar" style={{ borderColor: playerColors[state.currentPlayerId] }}>
        <div>
          <div className="turn-label">Turn {state.turn}</div>
          <div className="turn-player">
            <span className="swatch" style={{ background: playerColors[state.currentPlayerId] }} />
            {player.name} (AI) is playing…
          </div>
        </div>
      </section>
    );
  }
  const readyUnits = Object.values(state.units).filter(
    (u) => u.ownerId === state.currentPlayerId && u.movesLeft > 0,
  ).length;
  const researchIdle =
    researchOf(state, state.currentPlayerId).current === null && availableTechs(state, rules, state.currentPlayerId).length > 0;
  const civilization = civilizationOf(state, rules, state.currentPlayerId);
  const events = activeEvents(state, rules);
  const gold = treasury(state, state.currentPlayerId);
  const resources = [...accessibleResources(state, rules, state.currentPlayerId)].sort();
  const net = playerBudget(state, rules, state.currentPlayerId).net;
  const pool = supplyPool(state, rules, state.currentPlayerId);
  const demand = supplyDemand(state, rules, state.currentPlayerId);
  const troubled = Object.values(state.cities).filter(
    (c) => c.ownerId === state.currentPlayerId && cityStability(state, rules, c).level.id !== "content",
  ).length;
  const idleCities = Object.values(state.cities).filter(
    (c) => c.ownerId === state.currentPlayerId && c.producing === null,
  ).length;

  return (
    <section className="turn-bar" style={{ borderColor: playerColors[state.currentPlayerId] }}>
      <div>
        <div className="turn-label">Turn {state.turn}</div>
        <div className="turn-player">
          <span className="swatch" style={{ background: playerColors[state.currentPlayerId] }} />
          {player?.name ?? state.currentPlayerId}
        </div>
        <div className="muted">
          {currentSeason(state, rules).name}
          {events.length > 0 && ` · ${events.map((e) => e.name).join(", ")}`}
        </div>
        {civilization && (
          <div className="muted">
            {civilization.name} · {civilization.trait}
          </div>
        )}
        <div className="muted">
          {readyUnits} {readyUnits === 1 ? "unit" : "units"} can still move
        </div>
        <div className={gold < 0 ? "turn-warning" : "muted"}>
          Gold {gold} ({net >= 0 ? "+" : ""}
          {net}/turn)
        </div>
        <div className={demand > pool ? "turn-warning" : "muted"}>
          Supply {demand} / {pool}
        </div>
        <div className="muted">
          Resources:{" "}
          {resources.length > 0 ? resources.map((id) => getResource(rules, id)?.name ?? id).join(", ") : "none"}
        </div>
        {researchIdle && <div className="turn-warning">No research chosen</div>}
        {troubled > 0 && (
          <div className="turn-warning">
            {troubled} {troubled === 1 ? "city is" : "cities are"} unstable
          </div>
        )}
        {idleCities > 0 && (
          <div className="turn-warning">
            {idleCities} {idleCities === 1 ? "city builds" : "cities build"} nothing
          </div>
        )}
      </div>
      <button type="button" className="end-turn" onClick={onEndTurn} title="End turn (Enter)">
        End Turn
      </button>
    </section>
  );
}
