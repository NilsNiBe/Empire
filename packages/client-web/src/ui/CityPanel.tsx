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
  type UnitType,
  type Wonder,
} from "@empire/engine";
import { ProductionIcon } from "./UnitIcon";

type Props = {
  state: GameState;
  rules: GameRules;
  city: City;
  playerColors: Readonly<Record<string, string>>;
  onSetProduction: (cityId: string, unitTypeId: string | null) => void;
  onBuy: (cityId: string) => void;
  onSetSeat: (cityId: string, seat: boolean) => void;
  onSetGovernor: (cityId: string, on: boolean) => void;
  /** Starts working towards a technology, for units that are not available yet. */
  onResearch: (techId: string) => void;
};

const SOURCE_LABELS = {
  base: "base",
  capital: "capital",
  terrain: "terrain",
  effects: "bonuses",
  stability: "stability",
} as const;

export function CityPanel({ state, rules, city, playerColors, onSetProduction, onBuy, onSetSeat, onSetGovernor, onResearch }: Props) {
  const owner = state.players.find((p) => p.id === city.ownerId);
  const own = city.ownerId === state.currentPlayerId;
  const production = cityProduction(state, rules, city);
  const current = city.producing
    ? { name: getWonder(rules, city.producing)?.name ?? getUnitType(rules.units, city.producing).name, cost: productionCost(rules, city.producing) }
    : null;
  // Units of other civilizations can never be built here; what can be built now comes first.
  const buildable = (id: string) =>
    canBuildUnit(state, rules, city.ownerId, id) && missingResources(state, rules, city.ownerId, id).length === 0;
  const unitTypes = rules.units.unitTypes.filter((t) => isUnitForCivilization(state, city.ownerId, t.uniqueTo));
  const open = unitTypes.filter((t) => buildable(t.id));
  const locked = unitTypes.filter((t) => !buildable(t.id));
  const wonders = rules.wonders.wonders.filter((w) => !state.wonders[w.id]);
  const openWonders = wonders.filter((w) => availableWonders(state, rules, city.ownerId).some((a) => a.id === w.id));
  const lockedWonders = wonders.filter((w) => !openWonders.includes(w));
  const turnsFor = (price: number) =>
    production.total > 0 ? Math.max(1, Math.ceil(Math.max(0, price - city.progress) / production.total)) : null;

  /** One choice: an available one is built, a locked one leads to its technology. */
  const choice = (id: string, name: string, price: number, detail: string, isWonder: boolean, techId: string | undefined, lack: string | null) => {
    const turnsNeeded = turnsFor(price);
    const available = lack === null;
    return (
      <li key={id}>
        <button
          type="button"
          className={`build-row${id === city.producing ? " active" : ""}${available ? "" : " locked"}`}
          disabled={!available && !techId}
          aria-pressed={id === city.producing}
          onClick={(e) => {
            if (available) onSetProduction(city.id, id);
            else if (techId) onResearch(techId);
            // Keep Enter free for ending the turn.
            e.currentTarget.blur();
          }}
        >
          <ProductionIcon producing={id} isWonder={isWonder} color={available ? playerColors[city.ownerId] : "#59606a"} width={33} />
          <span className="build-text">
            <span>{name}</span>
            <span className="muted">{available ? detail : lack}</span>
          </span>
          <span className="build-turns">
            {available ? (turnsNeeded === null ? "–" : `${turnsNeeded} ${turnsNeeded === 1 ? "turn" : "turns"}`) : techId ? "Research" : ""}
          </span>
        </button>
      </li>
    );
  };
  const row = (type: UnitType) => {
    const tech = canBuildUnit(state, rules, city.ownerId, type.id) ? null : requiredTech(rules, type.id);
    const missing = missingResources(state, rules, city.ownerId, type.id).map(resourceName);
    const lack = tech ? `needs ${tech.name}` : missing.length > 0 ? `needs ${missing.join(", ")}` : null;
    const attack = type.rangedAttack ? `${type.rangedAttack} at range ${type.range}` : `${type.attack}`;
    const detail = type.foundsCity ? "founds a city" : `Attack ${attack} · Defense ${type.defense} · Moves ${type.movementPoints}`;
    return choice(type.id, type.name, type.productionCost, detail, false, tech?.id, lack);
  };
  const wonderRow = (wonder: Wonder) => {
    const isOpen = openWonders.includes(wonder);
    const lack = isOpen ? null : `needs ${getTechnology(rules, wonder.requires ?? "")?.name ?? "a technology"}`;
    return choice(wonder.id, wonder.name, wonder.cost, wonder.effects.map(describeEffect).join(", "), true, isOpen ? undefined : wonder.requires, lack);
  };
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
          <div className={current ? "building" : "building attention"}>
            <ProductionIcon
              producing={city.producing}
              isWonder={city.producing !== null && getWonder(rules, city.producing) !== undefined}
              color={playerColors[city.ownerId]}
              width={48}
            />
            <div className="build-text">
              <strong>{current ? current.name : "Nothing in production"}</strong>
              {current ? (
                <>
                  <div className="progress">
                    <div className="progress-fill" style={{ width: `${Math.min(100, (100 * city.progress) / current.cost)}%` }} />
                  </div>
                  <span className="muted">
                    {city.progress}/{current.cost} ·{" "}
                    {turns === null ? "no production" : `ready in ${turns} ${turns === 1 ? "turn" : "turns"}`}
                  </span>
                </>
              ) : (
                <span className="muted">
                  Choose below.{city.progress > 0 && ` ${city.progress} points are already collected.`}
                </span>
              )}
            </div>
          </div>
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
          <h3>{current ? "Switch to" : "Build"}</h3>
          {current && city.progress > 0 && <p className="muted">The {city.progress} points collected so far carry over.</p>}
          <ul className="build-list">{open.map((type) => row(type))}</ul>
          {openWonders.length > 0 && (
            <>
              <h3>Wonders</h3>
              <ul className="build-list">{openWonders.map(wonderRow)}</ul>
            </>
          )}
          {locked.length + lockedWonders.length > 0 && (
            <details>
              <summary>Not available yet ({locked.length + lockedWonders.length})</summary>
              <p className="muted">Click to research what is missing.</p>
              <ul className="build-list">
                {locked.map((type) => row(type))}
                {lockedWonders.map(wonderRow)}
              </ul>
            </details>
          )}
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
