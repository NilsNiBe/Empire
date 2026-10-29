import { useCallback, useEffect, useState } from "react";
import { ENGINE_VERSION, unitsAt, type Hex } from "@empire/engine";
import { initialState, mapDisplay, rules } from "../game/content";
import { selectedHex, type Selection } from "../game/selection";
import type { MapClick } from "../render/MapRenderer";
import { GameCanvas } from "./GameCanvas";
import { HexDetail } from "./HexDetail";
import { TileInfo } from "./TileInfo";
import { UnitInfo } from "./UnitInfo";

export function App() {
  const [state] = useState(initialState);
  const [hoveredHex, setHoveredHex] = useState<Hex | null>(null);
  const [selection, setSelection] = useState<Selection>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelection(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleMapClick = useCallback(({ hex, unitId }: MapClick) => {
    if (unitId) setSelection({ kind: "unit", unitId });
    else if (hex) setSelection({ kind: "hex", hex });
    else setSelection(null);
  }, []);

  const detailHex = selectedHex(state, selection);
  const selectedUnit = selection?.kind === "unit" ? state.units[selection.unitId] : undefined;

  return (
    <div className="app">
      <GameCanvas
        state={state}
        rules={rules}
        display={mapDisplay}
        selection={selection}
        onHoverHex={setHoveredHex}
        onClick={handleMapClick}
      />
      <aside className="sidebar">
        <h1>Empire Reimagined</h1>
        <p className="muted">Engine v{ENGINE_VERSION}</p>

        {detailHex && unitsAt(state, detailHex).length > 0 && (
          <HexDetail
            state={state}
            rules={rules}
            display={mapDisplay}
            hex={detailHex}
            selectedUnitId={selectedUnit?.id ?? null}
            onSelectUnit={(unitId) => setSelection({ kind: "unit", unitId })}
          />
        )}
        {selectedUnit && (
          <UnitInfo
            state={state}
            rules={rules}
            unit={selectedUnit}
            playerColor={mapDisplay.playerColors[selectedUnit.ownerId]}
          />
        )}

        <TileInfo
          state={state}
          rules={rules}
          playerColors={mapDisplay.playerColors}
          hex={hoveredHex ?? detailHex}
        />
        <p className="muted hint">Click a unit or tile to select it, Esc to clear. Scroll to zoom, drag to pan.</p>
      </aside>
    </div>
  );
}
