type Props = {
  playerName: string;
  color: string | undefined;
  onStart: () => void;
};

/** Hotseat: hides the map until the next player is at the screen, so nobody sees the other side's view. */
export function HandoverScreen({ playerName, color, onStart }: Props) {
  return (
    <div className="victory-overlay handover-overlay">
      <div className="victory-box" style={{ borderColor: color }}>
        <h2>{playerName}'s turn</h2>
        <p className="muted">Hand over the screen, then start your turn.</p>
        <div className="victory-actions">
          <button type="button" className="end-turn" onClick={onStart} autoFocus>
            Start turn
          </button>
        </div>
      </div>
    </div>
  );
}
