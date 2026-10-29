import { useCallback, useEffect, useMemo, useState } from "react";
import { applyAction, ENGINE_VERSION, moveTargets, planMove, unitsAt, type Hex } from "@empire/engine";
import { initialState, mapDisplay, rules } from "../game/content";
import { describeRejection } from "../game/moveText";
import { selectedHex, type Selection } from "../game/selection";
import type { MapClick, MoveOverlay } from "../render/MapRenderer";
import { GameCanvas } from "./GameCanvas";
import { HexDetail } from "./HexDetail";
import { MovePanel } from "./MovePanel";
import { TileInfo } from "./TileInfo";
import { UnitInfo } from "./UnitInfo";

export function App() {
  const [state, setState] = useState(initialState);
  const [hoveredHex, setHoveredHex] = useState<Hex | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelection(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => setLastError(null), [selection]);

  const selectedUnit = selection?.kind === "unit" ? state.units[selection.unitId] : undefined;
  const detailHex = selectedHex(state, selection);

  const movePlan = useMemo(
    () => (selectedUnit && hoveredHex ? planMove(state, rules, selectedUnit.id, hoveredHex) : null),
    [state, selectedUnit, hoveredHex],
  );

  const moveOverlay = useMemo<MoveOverlay>(
    () => ({
      targets: selectedUnit ? moveTargets(state, rules, selectedUnit.id).map((t) => t.hex) : [],
      path: movePlan?.ok ? movePlan.path : null,
    }),
    [state, selectedUnit, movePlan],
  );

  const handleMapClick = useCallback(({ hex, unitId }: MapClick) => {
    if (unitId) setSelection({ kind: "unit", unitId });
    else if (hex) setSelection({ kind: "hex", hex });
    else setSelection(null);
  }, []);

  const handleSecondaryClick = useCallback(
    (to: Hex) => {
      if (!selectedUnit) return;
      const result = applyAction(state, rules, { type: "moveUnit", unitId: selectedUnit.id, to });
      if (result.ok) {
        setState(result.state);
        setLastError(null);
      } else {
        setLastError(describeRejection(result.rejection));
      }
    },
    [state, selectedUnit],
  );

  return (
    <div className="app">
      <GameCanvas
        state={state}
        rules={rules}
        display={mapDisplay}
        selection={selection}
        moveOverlay={moveOverlay}
        onHoverHex={setHoveredHex}
        onClick={handleMapClick}
        onSecondaryClick={handleSecondaryClick}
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
        {selectedUnit && <MovePanel unit={selectedUnit} plan={movePlan} lastError={lastError} />}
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
        <p className="muted hint">
          Left-click selects a unit or tile, right-click moves the selected unit, Esc clears. Scroll to zoom, drag to
          pan.
        </p>
      </aside>
    </div>
  );
}
