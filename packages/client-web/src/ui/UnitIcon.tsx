import { symbolStrokeWidth, unitSymbolShapes } from "../render/unitSymbols";

type Props = { typeId: string; color: string | undefined; width?: number };

/** The map symbol of a unit type as a small picture for lists. */
export function UnitIcon({ typeId, color, width = 30 }: Props) {
  const height = (width * 2) / 3;
  const stroke = symbolStrokeWidth(height);
  return (
    <svg className="unit-icon" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <rect x={0.5} y={0.5} width={width - 1} height={height - 1} fill={color ?? "#888"} stroke="#111" />
      {unitSymbolShapes(typeId, 0, 0, width, height).map((s, i) => {
        if (s.kind === "line") {
          return <polyline key={i} points={s.points.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#fff" strokeWidth={stroke} />;
        }
        if (s.kind === "dot") return <circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill="#fff" />;
        return <ellipse key={i} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} fill="none" stroke="#fff" strokeWidth={stroke} />;
      })}
    </svg>
  );
}

/** What a city builds: a unit symbol, a star for wonders, or an empty frame when idle. */
export function ProductionIcon({ producing, isWonder, color, width = 30 }: { producing: string | null; isWonder: boolean; color: string | undefined; width?: number }) {
  if (producing && !isWonder) return <UnitIcon typeId={producing} color={color} width={width} />;
  return (
    <span className={producing ? "production-icon wonder" : "production-icon idle"} style={{ width, height: (width * 2) / 3 }} aria-hidden="true">
      {producing ? "★" : "!"}
    </span>
  );
}
