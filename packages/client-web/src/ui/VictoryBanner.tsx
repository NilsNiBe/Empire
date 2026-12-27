import { useState } from "react";
import type { GameState } from "@empire/engine";

const VICTORY_TEXT = {
  conquest: "Victory by conquest: no enemy capital is left",
  science: "Scientific victory: the space program succeeded",
  culture: "Cultural victory: the empire's culture outshines all others",
} as const;

type Props = {
  state: GameState;
  /** All humans are defeated although the game is not decided yet. */
  beaten: boolean;
  playerColors: Readonly<Record<string, string>>;
  onNewGame: () => void;
  onStatistics: () => void;
};

/** Overlay on the map once the game is decided; can be hidden to look at the final map. */
export function VictoryBanner({ state, beaten, playerColors, onNewGame, onStatistics }: Props) {
  const [hidden, setHidden] = useState(false);
  if (hidden || (state.winnerId === null && !beaten)) return null;
  const winner = state.players.find((p) => p.id === state.winnerId);

  return (
    <div className="victory-overlay">
      <div className="victory-box" style={{ borderColor: state.winnerId ? playerColors[state.winnerId] : undefined }}>
        <h2>{state.winnerId ? `${winner?.name ?? state.winnerId} wins!` : "You are defeated"}</h2>
        <p className="muted">
          {state.winnerId
            ? `${VICTORY_TEXT[state.victoryCondition ?? "conquest"]} after ${state.turn} turns.`
            : `Your capital fell in turn ${state.turn}. The others fight on without you.`}
        </p>
        <div className="victory-actions">
          <button type="button" className="end-turn" onClick={onNewGame}>
            New game
          </button>
          <button type="button" className="secondary-button" onClick={onStatistics}>
            Statistics
          </button>
          <button type="button" className="secondary-button" onClick={() => setHidden(true)}>
            View map
          </button>
        </div>
      </div>
    </div>
  );
}
