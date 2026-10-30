import { useCallback, useEffect, useState } from "react";
import type { GameRules, GameState, Mod } from "@empire/engine";
import { ModsPanel } from "./ModsPanel";
import { defaultSaveName, exportGame, importGame, newSlotId, restoreGame, storeGame } from "../game/saves";
import type { Platform, SaveSlotInfo } from "../platform";

type Props = {
  platform: Platform;
  state: GameState;
  scenarioId: string;
  /** Changes whenever saves were written elsewhere (e.g. autosave), to refresh the list. */
  savesVersion: number;
  /** Mods of the running game, saved along with it. */
  mods: readonly Mod[];
  onLoad: (state: GameState, mods: readonly Mod[]) => void;
  onStartWithMods: (mods: readonly Mod[]) => void;
  baseRules: GameRules;
  onNewGame: (blueIsAi: boolean) => void;
  onSetAi: (playerId: string, ai: boolean) => void;
};

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "short", timeStyle: "short" });

export function SavePanel(props: Props) {
  const { platform, state, scenarioId, savesVersion, mods, onLoad, onNewGame, onSetAi } = props;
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
      }, new Date(), mods);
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
      onLoad(result.state, result.mods);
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

  const newGame = (blueIsAi: boolean) => {
    const id = blueIsAi ? "new-ai" : "new-hotseat";
    if (confirming !== id) {
      setConfirming(id);
      return;
    }
    setConfirming(null);
    onNewGame(blueIsAi);
    setMessage({ kind: "ok", text: blueIsAi ? "Started a new game against the AI." : "Started a new hotseat game." });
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
      <div className="ai-toggles">
        {state.players.slice(1).map((p) => (
          <label key={p.id}>
            <input type="checkbox" checked={p.controller === "ai"} onChange={(e) => onSetAi(p.id, e.target.checked)} />
            {p.name} is played by the AI
          </label>
        ))}
      </div>
      <div className="new-game-row">
        <button type="button" className="secondary-button" onClick={() => newGame(true)}>
          {confirming === "new-ai" ? "Discard game?" : "New game vs AI"}
        </button>
        <button type="button" className="secondary-button" onClick={() => newGame(false)}>
          {confirming === "new-hotseat" ? "Discard game?" : "New hotseat game"}
        </button>
      </div>
      <div className="mods">
        <h3>Play by file</h3>
        <p className="muted">
          Export the game after your turn and send the file to the other player; they import it and play their turn.
          Each side sees only its own view.
        </p>
        <div className="new-game-row">
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              const file = exportGame(state, scenarioId, mods);
              platform.exportFile(file.name, file.content);
              setMessage({ kind: "ok", text: `Exported ${file.name}.` });
            }}
          >
            Export save file
          </button>
        </div>
        <input
          type="file"
          accept=".json,application/json"
          aria-label="Import save file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            void file.text().then((content) => {
              const result = importGame(content);
              if (result.ok) {
                onLoad(result.state, result.mods);
                setMessage({ kind: "ok", text: `Imported ${file.name}.` });
              } else {
                setMessage({ kind: "error", text: result.message });
              }
            });
          }}
        />
      </div>
      <ModsPanel baseRules={props.baseRules} activeMods={mods} onStart={props.onStartWithMods} />
    </details>
  );
}
