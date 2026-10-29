import type { GameState } from "@empire/engine";

type Props = {
  state: GameState;
  playerColors: Readonly<Record<string, string>>;
  onEndTurn: () => void;
};

export function TurnBar({ state, playerColors, onEndTurn }: Props) {
  const player = state.players.find((p) => p.id === state.currentPlayerId);
  const readyUnits = Object.values(state.units).filter(
    (u) => u.ownerId === state.currentPlayerId && u.movesLeft > 0,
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
          {readyUnits} {readyUnits === 1 ? "unit" : "units"} can still move
        </div>
      </div>
      <button type="button" className="end-turn" onClick={onEndTurn} title="End turn (Enter)">
        End Turn
      </button>
    </section>
  );
}
