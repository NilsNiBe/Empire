import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { buyCost, checkBuy, cityFood, productionKind, turnsToComplete, type Action, type City, type GameRules, type GameState } from "@empire/engine";
import { cityChoices, turnsText } from "../game/cityChoices";
import { growthText } from "../game/populationText";
import { productionName } from "./CityOverview";
import { ProductionIcon } from "./UnitIcon";

type Props = {
  state: GameState;
  rules: GameRules;
  city: City;
  /** Pointer position in the window. */
  at: { readonly x: number; readonly y: number };
  color: string | undefined;
  onAction: (action: Action) => void;
  onOpenCity: (cityId: string) => void;
  onOpenTree: () => void;
  onOpenTerrain: () => void;
  onClose: () => void;
};

/** Distance the menu keeps from the window edges. */
const MARGIN = 8;

/** Right-click menu of an own city: choose the production without leaving the map. */
export function CityMenu({ state, rules, city, at, color, onAction, onOpenCity, onOpenTree, onOpenTerrain, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ left: at.x, top: at.y });
  const choices = cityChoices(state, rules, city);
  const open = choices.filter((c) => c.lack === null);
  const lockedCount = choices.length - open.length;
  const cost = buyCost(rules, city);

  // Keep the whole menu inside the window.
  useLayoutEffect(() => {
    const box = ref.current!.getBoundingClientRect();
    setPlace({
      left: Math.max(MARGIN, Math.min(at.x, window.innerWidth - box.width - MARGIN)),
      top: Math.max(MARGIN, Math.min(at.y, window.innerHeight - box.height - MARGIN)),
    });
  }, [at]);

  useEffect(() => {
    const items = () => [...ref.current!.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    (ref.current!.querySelector<HTMLButtonElement>("[aria-checked=true]") ?? items()[0])?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      // The menu has the keyboard to itself: Escape must not clear the selection behind it.
      e.stopPropagation();
      if (e.key === "Escape") onClose();
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const all = items();
      const index = all.indexOf(document.activeElement as HTMLButtonElement);
      all[(index + (e.key === "ArrowDown" ? 1 : all.length - 1)) % all.length]?.focus();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  /** Runs an entry and closes the menu. */
  const pick = (run: () => void) => () => {
    onClose();
    run();
  };

  return (
    <div className="menu-backdrop" onPointerDown={onClose} onContextMenu={(e) => e.preventDefault()}>
      <div ref={ref} className="city-menu" role="menu" aria-label={`Production of ${city.name}`} style={place} onPointerDown={(e) => e.stopPropagation()}>
        <div className="menu-head">
          <strong>
            {city.name} <span className="muted">· size {city.population}</span>
          </strong>
          <span className="muted">
            {productionName(rules, city)}
            {city.producing && ` · ${turnsText(turnsToComplete(state, rules, city))}`}
          </span>
          <span className="growth-line">{growthText(city, cityFood(state, rules, city))}</span>
        </div>
        {open.map((c) => (
          <button
            key={c.id}
            type="button"
            role="menuitemradio"
            aria-checked={c.id === city.producing}
            className={c.id === city.producing ? "menu-item active" : "menu-item"}
            title={c.detail}
            onClick={pick(() => onAction({ type: "setProduction", cityId: city.id, unitTypeId: c.id }))}
          >
            <ProductionIcon producing={c.id} kind={c.kind} color={color} width={24} />
            <span className="menu-name">
              {c.name}
              {c.note && <span className="menu-note">{c.note}</span>}
            </span>
            <span className="build-turns">{turnsText(c.turns)}</span>
          </button>
        ))}
        <hr />
        {city.producing && cost > 0 && (
          <button
            type="button"
            role="menuitem"
            className="menu-item"
            disabled={checkBuy(state, rules, city.id) !== null}
            onClick={pick(() => onAction({ type: "buyUnit", cityId: city.id }))}
          >
            <span className="menu-name">Buy {productionKind(rules, city.producing) === "wonder" ? "the wonder" : productionName(rules, city)}</span>
            <span className="build-turns">{cost} gold</span>
          </button>
        )}
        {city.producing && (
          <button type="button" role="menuitem" className="menu-item" onClick={pick(() => onAction({ type: "setProduction", cityId: city.id, unitTypeId: null }))}>
            <span className="menu-name">Stop production</span>
          </button>
        )}
        <button type="button" role="menuitem" className="menu-item" onClick={pick(() => onOpenCity(city.id))}>
          <span className="menu-name">Open city</span>
        </button>
        <button type="button" role="menuitem" className="menu-item" onClick={pick(onOpenTerrain)}>
          <span className="menu-name">Terrain</span>
        </button>
        {lockedCount > 0 && (
          <button type="button" role="menuitem" className="menu-item" onClick={pick(onOpenTree)}>
            <span className="menu-name">Research more ({lockedCount} not available yet)</span>
          </button>
        )}
      </div>
    </div>
  );
}
