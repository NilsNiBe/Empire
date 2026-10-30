import { useState } from "react";
import { applyMods, checkMod, type GameRules, type Mod } from "@empire/engine";

type Props = {
  baseRules: GameRules;
  activeMods: readonly Mod[];
  onStart: (mods: readonly Mod[]) => void;
};

/** Load a mod file (JSON) and start a new game with it (design doc 13, phase 5). */
export function ModsPanel({ baseRules, activeMods, onStart }: Props) {
  const [loaded, setLoaded] = useState<Mod | null>(null);
  const [problems, setProblems] = useState<string[]>([]);

  const read = async (file: File) => {
    try {
      const raw: unknown = JSON.parse(await file.text());
      const shape = checkMod(raw, baseRules);
      if (shape.length > 0) {
        setLoaded(null);
        setProblems(shape);
        return;
      }
      const mod = raw as Mod;
      setLoaded(mod);
      setProblems(applyMods(baseRules, [mod]).problems.map((p) => p.problem));
    } catch {
      setLoaded(null);
      setProblems(["The file is not valid JSON."]);
    }
  };

  return (
    <div className="mods">
      <h3>Mods</h3>
      <p className="muted">
        Active: {activeMods.length > 0 ? activeMods.map((m) => m.name).join(", ") : "none"}. A mod is a JSON file that
        adds or replaces rule data (see packages/data/mods).
      </p>
      <input
        type="file"
        accept=".json,application/json"
        aria-label="Mod file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void read(file);
        }}
      />
      {problems.map((p) => (
        <p key={p} className="move-blocked">
          {p}
        </p>
      ))}
      {loaded && problems.length === 0 && (
        <>
          <p className="muted">
            {loaded.name}: {loaded.description ?? "no description"}
          </p>
          <button type="button" className="secondary-button" onClick={() => onStart([loaded])}>
            New game with {loaded.name}
          </button>
        </>
      )}
      {activeMods.length > 0 && (
        <button type="button" className="secondary-button" onClick={() => onStart([])}>
          New game without mods
        </button>
      )}
    </div>
  );
}
