import { useState } from "react";
import type { GameRules, GameState } from "@empire/engine";
import { getDifficulty } from "@empire/engine";
import { MAP_CHOICES, PLAYER_COLORS, RANDOM_CIVILIZATION, type MapChoice, type NewGameOptions, type Side } from "../game/content";
import { describeEffect } from "../game/effectText";

type Props = {
  state: GameState;
  rules: GameRules;
  /** Options of the running game, offered again. */
  options: NewGameOptions;
  onStart: (options: NewGameOptions) => void;
};

/** Map, players and difficulty of a new game. */
export function NewGamePanel({ state, rules, options, onStart }: Props) {
  const [map, setMap] = useState<MapChoice>(options.map);
  const [allSides, setSides] = useState(options.sides);
  const [difficulty, setDifficulty] = useState(options.difficulty);
  const [unexplored, setUnexplored] = useState(options.unexplored);
  const [seed, setSeed] = useState("");
  /** Starting discards the running game, so it takes a second click. */
  const [confirming, setConfirming] = useState(false);
  const againstAi = state.players.some((p) => p.controller === "ai");
  const level = getDifficulty(rules, difficulty);
  const { maxPlayers } = MAP_CHOICES.find((m) => m.id === map)!;
  const sides = allSides.slice(0, maxPlayers);
  const civilizations = rules.civilizations.civilizations;
  const change = (index: number, values: Partial<Side>) =>
    setSides(
      sides.map((side, i) => {
        if (i === index) return { ...side, ...values };
        // Whoever had the color or people chosen here gets the old one of this player.
        if (values.color === side.color) return { ...side, color: sides[index]!.color };
        if (values.civilizationId === side.civilizationId && side.civilizationId !== RANDOM_CIVILIZATION) {
          return { ...side, civilizationId: sides[index]!.civilizationId };
        }
        return side;
      }),
    );
  const setCount = (count: number) => {
    const free = PLAYER_COLORS.filter((c) => !sides.some((s) => s.color === c.name));
    const more = free.slice(0, Math.max(0, count - sides.length)).map((c): Side => ({ controller: "ai", civilizationId: RANDOM_CIVILIZATION, color: c.name }));
    setSides([...sides.slice(0, count), ...more]);
  };

  const start = () => {
    if (state.turn > 1 && state.winnerId === null && !confirming) {
      setConfirming(true);
      return;
    }
    const number = Number.parseInt(seed, 10);
    onStart({ map, sides, difficulty, unexplored, ...(Number.isFinite(number) ? { seed: Math.abs(number) } : {}) });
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
      {maxPlayers > 2 && (
        <label>
          Players
          <select value={sides.length} onChange={(e) => setCount(Number(e.target.value))}>
            {Array.from({ length: maxPlayers - 1 }, (_, i) => i + 2).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      )}
      {sides.map((side, i) => {
        const civilization = civilizations.find((c) => c.id === side.civilizationId);
        const unit = rules.units.unitTypes.find((t) => t.uniqueTo === side.civilizationId);
        const who = i === 0 ? "You" : `Player ${i + 1}`;
        return (
          <fieldset key={i} className="side-choice">
            <legend>{who}</legend>
            <div className="color-choice" role="radiogroup" aria-label={`Color of ${who}`}>
              {PLAYER_COLORS.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  role="radio"
                  aria-checked={c.name === side.color}
                  aria-label={c.name}
                  title={c.name}
                  className={c.name === side.color ? "color-dot chosen" : "color-dot"}
                  style={{ background: c.color }}
                  onClick={() => change(i, { color: c.name })}
                />
              ))}
              {i > 0 && (
                <select value={side.controller} aria-label={`Who plays ${who}`} onChange={(e) => change(i, { controller: e.target.value as Side["controller"] })}>
                  <option value="ai">Computer</option>
                  <option value="human">Human</option>
                </select>
              )}
            </div>
            <select value={side.civilizationId} aria-label={`People of ${who}`} onChange={(e) => change(i, { civilizationId: e.target.value })}>
              <option value={RANDOM_CIVILIZATION}>Random people</option>
              {civilizations.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.trait})
                </option>
              ))}
            </select>
            {civilization && (
              <div className="muted">
                {civilization.effects.map(describeEffect).join(", ")}
                {unit && `; own unit: ${unit.name}`}
              </div>
            )}
          </fieldset>
        );
      })}
      {sides.some((s, i) => i > 0 && s.controller === "human") && (
        <p className="muted">Humans take turns at this screen, or you invite them under "Play online" after the start.</p>
      )}
      {sides.some((s) => s.controller === "ai") && (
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
