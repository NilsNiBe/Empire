import { useEffect } from "react";
import { type GameRules, type GameState } from "@empire/engine";
import { ageName, ageOffers, ageStory, type NewAge } from "../game/ages";
import { CitySkyline } from "./CitySkyline";
import { ProductionIcon } from "./UnitIcon";

type Props = {
  age: NewAge;
  state: GameState;
  rules: GameRules;
  playerColors: Readonly<Record<string, string>>;
  onOpenTree: () => void;
  onClose: () => void;
};

/** Announces that a player has entered a new age, and what its technologies will bring. */
export function AgeOverlay({ age, state, rules, playerColors, onOpenTree, onClose }: Props) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  const color = playerColors[age.playerId];
  const { units, buildings, wonders } = ageOffers(state, rules, age.playerId, age.epoch);
  const player = state.players.find((p) => p.id === age.playerId);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="overlay-box age-box" role="dialog" aria-label="A new age begins" style={{ borderColor: color }} onClick={(e) => e.stopPropagation()}>
        <div className="age-picture">
          <CitySkyline epoch={age.epoch} population={rules.cities.maxPopulation} width={340} />
        </div>
        <p className="muted">{player?.name} enters a new age</p>
        <h2>{ageName(rules, age.epoch)}</h2>
        <p>{ageStory(age.epoch)}</p>
        <h3>What this age can bring</h3>
        <ul className="age-offers">
          {units.map((u) => (
            <li key={u.id}>
              <ProductionIcon producing={u.id} kind="unit" color={color} width={30} /> <span>{u.name}</span>
            </li>
          ))}
          {buildings.map((b) => (
            <li key={b.id}>
              <ProductionIcon producing={b.id} kind="building" color={undefined} width={30} /> <span>{b.name}</span>
            </li>
          ))}
          {wonders.map((w) => (
            <li key={w.id}>
              <ProductionIcon producing={w.id} kind="wonder" color={undefined} width={30} /> <span>{w.name}</span>
            </li>
          ))}
        </ul>
        <div className="victory-actions">
          <button type="button" className="end-turn" onClick={onClose} autoFocus>
            Continue
          </button>
          <button type="button" className="secondary-button" onClick={onOpenTree}>
            Technology tree
          </button>
        </div>
      </div>
    </div>
  );
}
