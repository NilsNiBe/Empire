import { useCallback, useEffect, useState } from "react";
import type { GameState } from "@empire/engine";
import { defaultSaveName, newSlotId, restoreGame, storeGame } from "../game/saves";
import type { Platform, SaveSlotInfo } from "../platform";

type Props = {
  platform: Platform;
  state: GameState;
  scenarioId: string;
  /** Changes whenever saves were written elsewhere (e.g. autosave), to refresh the list. */
  savesVersion: number;
  onLoad: (state: GameState) => void;
  onNewGame: () => void;
};

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "short", timeStyle: "short" });

export function SavePanel({ platform, state, scenarioId, savesVersion, onLoad, onNewGame }: Props) {
  const [slots, setSlots] = useState<SaveSlotInfo[]>([]);
  const [name, setName] = useState("");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  /** Id of the slot (or "new-game") waiting for a second click to confirm. */
  const [confirming, setConfirming] = useState<string | null>(null);

  const refresh = useCallback(() => {
    platform.saves.list().then(setSlots, (e: unknown) => setMessage({ kind: "error", text: `Cannot read saves: ${e}` }));
  }, [platform]);

  useEffect(refresh, [refresh, savesVersion]);

  const save = async () => {
    try {
      const info = await storeGame(platform.saves, state, scenarioId, {
        id: newSlotId(),
        name: name.trim() || defaultSaveName(state),
        autosave: false,
      });
      setName("");
      setMessage({ kind: "ok", text: `Saved "${info.name}".` });
      refresh();
    } catch (e) {
      setMessage({ kind: "error", text: `Saving failed: ${e}` });
    }
  };

  const load = async (slot: SaveSlotInfo) => {
    const result = await restoreGame(platform.saves, slot.id);
    if (result.ok) {
      onLoad(result.state);
      setMessage({ kind: "ok", text: `Loaded "${slot.name}".` });
    } else {
      setMessage({ kind: "error", text: result.message });
    }
  };

  const remove = async (slot: SaveSlotInfo) => {
    if (confirming !== slot.id) {
      setConfirming(slot.id);
      return;
    }
    setConfirming(null);
    await platform.saves.remove(slot.id);
    refresh();
  };

  const newGame = () => {
    if (confirming !== "new-game") {
      setConfirming("new-game");
      return;
    }
    setConfirming(null);
    onNewGame();
    setMessage({ kind: "ok", text: "Started a new game." });
  };

  return (
    <details className="panel save-panel">
      <summary>
        Game ({slots.length} {slots.length === 1 ? "save" : "saves"})
      </summary>
      {!platform.persistentSaves && (
        <p className="move-blocked">This browser blocks IndexedDB: saves are lost when the page reloads.</p>
      )}
      <div className="save-row">
        <input
          type="text"
          value={name}
          placeholder={defaultSaveName(state)}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void save()}
          aria-label="Save name"
        />
        <button type="button" className="secondary-button" onClick={() => void save()}>
          Save
        </button>
      </div>
      {message && <p className={message.kind === "ok" ? "move-ok" : "move-blocked"}>{message.text}</p>}
      <ul className="save-list">
        {slots.map((slot) => (
          <li key={slot.id}>
            <div>
              <div>{slot.autosave ? `Autosave – ${slot.name}` : slot.name}</div>
              <div className="muted">
                Turn {slot.turn} · {slot.currentPlayerName} · {dateFormat.format(new Date(slot.savedAt))}
              </div>
            </div>
            <button type="button" className="secondary-button" onClick={() => void load(slot)}>
              Load
            </button>
            <button type="button" className="icon-button" title="Delete save" onClick={() => void remove(slot)}>
              {confirming === slot.id ? "Delete?" : "×"}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="secondary-button" onClick={newGame}>
        {confirming === "new-game" ? "Click again to discard the current game" : "New game"}
      </button>
    </details>
  );
}
