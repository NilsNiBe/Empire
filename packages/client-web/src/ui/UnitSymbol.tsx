import { unitSymbolShapes } from "../render/unitSymbols";

type Props = { typeId: string; x: number; y: number; width: number; height: number; background: string };

/** The symbol of a unit type as SVG elements, for use inside an <svg>. */
export function UnitSymbol({ typeId, x, y, width, height, background }: Props) {
  return (
    <>
      {unitSymbolShapes(typeId, x, y, width, height).map((s, i) => {
        const color = s.cut ? background : "#fff";
        if (s.kind === "dot") return <circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill={color} />;
        const points = s.points.map((p) => `${p.x},${p.y}`).join(" ");
        if (s.kind === "line") return <polyline key={i} points={points} fill="none" stroke={color} strokeWidth={s.width} />;
        return <polygon key={i} points={points} fill={color} />;
      })}
    </>
  );
}
