import { cityFood, getBuilding, getUnitType, getWonder, productionCost, productionKind, turnsToComplete, type City, type GameRules, type GameState } from "@empire/engine";
import { growthText } from "../game/populationText";
import { ProductionIcon } from "./UnitIcon";

type Props = {
  state: GameState;
  rules: GameRules;
  playerColors: Readonly<Record<string, string>>;
  onSelectCity: (cityId: string) => void;
  /** Right click: production menu at the pointer. */
  onOpenMenu: (cityId: string, at: { readonly x: number; readonly y: number }) => void;
};

/** Name of what a city builds. */
export function productionName(rules: GameRules, city: City): string {
  if (!city.producing) return "Nothing";
  return (getWonder(rules, city.producing) ?? getBuilding(rules, city.producing))?.name ?? getUnitType(rules.units, city.producing).name;
}

/** Every own city with its production; a click opens the city to change it. */
export function CityOverview({ state, rules, playerColors, onSelectCity, onOpenMenu }: Props) {
  const cities = Object.values(state.cities)
    .filter((c) => c.ownerId === state.currentPlayerId)
    // Cities that wait for a decision first, then the capital.
    .sort((a, b) => Number(a.producing !== null) - Number(b.producing !== null) || Number(b.capital) - Number(a.capital) || a.name.localeCompare(b.name));
  return (
    <section className="panel">
      <h2>Cities ({cities.length})</h2>
      <ul className="build-list">
        {cities.map((city) => {
          const turns = turnsToComplete(state, rules, city);
          const share = city.producing ? Math.min(100, (100 * city.progress) / productionCost(rules, city.producing)) : 0;
          return (
            <li key={city.id}>
              <button type="button" className={city.producing ? "build-row" : "build-row attention"} onClick={() => onSelectCity(city.id)} onContextMenu={(e) => { e.preventDefault(); onOpenMenu(city.id, { x: e.clientX, y: e.clientY }); }} title="Click: open the city. Right click: choose its production">
                <ProductionIcon
                  producing={city.producing}
                  kind={city.producing ? productionKind(rules, city.producing) : null}
                  color={playerColors[city.ownerId]}
                />
                <span className="build-text">
                  <span>
                    {city.name}
                    {city.capital && <span className="capital-star"> ★</span>}
                    <span className="muted"> · size {city.population}</span>
                  </span>
                  <span className="muted">
                    {productionName(rules, city)}
                    {" · "}
                    {growthText(city, cityFood(state, rules, city))}
                    {city.governor && " · governor"}
                  </span>
                </span>
                <span className="build-turns">{turns === null ? "–" : `${turns} ${turns === 1 ? "turn" : "turns"}`}</span>
                <span className="build-fill" style={{ width: `${share}%` }} />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
