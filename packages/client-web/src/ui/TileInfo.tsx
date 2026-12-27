import {
  brokenEdgesAt,
  cityAt,
  domainOf,
  edgeKey,
  railNetwork,
  fortificationLevel,
  getResource,
  hexKey,
  fortificationPercent,
  getTile,
  getUnitType,
  UNKNOWN_TERRAIN_ID,
  hasRiverBetween,
  hexNeighbors,
  hexToOffset,
  territory,
  unitsAt,
  usedSpace,
  type GameRules,
  type GameState,
  type Hex,
} from "@empire/engine";
import { riverCrossingExtraCost, terrainById } from "../game/content";
import { yieldText } from "../game/populationText";

type Props = {
  state: GameState;
  rules: GameRules;
  playerColors: Readonly<Record<string, string>>;
  hex: Hex | null;
  /** Adds sight, production and which units cannot enter. */
  detailed?: boolean;
};

export function TileInfo({ state, rules, playerColors, hex, detailed = false }: Props) {
  const tile = hex ? getTile(state.map, hex) : undefined;
  if (!hex || !tile) {
    return <p className="muted">Hover a tile to see details.</p>;
  }

  if (tile.terrainId === UNKNOWN_TERRAIN_ID) {
    return (
      <section className="panel">
        <h2>Unexplored</h2>
        <p className="muted">Nobody of yours has been here. A march into the unknown may end early where the terrain is hard.</p>
      </section>
    );
  }

  const terrain = terrainById[tile.terrainId];
  const { col, row } = hexToOffset(hex);
  const riverSides = hexNeighbors(hex).filter((n) => hasRiverBetween(state.map, hex, n)).length;
  const units = unitsAt(state, hex);
  const city = cityAt(state, hex);
  const resourceId = state.map.resources[hexKey(hex)];
  const resource = resourceId ? getResource(rules, resourceId) : undefined;
  const hasTrack = hexNeighbors(hex).some((n) => state.map.railEdges[edgeKey(hex, n)]);
  const railOwner = state.players.find((p) => railNetwork(state, p.id).has(hexKey(hex)));
  const type = rules.terrain.terrains.find((t) => t.id === tile.terrainId);
  const tooSlow = rules.units.unitTypes.filter((t) => !type?.water && domainOf(t) === "land" && t.movementPoints < (type?.moveCost ?? 0)).map((t) => t.name);
  const neededFor = rules.units.unitTypes.filter((t) => resourceId && t.requiresResources?.includes(resourceId)).map((t) => t.name);
  const land = territory(state, rules).get(hexKey(hex));
  const playerName = (id: string) => state.players.find((p) => p.id === id)?.name ?? id;

  return (
    <section className="panel">
      <h2>{city ? city.name : (terrain?.name ?? tile.terrainId)}</h2>
      <dl className="stats">
        {city && (
          <>
            <dt>Owner</dt>
            <dd>
              <span className="swatch" style={{ background: playerColors[city.ownerId] }} />
              {playerName(city.ownerId)}
              {city.capital && " ★ capital"}
            </dd>
            <dt>Size</dt>
            <dd>{city.population}</dd>
          </>
        )}
        {!city && land && (
          <>
            <dt>Land of</dt>
            <dd>
              <span className="swatch" style={{ background: playerColors[land.ownerId] }} />
              {playerName(land.ownerId)} <span className="muted">({land.name})</span>
            </dd>
          </>
        )}
        <dt>Movement cost</dt>
        <dd>
          {terrain?.moveCost}
          {type?.water && <span className="muted"> (ships; land units need Seafaring and {rules.terrain.embarkedMoveCost} per hex)</span>}
        </dd>
        <dt>Defense bonus</dt>
        <dd>+{terrain?.defenseBonusPercent}%</dd>
        {detailed && tooSlow.length > 0 && (
          <>
            <dt>Cannot enter</dt>
            <dd>
              {tooSlow.join(", ")} <span className="muted">(too few movement points)</span>
            </dd>
          </>
        )}
        {detailed && (
          <>
            <dt>Sight</dt>
            <dd>
              {type?.sightBonus ? `+${type.sightBonus} for units standing here` : "normal"}
              {type?.blocksSight && "; blocks the view and artillery fire behind it"}
            </dd>
            {!city && type && (
              <>
                <dt>City beside it</dt>
                <dd>
                  {yieldText(type)} <span className="muted">(per turn, when a citizen works here)</span>
                </dd>
              </>
            )}
          </>
        )}
        {resource && (
          <>
            <dt>Resource</dt>
            <dd>
              {resource.name} <span className="muted">({resource.kind})</span>
              {detailed && (
                <div className="muted">
                  {neededFor.length > 0
                    ? `needed for ${neededFor.join(", ")}`
                    : `+${rules.resources.luxuryStabilityBonus} stability in all cities`}
                </div>
              )}
            </dd>
          </>
        )}
        {fortificationLevel(state, hex) > 0 && (
          <>
            <dt>Fortification</dt>
            <dd>
              level {fortificationLevel(state, hex)} (+{fortificationPercent(state, rules, hex)}%)
            </dd>
          </>
        )}
        {riverSides > 0 && (
          <>
            <dt>River</dt>
            <dd>
              {riverSides} {riverSides === 1 ? "side" : "sides"} (+{riverCrossingExtraCost} to cross)
            </dd>
          </>
        )}
        {hasTrack && (
          <>
            <dt>Railway</dt>
            <dd>
              {brokenEdgesAt(state, hex).length > 0
                ? "torn up"
                : railOwner
                  ? `run by ${playerName(railOwner.id)}`
                  : "not connected to a city"}
            </dd>
          </>
        )}
        <dt>Column, row</dt>
        <dd>
          {col}, {row}
        </dd>
      </dl>

      {units.length > 0 && (
        <>
          <h3>Units</h3>
          <ul className="unit-list">
            {units.map((u) => {
              const type = getUnitType(rules.units, u.typeId);
              return (
                <li key={u.id}>
                  <span className="swatch" style={{ background: playerColors[u.ownerId] }} />
                  <span className="unit-name">{type.name}</span>
                  <span className="muted">{playerName(u.ownerId)}</span>
                  <span className="unit-hp">
                    {u.currentHp}/{type.maxHp} HP
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="muted">
            Space used: {usedSpace(state, rules, hex)} / {rules.units.hexCapacity}
          </p>
        </>
      )}
    </section>
  );
}
