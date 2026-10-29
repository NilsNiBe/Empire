import { useCallback, useEffect, useMemo, useState } from "react";
import {
  applyAction,
  ENGINE_VERSION,
  moveTargets,
  planMove,
  previewAttack,
  unitsAt,
  type Action,
  type ActionResult,
} from "@empire/engine";
import { describeCombat } from "../game/combatText";
import { initialState, mapDisplay, rules } from "../game/content";
import { describeRejection } from "../game/moveText";
import { attackableHexes, attackTargetFor } from "../game/orders";
import { selectedHex, type Selection } from "../game/selection";
import type { MapClick, MoveOverlay } from "../render/MapRenderer";
import { AttackPanel } from "./AttackPanel";
import { GameCanvas } from "./GameCanvas";
import { HexDetail } from "./HexDetail";
import { MovePanel } from "./MovePanel";
import { TileInfo } from "./TileInfo";
import { TurnBar } from "./TurnBar";
import { UnitInfo } from "./UnitInfo";

const NO_HOVER: MapClick = { hex: null, unitId: null };

export function App() {
  const [state, setState] = useState(initialState);
  const [hover, setHover] = useState<MapClick>(NO_HOVER);
  const [selection, setSelection] = useState<Selection>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastCombat, setLastCombat] = useState<string | null>(null);

  const endTurn = useCallback(() => {
    setState((s) => {
      const result = applyAction(s, rules, { type: "endTurn" });
      return result.ok ? result.state : s;
    });
    setSelection(null);
    setLastCombat(null);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelection(null);
      // Buttons handle Enter themselves; avoid ending two turns at once.
      const onControl = e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement;
      if (e.key === "Enter" && !e.repeat && !onControl) endTurn();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [endTurn]);

  useEffect(() => setLastError(null), [selection]);

  const selectedUnit = selection?.kind === "unit" ? state.units[selection.unitId] : undefined;
  /** The selected unit, if the current player may give it orders. */
  const commandableUnit = selectedUnit?.ownerId === state.currentPlayerId ? selectedUnit : undefined;
  const detailHex = selectedHex(state, selection);
  const hoveredHex = hover.hex;

  /** Enemy unit the hovered hex would be attacked at, if the hex holds enemies. */
  const attackTarget = useMemo(
    () => (commandableUnit && hoveredHex ? attackTargetFor(state, rules, commandableUnit, hoveredHex, hover.unitId) : null),
    [state, commandableUnit, hoveredHex, hover.unitId],
  );
  const attackPreview = useMemo(
    () => (commandableUnit && attackTarget ? previewAttack(state, rules, commandableUnit.id, attackTarget.id) : null),
    [state, commandableUnit, attackTarget],
  );
  const movePlan = useMemo(
    () =>
      commandableUnit && hoveredHex && !attackTarget ? planMove(state, rules, commandableUnit.id, hoveredHex) : null,
    [state, commandableUnit, hoveredHex, attackTarget],
  );

  const moveOverlay = useMemo<MoveOverlay>(
    () => ({
      targets: commandableUnit ? moveTargets(state, rules, commandableUnit.id).map((t) => t.hex) : [],
      path: movePlan?.ok ? movePlan.path : null,
      attackHexes: commandableUnit ? attackableHexes(state, rules, commandableUnit) : [],
      targetUnitId: attackPreview && "attack" in attackPreview ? attackPreview.targetId : null,
    }),
    [state, commandableUnit, movePlan, attackPreview],
  );

  const handleMapClick = useCallback(({ hex, unitId }: MapClick) => {
    if (unitId) setSelection({ kind: "unit", unitId });
    else if (hex) setSelection({ kind: "hex", hex });
    else setSelection(null);
  }, []);

  const runAction = useCallback(
    (action: Action): ActionResult => {
      const result = applyAction(state, rules, action);
      if (result.ok) {
        setState(result.state);
        setLastError(null);
      } else {
        setLastError(describeRejection(result.rejection));
      }
      return result;
    },
    [state],
  );

  const handleSecondaryClick = useCallback(
    ({ hex, unitId }: MapClick) => {
      if (!commandableUnit || !hex) return;
      const target = attackTargetFor(state, rules, commandableUnit, hex, unitId);
      if (!target) {
        runAction({ type: "moveUnit", unitId: commandableUnit.id, to: hex });
        return;
      }
      const result = runAction({ type: "attack", attackerId: commandableUnit.id, targetId: target.id });
      if (result.ok) {
        setLastCombat(result.events.map((e) => describeCombat(e, state, rules)).join(" "));
        if (!result.state.units[commandableUnit.id]) setSelection(null);
      }
    },
    [state, commandableUnit, runAction],
  );

  return (
    <div className="app">
      <GameCanvas
        state={state}
        rules={rules}
        display={mapDisplay}
        selection={selection}
        moveOverlay={moveOverlay}
        onHover={setHover}
        onClick={handleMapClick}
        onSecondaryClick={handleSecondaryClick}
      />
      <aside className="sidebar">
        <h1>Empire Reimagined</h1>
        <p className="muted">Engine v{ENGINE_VERSION}</p>
        <TurnBar state={state} playerColors={mapDisplay.playerColors} onEndTurn={endTurn} />
        {lastCombat && <p className="combat-log">{lastCombat}</p>}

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
        {attackPreview && "attack" in attackPreview && (
          <AttackPanel state={state} rules={rules} preview={attackPreview} />
        )}
        {commandableUnit && (
          <MovePanel
            unit={commandableUnit}
            plan={movePlan}
            attackProblem={attackPreview && !("attack" in attackPreview) ? describeRejection(attackPreview) : null}
            lastError={lastError}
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

        <TileInfo state={state} rules={rules} playerColors={mapDisplay.playerColors} hex={hoveredHex ?? detailHex} />
        <p className="muted hint">
          Left-click selects a unit or tile. Right-click moves the selected unit or attacks an adjacent enemy (on a
          specific unit to pick the target). Esc clears, Enter ends the turn. Scroll to zoom, drag to pan.
        </p>
      </aside>
    </div>
  );
}
