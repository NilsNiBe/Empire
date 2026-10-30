import { useState } from "react";
import type { GameState } from "@empire/engine";

const VICTORY_TEXT = {
  conquest: "Victory by conquest: the enemy capital has fallen",
  science: "Scientific victory: the space program succeeded",
  culture: "Cultural victory: the empire's culture outshines all others",
} as const;

type Props = {
  state: GameState;
  playerColors: Readonly<Record<string, string>>;
  onNewGame: () => void;
};

/** Overlay on the map once the game is decided; can be hidden to look at the final map. */
export function VictoryBanner({ state, playerColors, onNewGame }: Props) {
  const [hidden, setHidden] = useState(false);
  if (hidden || state.winnerId === null) return null;
  const winner = state.players.find((p) => p.id === state.winnerId);

  return (
    <div className="victory-overlay">
      <div className="victory-box" style={{ borderColor: playerColors[state.winnerId] }}>
        <h2>{winner?.name ?? state.winnerId} wins!</h2>
        <p className="muted">{VICTORY_TEXT[state.victoryCondition ?? "conquest"]} after {state.turn} turns.</p>
        <div className="victory-actions">
          <button type="button" className="end-turn" onClick={onNewGame}>
            New game
          </button>
          <button type="button" className="secondary-button" onClick={() => setHidden(true)}>
            View map
          </button>
        </div>
      </div>
    </div>
  );
}
