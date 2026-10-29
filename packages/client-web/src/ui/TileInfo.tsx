import { getTile, hasRiverBetween, hexNeighbors, hexToOffset, type GameMap, type Hex } from "@empire/engine";
import { riverCrossingExtraCost, terrainById } from "../game/content";

type Props = {
  map: GameMap;
  hex: Hex | null;
};

export function TileInfo({ map, hex }: Props) {
  const tile = hex ? getTile(map, hex) : undefined;
  if (!hex || !tile) {
    return <p className="muted">Hover a tile to see details.</p>;
  }

  const terrain = terrainById[tile.terrainId];
  const { col, row } = hexToOffset(hex);
  const riverSides = hexNeighbors(hex).filter((n) => hasRiverBetween(map, hex, n)).length;

  return (
    <section className="panel">
      <h2>{terrain?.name ?? tile.terrainId}</h2>
      <dl className="stats">
        <dt>Movement cost</dt>
        <dd>{terrain?.moveCost}</dd>
        <dt>Defense bonus</dt>
        <dd>+{terrain?.defenseBonusPercent}%</dd>
        {riverSides > 0 && (
          <>
            <dt>River</dt>
            <dd>
              {riverSides} {riverSides === 1 ? "side" : "sides"} (+{riverCrossingExtraCost} to cross)
            </dd>
          </>
        )}
        <dt>Axial (q, r)</dt>
        <dd>
          {hex.q}, {hex.r}
        </dd>
        <dt>Offset (col, row)</dt>
        <dd>
          {col}, {row}
        </dd>
      </dl>
    </section>
  );
}
