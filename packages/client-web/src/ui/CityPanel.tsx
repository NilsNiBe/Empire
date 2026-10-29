import {
  canBuildUnit,
  cityProduction,
  getUnitType,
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
};

const SOURCE_LABELS = { base: "base", capital: "capital", terrain: "terrain" } as const;

export function CityPanel({ state, rules, city, playerColors, onSetProduction }: Props) {
  const owner = state.players.find((p) => p.id === city.ownerId);
  const own = city.ownerId === state.currentPlayerId;
  const production = cityProduction(state, rules, city);
  const current = city.producing ? getUnitType(rules.units, city.producing) : null;
  const turns = turnsToComplete(state, rules, city);

  return (
    <section className="panel city-panel">
      <h2>
        {city.name}
        {city.capital && <span className="capital-star"> ★</span>}
      </h2>
      <dl className="stats">
        <dt>Owner</dt>
        <dd>
          <span className="swatch" style={{ background: playerColors[city.ownerId] }} />
          {owner?.name ?? city.ownerId}
          {city.capital && " (capital)"}
        </dd>
        {own && (
          <>
            <dt>Production</dt>
            <dd>
              {production.total}/turn{" "}
              <span className="muted">({production.parts.map((p) => `${p.amount} ${SOURCE_LABELS[p.source]}`).join(" + ")})</span>
            </dd>
          </>
        )}
      </dl>

      {own && (
        <>
          <h3>Building</h3>
          {current ? (
            <>
              <div className="progress">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.min(100, (100 * city.progress) / current.productionCost)}%` }}
                />
              </div>
              <p className="muted">
                {current.name}: {city.progress}/{current.productionCost}, ready in {turns} {turns === 1 ? "turn" : "turns"}
              </p>
            </>
          ) : (
            <p className="move-blocked">Idle. Choose a unit to build.</p>
          )}
          <ul className="build-list">
            {rules.units.unitTypes.map((type) => {
              const needed = Math.max(0, type.productionCost - city.progress);
              const buildTurns = Math.max(1, Math.ceil(needed / production.total));
              const locked = !canBuildUnit(state, rules, city.ownerId, type.id);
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
                        ? `needs ${requiredTech(rules, type.id)?.name}`
                        : `${type.productionCost} · ${buildTurns} ${buildTurns === 1 ? "turn" : "turns"}`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {current && (
            <button type="button" className="secondary-button" onClick={() => onSetProduction(city.id, null)}>
              Stop production
            </button>
          )}
          <p className="muted">Progress is kept when you switch units and lost when the city is captured.</p>
        </>
      )}
    </section>
  );
}
