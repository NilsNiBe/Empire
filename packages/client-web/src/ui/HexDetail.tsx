import { getTile, getUnitType, type GameRules, type GameState, type Hex } from "@empire/engine";
import type { MapDisplay } from "../game/content";
import { layoutHexUnits } from "../render/hexUnits";
import { hexCorners } from "../render/layout";
import { spaceUse } from "../render/spaceGauge";
import { footprintHeight, hpBarMetrics } from "../render/unitLayout";
import { experiencePips, hpColor, PIP_COLOR, symbolStrokeWidth, unitSymbolShapes } from "../render/unitSymbols";

/** Hex radius in the enlarged detail view. */
const DETAIL_SIZE = 100;
const SQRT3 = Math.sqrt(3);

type Props = {
  state: GameState;
  rules: GameRules;
  display: MapDisplay;
  hex: Hex;
  selectedUnitIds: readonly string[];
  /** `extend` is true for shift-click (add to / remove from the command group). */
  onSelectUnit: (unitId: string, extend: boolean) => void;
  /** Selects all units on this hex the current player may command; omitted when there are none. */
  onSelectAll?: () => void;
};

/**
 * Enlarged view of one hex using the same layout as the map, so every unit of
 * a crowded hex is easy to click (design doc 3.3, item 5).
 */
export function HexDetail({ state, rules, display, hex, selectedUnitIds, onSelectUnit, onSelectAll }: Props) {
  const tile = getTile(state.map, hex);
  const space = spaceUse(state, rules, hex);
  const corners = hexCorners({ x: 0, y: 0 }, DETAIL_SIZE);
  const boxes = layoutHexUnits(state, rules, hex, DETAIL_SIZE);
  const bar = hpBarMetrics(DETAIL_SIZE);
  const halfWidth = (DETAIL_SIZE * SQRT3) / 2 + 4;
  const halfHeight = DETAIL_SIZE + 4;

  return (
    <div className="hex-detail-wrap">
      <svg
        className="hex-detail"
        viewBox={`${-halfWidth} ${-halfHeight} ${halfWidth * 2} ${halfHeight * 2}`}
        role="img"
        aria-label="Hex detail"
      >
        <polygon
          points={corners.map((c) => `${c.x},${c.y}`).join(" ")}
          fill={tile ? display.terrainColors[tile.terrainId] : "#333"}
          stroke="#ffd54a"
          strokeWidth={3}
        />
        {boxes.map((box) => {
          const unit = state.units[box.id]!;
          const type = getUnitType(rules.units, unit.typeId);
          const hpRatio = unit.currentHp / type.maxHp;
          const selected = selectedUnitIds.includes(box.id);
          const strokeWidth = symbolStrokeWidth(box.height);
          const pips = experiencePips(unit.experience, box.x, box.y, box.height);
          return (
            <g key={box.id} className="detail-unit" onClick={(e) => onSelectUnit(box.id, e.shiftKey)}>
              <title>
                {type.name} – {unit.currentHp}/{type.maxHp} HP
              </title>
              {selected && (
                <rect
                  x={box.x - 4}
                  y={box.y - 4}
                  width={box.width + 8}
                  height={footprintHeight(box, DETAIL_SIZE) + 8}
                  fill="none"
                  stroke="#ffd54a"
                  strokeWidth={3}
                />
              )}
              <rect
                x={box.x}
                y={box.y}
                width={box.width}
                height={box.height}
                fill={display.playerColors[unit.ownerId] ?? "#888"}
                stroke="#111"
                strokeWidth={2}
              />
              {unitSymbolShapes(unit.typeId, box.x, box.y, box.width, box.height).map((s, i) => {
                if (s.kind === "line") {
                  return (
                    <polyline
                      key={i}
                      points={s.points.map((p) => `${p.x},${p.y}`).join(" ")}
                      fill="none"
                      stroke="#fff"
                      strokeWidth={strokeWidth}
                    />
                  );
                }
                if (s.kind === "dot") return <circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill="#fff" />;
                return (
                  <ellipse key={i} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} fill="none" stroke="#fff" strokeWidth={strokeWidth} />
                );
              })}
              {pips.centers.map((p) => (
                <circle key={p.x} cx={p.x} cy={p.y} r={pips.r} fill={PIP_COLOR} stroke="#111" />
              ))}
              <rect x={box.x} y={box.y + box.height + bar.gap} width={box.width} height={bar.height} fill="#222" />
              <rect
                x={box.x}
                y={box.y + box.height + bar.gap}
                width={box.width * hpRatio}
                height={bar.height}
                fill={hpColor(hpRatio)}
              />
            </g>
          );
        })}
      </svg>
      <p className={space.full ? "turn-warning" : "space-line"}>
        {space.full ? "Full" : <strong>{space.free} space free</strong>} ({space.used} of {space.capacity} used)
      </p>
      {onSelectAll && (
        <button type="button" className="secondary-button" onClick={onSelectAll}>
          Select all units on this hex
        </button>
      )}
    </div>
  );
}
