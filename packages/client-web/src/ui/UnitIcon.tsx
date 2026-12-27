import type { ProductionKind } from "@empire/engine";
import { UnitSymbol } from "./UnitSymbol";

/** Behind buildings, to tell them from units in the player's color. */
const BUILDING_COLOR = "#4b5a6b";

type Props = { typeId: string; color: string | undefined; width?: number };

/** The map symbol of a unit type as a small picture for lists. */
export function UnitIcon({ typeId, color, width = 30 }: Props) {
  const height = (width * 2) / 3;
  return (
    <svg className="unit-icon" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <rect x={0.5} y={0.5} width={width - 1} height={height - 1} fill={color ?? "#888"} stroke="#111" />
      <UnitSymbol typeId={typeId} x={0} y={0} width={width} height={height} background={color ?? "#888"} />
    </svg>
  );
}

type ProductionIconProps = {
  producing: string | null;
  /** Null when nothing is being built. */
  kind: ProductionKind | null;
  color: string | undefined;
  width?: number;
  /** Cannot be built yet. */
  locked?: boolean;
};

/** What a city builds: a unit or building symbol, a star for wonders, or a warning when idle. */
export function ProductionIcon({ producing, kind, color, width = 30, locked = false }: ProductionIconProps) {
  if (producing && kind !== "wonder") {
    return <UnitIcon typeId={producing} color={locked ? "#59606a" : kind === "building" ? BUILDING_COLOR : color} width={width} />;
  }
  return (
    <span className={producing ? "production-icon wonder" : "production-icon idle"} style={{ width, height: (width * 2) / 3 }} aria-hidden="true">
      {producing ? "★" : "!"}
    </span>
  );
}
