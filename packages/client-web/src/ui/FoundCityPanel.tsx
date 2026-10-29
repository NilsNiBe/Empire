import { useEffect, useState } from "react";
import { checkFoundCity, suggestCityName, type GameRules, type GameState, type Unit } from "@empire/engine";
import { describeRejection } from "../game/moveText";

type Props = {
  state: GameState;
  rules: GameRules;
  unit: Unit;
  onFound: (name: string) => void;
};

/** Shown for a selected settlers unit: name the city and found it where the unit stands. */
export function FoundCityPanel({ state, rules, unit, onFound }: Props) {
  const suggestion = suggestCityName(state, rules);
  const [name, setName] = useState(suggestion);
  useEffect(() => setName(suggestion), [unit.id, suggestion]);

  const problem = checkFoundCity(state, rules, unit.id, name);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "b" || e.target instanceof HTMLInputElement || problem) return;
      onFound(name);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [name, problem, onFound]);

  return (
    <section className="panel">
      <h2>Found a city</h2>
      <div className="save-row">
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} aria-label="City name" />
        <button type="button" className="secondary-button" disabled={problem !== null} onClick={() => onFound(name)}>
          Found (B)
        </button>
      </div>
      {problem ? (
        <p className="move-blocked">{describeRejection(problem)}</p>
      ) : (
        <p className="muted">The settlers become a city on this hex.</p>
      )}
    </section>
  );
}
