import { resourceName } from "../game/moveText";
import { LEVEL_COLORS, STABILITY_SOURCE_LABELS } from "../game/stabilityText";
import { describeEffect } from "../game/effectText";
import {
  availableWonders,
  getTechnology,
  getWonder,
  productionCost,
  buyCost,
  canBuildUnit,
  checkBuy,
  cityStability,
  missingResources,
  playerBudget,
  cityProduction,
  getUnitType,
  isUnitForCivilization,
  requiredTech,
  turnsToComplete,
  type City,
  type GameRules,
  type GameState,
} from "@empire/engine";

type Props = {
  state: GameState;
  rules: GameRules;
  city: City;
  playerColors: Readonly<Record<string, string>>;
  onSetProduction: (cityId: string, unitTypeId: string | null) => void;
  onBuy: (cityId: string) => void;
  onSetSeat: (cityId: string, seat: boolean) => void;
  onSetGovernor: (cityId: string, on: boolean) => void;
};

const SOURCE_LABELS = {
  base: "base",
  capital: "capital",
  terrain: "terrain",
  effects: "bonuses",
  stability: "stability",
} as const;

export function CityPanel({ state, rules, city, playerColors, onSetProduction, onBuy, onSetSeat, onSetGovernor }: Props) {
  const owner = state.players.find((p) => p.id === city.ownerId);
  const own = city.ownerId === state.currentPlayerId;
  const production = cityProduction(state, rules, city);
  const current = city.producing
    ? { name: getWonder(rules, city.producing)?.name ?? getUnitType(rules.units, city.producing).name, cost: productionCost(rules, city.producing) }
    : null;
  // Units of other civilizations can never be built here; what can be built now comes first.
  const buildable = (id: string) =>
    canBuildUnit(state, rules, city.ownerId, id) && missingResources(state, rules, city.ownerId, id).length === 0;
  const unitTypes = rules.units.unitTypes
    .filter((t) => isUnitForCivilization(state, city.ownerId, t.uniqueTo))
    .sort((a, b) => Number(buildable(b.id)) - Number(buildable(a.id)));
  const wondersHere = Object.entries(state.wonders)
    .filter(([, w]) => w.cityId === city.id)
    .map(([id]) => getWonder(rules, id)?.name ?? id);
  const turns = turnsToComplete(state, rules, city);
  const stability = cityStability(state, rules, city);
  const budget = own ? playerBudget(state, rules, city.ownerId).cities.find((c) => c.cityId === city.id) : undefined;
  const cost = buyCost(rules, city);
  const buyProblem = own ? checkBuy(state, rules, city.id) : null;

  return (
    <section className="panel city-panel">
      <h2>
        {city.name}
        {city.capital && <span className="capital-star"> ★</span>}
      </h2>
      {own ? (
        <p className="muted">
          <span style={{ color: LEVEL_COLORS[stability.level.id] }}>{stability.level.id}</span> · {production.total} production
          {budget && ` · ${budget.net >= 0 ? "+" : ""}${budget.net} gold`} · culture {city.culture}
        </p>
      ) : (
        <p className="muted">
          <span className="swatch" style={{ background: playerColors[city.ownerId] }} /> Held by {owner?.name ?? city.ownerId}
          {city.capital && " (capital: taking it wins the war)"}
        </p>
      )}

      {own && city.crisisTurns > 0 && city.loyalty < rules.stability.revoltBelowLoyalty && (
        <p className="move-blocked">
          Separatists: crisis for {city.crisisTurns} of {rules.stability.revoltAfterCrisisTurns} turns. A garrison prevents
          the city from seceding.
        </p>
      )}
      {own && (
        <>
          <h3>Building</h3>
          {current ? (
            <>
              <div className="progress">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.min(100, (100 * city.progress) / current.cost)}%` }}
                />
              </div>
              <p className="muted">
                {current.name}: {city.progress}/{current.cost}
                {turns === null ? ", no production" : `, ready in ${turns} ${turns === 1 ? "turn" : "turns"}`}
              </p>
            </>
          ) : (
            <p className="move-blocked">Idle. Choose a unit to build.</p>
          )}
          <ul className="build-list">
            {unitTypes.map((type) => {
              const needed = Math.max(0, type.productionCost - city.progress);
              const buildTurns = Math.max(1, Math.ceil(needed / production.total));
              const missing = missingResources(state, rules, city.ownerId, type.id);
              const lockReason = !canBuildUnit(state, rules, city.ownerId, type.id)
                ? requiredTech(rules, type.id)?.name
                : missing.length > 0
                  ? missing.map(resourceName).join(", ")
                  : null;
              const locked = lockReason !== null;
              return (
                <li key={type.id}>
                  <button
                    type="button"
                    className={type.id === city.producing ? "build-option active" : "build-option"}
                    disabled={locked}
                    onClick={(e) => {
                      onSetProduction(city.id, type.id);
                      // Keep Enter free for ending the turn.
                      e.currentTarget.blur();
                    }}
                  >
                    <span>{type.name}</span>
                    <span className="muted">
                      {locked
                        ? `needs ${lockReason}`
                        : `${type.productionCost} · ${buildTurns} ${buildTurns === 1 ? "turn" : "turns"}`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <h3>Wonders</h3>
          <ul className="build-list">
            {rules.wonders.wonders
              .filter((w) => !state.wonders[w.id])
              .map((w) => {
                const available = availableWonders(state, rules, city.ownerId).some((a) => a.id === w.id);
                const wonderTurns = Math.max(1, Math.ceil(Math.max(0, w.cost - city.progress) / Math.max(1, production.total)));
                return (
                  <li key={w.id}>
                    <button
                      type="button"
                      className={w.id === city.producing ? "build-option active" : "build-option"}
                      disabled={!available}
                      title={w.effects.map(describeEffect).join(", ")}
                      onClick={(e) => {
                        onSetProduction(city.id, w.id);
                        e.currentTarget.blur();
                      }}
                    >
                      <span>
                        {w.name} <span className="muted">· {w.effects.map(describeEffect).join(", ")}</span>
                      </span>
                      <span className="muted">
                        {available ? `${w.cost} · ${wonderTurns} turns` : `needs ${getTechnology(rules, w.requires ?? "")?.name}`}
                      </span>
                    </button>
                  </li>
                );
              })}
          </ul>
          <div className="new-game-row">
            {current && cost > 0 && (
              <button type="button" className="secondary-button" disabled={buyProblem !== null} onClick={() => onBuy(city.id)}>
                Buy for {cost} gold
              </button>
            )}
            {current && (
              <button type="button" className="secondary-button" onClick={() => onSetProduction(city.id, null)}>
                Stop production
              </button>
            )}
            {!city.capital && (
              <button type="button" className="secondary-button" onClick={() => onSetSeat(city.id, !city.provinceSeat)}>
                {city.provinceSeat ? "Remove province seat" : "Make province seat"}
              </button>
            )}
          </div>
          <label className="map-option">
            <input type="checkbox" checked={city.governor} onChange={(e) => onSetGovernor(city.id, e.target.checked)} />
            Governor chooses production (you can still override)
          </label>
          <details>
            <summary>City details</summary>
            <dl className="stats">
              <dt>Stability</dt>
              <dd>
                <span style={{ color: LEVEL_COLORS[stability.level.id] }}>
                  {stability.value} {stability.level.id}
                </span>{" "}
                <span className="muted">
                  ({stability.parts.map((p) => `${p.amount >= 0 ? "+" : ""}${p.amount} ${STABILITY_SOURCE_LABELS[p.source]}`).join(", ")})
                </span>
              </dd>
              <dt>Loyalty</dt>
              <dd>
                {city.loyalty}
                {city.originalOwnerId !== city.ownerId && (
                  <span className="muted"> (founded by {state.players.find((p) => p.id === city.originalOwnerId)?.name})</span>
                )}
              </dd>
              <dt>Culture</dt>
              <dd>{city.culture}</dd>
              {wondersHere.length > 0 && (
                <>
                  <dt>Wonders</dt>
                  <dd>{wondersHere.join(", ")}</dd>
                </>
              )}
              {budget && (
                <>
                  <dt>Gold</dt>
                  <dd>
                    {budget.net >= 0 ? "+" : ""}
                    {budget.net}/turn{" "}
                    <span className="muted">
                      ({budget.income} income − {budget.admin} administration
                      {budget.centerDistance > 0 && `, ${budget.centerDistance} hexes from a center`}
                      {budget.seatUpkeep > 0 && ` − ${budget.seatUpkeep} seat upkeep`})
                    </span>
                  </dd>
                </>
              )}
              <dt>Production</dt>
              <dd>
                {production.total}/turn{" "}
                <span className="muted">({production.parts.map((p) => `${p.amount} ${SOURCE_LABELS[p.source]}`).join(" + ")})</span>
              </dd>
            </dl>
          </details>
          <p className="muted">Progress is kept when you switch units and lost when the city is captured.</p>
        </>
      )}
    </section>
  );
}
