import { useState } from "react";
import type { GameRules, GameState } from "@empire/engine";
import { getDifficulty } from "@empire/engine";
import { MAP_CHOICES, type MapChoice, type NewGameOptions } from "../game/content";

type Props = {
  state: GameState;
  rules: GameRules;
  /** Options of the running game, offered again. */
  options: NewGameOptions;
  onStart: (options: NewGameOptions) => void;
};

/** Map, opponent and difficulty of a new game. */
export function NewGamePanel({ state, rules, options, onStart }: Props) {
  const [map, setMap] = useState<MapChoice>(options.map);
  const [opponent, setOpponent] = useState(options.opponent);
  const [difficulty, setDifficulty] = useState(options.difficulty);
  const [unexplored, setUnexplored] = useState(options.unexplored);
  const [seed, setSeed] = useState("");
  /** Starting discards the running game, so it takes a second click. */
  const [confirming, setConfirming] = useState(false);
  const againstAi = state.players.some((p) => p.controller === "ai");
  const level = getDifficulty(rules, difficulty);

  const start = () => {
    if (state.turn > 1 && state.winnerId === null && !confirming) {
      setConfirming(true);
      return;
    }
    const number = Number.parseInt(seed, 10);
    onStart({ map, opponent, difficulty, unexplored, ...(Number.isFinite(number) ? { seed: Math.abs(number) } : {}) });
  };

  return (
    <section className="panel new-game">
      <h2>New game</h2>
      <p className="muted">
        Now playing: {state.map.name}
        {againstAi && `, ${getDifficulty(rules, state.difficulty)?.name ?? state.difficulty}`}
      </p>
      <label>
        Map
        <select value={map} onChange={(e) => setMap(e.target.value as MapChoice)}>
          {MAP_CHOICES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Opponent
        <select value={opponent} onChange={(e) => setOpponent(e.target.value as NewGameOptions["opponent"])}>
          <option value="ai">Computer</option>
          <option value="human">Second player at this screen</option>
        </select>
      </label>
      {opponent === "ai" && (
        <>
          <label>
            Difficulty
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              {rules.difficulty.levels.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <p className="muted">{level?.description}</p>
        </>
      )}
      <label>
        Seed
        <input
          type="text"
          inputMode="numeric"
          value={seed}
          placeholder="random"
          title="The same number gives the same map and the same dice"
          onChange={(e) => setSeed(e.target.value.replace(/\D/g, "").slice(0, 9))}
        />
      </label>
      <label className="map-option">
        <input type="checkbox" checked={unexplored} onChange={(e) => setUnexplored(e.target.checked)} />
        Start on an unexplored map
      </label>
      <button type="button" className="end-turn" onClick={start}>
        {confirming ? "Discard the running game?" : "Start new game"}
      </button>
    </section>
  );
}
