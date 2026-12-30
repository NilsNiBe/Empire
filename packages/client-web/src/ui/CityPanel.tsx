import { LEVEL_COLORS, STABILITY_SOURCE_LABELS } from "../game/stabilityText";
import { cityChoices, turnsText, type CityChoice } from "../game/cityChoices";
import { fieldsText, growthText, tooSmallText } from "../game/populationText";
import {
  borderRadius,
  buildingsOf,
  fieldRadius,
  nextFieldPopulation,
  nextBorderCulture,
  getWonder,
  productionKind,
  productionCost,
  buyCost,
  checkBuy,
  cityFood,
  cityStability,
  playerBudget,
  cityProduction,
  turnsToComplete,
  type City,
  type GameRules,
  type GameState,
} from "@empire/engine";
import { describeBuilding } from "../game/effectText";
import { productionName } from "./CityOverview";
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
  terrain: "fields",
  buildings: "buildings",
  effects: "bonuses",
  stability: "stability",
} as const;

export function CityPanel({ state, rules, city, playerColors, onSetProduction, onBuy, onSetSeat, onSetGovernor, onResearch }: Props) {
  const owner = state.players.find((p) => p.id === city.ownerId);
  const own = city.ownerId === state.currentPlayerId;
  const production = cityProduction(state, rules, city);
  const current = city.producing
    ? { name: productionName(rules, city), cost: productionCost(rules, city.producing) }
    : null;
  const choices = cityChoices(state, rules, city);
  const open = choices.filter((c) => c.lack === null);
  const locked = choices.filter((c) => c.lack !== null);

  /** One choice: an available one is built, a locked one leads to its technology. */
  const row = (choice: CityChoice) => {
    const { id, lack, techId } = choice;
    return (
      <li key={id}>
        <button
          type="button"
          className={`build-row${id === city.producing ? " active" : ""}${lack === null ? "" : " locked"}`}
          disabled={lack !== null && !techId}
          aria-pressed={id === city.producing}
          onClick={(e) => {
            if (lack === null) onSetProduction(city.id, id);
            else if (techId) onResearch(techId);
            // Keep Enter free for ending the turn.
            e.currentTarget.blur();
          }}
        >
          <ProductionIcon producing={id} kind={choice.kind} color={playerColors[city.ownerId]} locked={lack !== null} width={33} />
          <span className="build-text">
            <span>{choice.name}</span>
            <span className="muted">{lack ?? choice.detail}</span>
            {lack === null && choice.note && <span className="build-note">{choice.note}</span>}
          </span>
          <span className="build-turns">{lack === null ? turnsText(choice.turns) : techId ? "Research" : ""}</span>
        </button>
      </li>
    );
  };
  const wondersHere = Object.entries(state.wonders)
    .filter(([, w]) => w.cityId === city.id)
    .map(([id]) => getWonder(rules, id)?.name ?? id);
  const turns = turnsToComplete(state, rules, city);
  const stability = cityStability(state, rules, city);
  const budget = own ? playerBudget(state, rules, city.ownerId).cities.find((c) => c.cityId === city.id) : undefined;
  const food = cityFood(state, rules, city);
  const fields = fieldsText(state, rules, city);
  const waits = city.producing && productionKind(rules, city.producing) === "unit" ? tooSmallText(rules, city, food, city.producing) : null;
  const moreFields = nextFieldPopulation(rules, city);
  const cost = buyCost(rules, city);
  const buyProblem = own ? checkBuy(state, rules, city.id) : null;

  return (
    <section className="panel city-panel">
      <h2>
        {city.name}
        {city.capital && <span className="capital-star"> ★</span>}
        <span className="muted"> · size {city.population}</span>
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

      {own && (
        <div className="citizens" title={`Each citizen works one hex near the city (${fields || "none"}) and eats ${rules.cities.foodPerCitizen} food`}>
          <span className="citizen-pips" aria-label={`${city.population} of ${rules.cities.maxPopulation} citizens`}>
            {Array.from({ length: rules.cities.maxPopulation }, (_, i) => (
              <span key={i} className={i < city.population ? "citizen" : "citizen missing"} />
            ))}
          </span>
          {food.stop !== "full-size" && (
            <div className="progress">
              <div className="progress-fill food-fill" style={{ width: `${Math.min(100, (100 * city.food) / food.needed)}%` }} />
            </div>
          )}
          <span className={food.stop === "besieged" ? "move-blocked" : "growth-line"}>{growthText(city, food)}</span>
        </div>
      )}
      {own && moreFields !== null && (
        <p className="muted">From size {moreFields} on, citizens also work fields {fieldRadius(rules, city) + 1} hexes away.</p>
      )}
      {own && city.crisisTurns > 0 && city.loyalty < rules.stability.revoltBelowLoyalty && (
        <p className="move-blocked">
          Separatists: crisis for {city.crisisTurns} of {rules.stability.revoltAfterCrisisTurns} turns. A garrison prevents
          the city from seceding.
        </p>
      )}
      {own && (
        <>
          {buildingsOf(rules, city).length > 0 && (
            <div className="city-buildings" aria-label="Buildings">
              {buildingsOf(rules, city).map((b) => (
                <span key={b.id} title={`${b.name}: ${describeBuilding(b)}`}>
                  <ProductionIcon producing={b.id} kind="building" color={undefined} width={27} />
                </span>
              ))}
            </div>
          )}
          <div className={current ? "building" : "building attention"}>
            <ProductionIcon
              producing={city.producing}
              kind={city.producing ? productionKind(rules, city.producing) : null}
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
                    {turns === null ? (waits ? "waits" : "no production") : `ready in ${turns} ${turns === 1 ? "turn" : "turns"}`}
                  </span>
                  {waits && <span className="build-note">{waits}</span>}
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
          <ul className="build-list">{open.filter((c) => c.kind === "unit").map(row)}</ul>
          {(["building", "wonder"] as const).map(
            (kind) =>
              open.some((c) => c.kind === kind) && (
                <div key={kind}>
                  <h3>{kind === "building" ? "Buildings" : "Wonders"}</h3>
                  <ul className="build-list">{open.filter((c) => c.kind === kind).map(row)}</ul>
                </div>
              ),
          )}
          {locked.length > 0 && (
            <details>
              <summary>Not available yet ({locked.length})</summary>
              <p className="muted">Click to research what is missing.</p>
              <ul className="build-list">{locked.map(row)}</ul>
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
              <dd>
                {city.culture}{" "}
                <span className="muted">
                  (borders {borderRadius(rules, city)} {borderRadius(rules, city) === 1 ? "hex" : "hexes"} wide
                  {nextBorderCulture(rules, city) !== null && `, wider at ${nextBorderCulture(rules, city)}`})
                </span>
              </dd>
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
                      {budget.seatUpkeep > 0 && ` − ${budget.seatUpkeep} seat upkeep`}
                      {budget.buildingUpkeep > 0 && ` − ${budget.buildingUpkeep} buildings`})
                    </span>
                  </dd>
                </>
              )}
              <dt>Fields</dt>
              <dd>{fields || "none"}</dd>
              <dt>Food</dt>
              <dd>
                {food.surplus >= 0 ? "+" : ""}
                {food.surplus}/turn{" "}
                <span className="muted">
                  ({rules.cities.baseFood} base + {food.gathered - rules.cities.baseFood} fields and buildings − {food.eaten} eaten
                  {food.stop !== "full-size" && `; store ${city.food} of ${food.needed}`})
                </span>
              </dd>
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
