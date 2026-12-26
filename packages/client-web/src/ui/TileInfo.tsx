import {
  brokenEdgesAt,
  cityAt,
  edgeKey,
  railNetwork,
  fortificationLevel,
  getResource,
  hexKey,
  fortificationPercent,
  getTile,
  getUnitType,
  hasRiverBetween,
  hexNeighbors,
  hexToOffset,
  unitsAt,
  usedSpace,
  type GameRules,
  type GameState,
  type Hex,
} from "@empire/engine";
import { riverCrossingExtraCost, terrainById } from "../game/content";

type Props = {
  state: GameState;
  rules: GameRules;
  playerColors: Readonly<Record<string, string>>;
  hex: Hex | null;
};

export function TileInfo({ state, rules, playerColors, hex }: Props) {
  const tile = hex ? getTile(state.map, hex) : undefined;
  if (!hex || !tile) {
    return <p className="muted">Hover a tile to see details.</p>;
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
          </>
        )}
        <dt>Movement cost</dt>
        <dd>{terrain?.moveCost}</dd>
        <dt>Defense bonus</dt>
        <dd>+{terrain?.defenseBonusPercent}%</dd>
        {resource && (
          <>
            <dt>Resource</dt>
            <dd>
              {resource.name} <span className="muted">({resource.kind})</span>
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
