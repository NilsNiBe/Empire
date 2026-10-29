import { useCallback, useEffect, useMemo, useState } from "react";
import {
  applyAction,
  ENGINE_VERSION,
  getUnitType,
  groupMoveTargets,
  planGroupMove,
  previewAttack,
  cityAt,
  unitsAt,
  type Action,
  type ActionResult,
  type GameState,
  type Hex,
} from "@empire/engine";
import { describeEvent } from "../game/eventText";
import { initialState, mapDisplay, rules, scenarioId } from "../game/content";
import { AUTOSAVE_ID, defaultSaveName, storeGame } from "../game/saves";
import { createBrowserPlatform } from "../platform";
import { describeRejection } from "../game/moveText";
import { attackableHexes, attackTargetFor } from "../game/orders";
import { addUnits, selectedHex, selectedUnits, selectUnit, toggleUnit, type Selection } from "../game/selection";
import type { MapClick, MoveOverlay } from "../render/MapRenderer";
import { AttackPanel } from "./AttackPanel";
import { CityPanel } from "./CityPanel";
import { FoundCityPanel } from "./FoundCityPanel";
import { GameCanvas } from "./GameCanvas";
import { GroupPanel } from "./GroupPanel";
import { HexDetail } from "./HexDetail";
import { MovePanel } from "./MovePanel";
import { ResearchPanel } from "./ResearchPanel";
import { SavePanel } from "./SavePanel";
import { TileInfo } from "./TileInfo";
import { TurnBar } from "./TurnBar";
import { UnitInfo } from "./UnitInfo";
import { VictoryBanner } from "./VictoryBanner";

const NO_HOVER: MapClick = { hex: null, unitId: null, shiftKey: false };
const SINGLE_UNIT_ATTACK = "Select a single unit to attack; groups can only move together.";

/** Host platform services (save storage, later e.g. Steam features). */
const platform = createBrowserPlatform();

export function App() {
  const [state, setState] = useState(initialState);
  const [hover, setHover] = useState<MapClick>(NO_HOVER);
  const [selection, setSelection] = useState<Selection>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [eventLog, setEventLog] = useState<string | null>(null);
  /** Bumped after autosaves so the save list refreshes. */
  const [savesVersion, setSavesVersion] = useState(0);

  /** Replaces the whole game (load or new game) and clears all UI state tied to the old one. */
  const replaceGame = useCallback((next: GameState) => {
    setState(next);
    setSelection(null);
    setHover(NO_HOVER);
    setEventLog(null);
    setLastError(null);
  }, []);

  const endTurn = useCallback(() => {
    const result = applyAction(state, rules, { type: "endTurn" });
    if (!result.ok) return;
    setState(result.state);
    setSelection(null);
    setEventLog(result.events.length > 0 ? result.events.map((e) => describeEvent(e, state, rules)).join(" ") : null);
    const slot = { id: AUTOSAVE_ID, name: defaultSaveName(result.state), autosave: true };
    storeGame(platform.saves, result.state, scenarioId, slot).then(
      () => setSavesVersion((v) => v + 1),
      (e: unknown) => setLastError(`Autosave failed: ${e}`),
    );
  }, [state]);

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

  const unitName = useCallback(
    (unitId: string) => {
      const unit = state.units[unitId];
      return unit ? getUnitType(rules.units, unit.typeId).name : unitId;
    },
    [state],
  );

  const groupUnits = useMemo(() => selectedUnits(state, selection), [state, selection]);
  /** Selected units the current player may command (all of them, or none). */
  const commandable = useMemo(
    () => (groupUnits.length > 0 && groupUnits.every((u) => u.ownerId === state.currentPlayerId) ? groupUnits : []),
    [groupUnits, state.currentPlayerId],
  );
  const commandableIds = useMemo(() => commandable.map((u) => u.id), [commandable]);
  const singleUnit = commandable.length === 1 ? commandable[0] : undefined;
  const focusUnit = selection?.kind === "units" ? (state.units[selection.focusId] ?? groupUnits[0]) : undefined;
  const detailHex = selectedHex(state, selection);
  const hoveredHex = hover.hex;
  const hoverHasEnemy =
    hoveredHex !== null && commandable.length > 0 && unitsAt(state, hoveredHex).some((u) => u.ownerId !== state.currentPlayerId);

  const attackTarget = useMemo(
    () =>
      singleUnit && hoveredHex && hoverHasEnemy ? attackTargetFor(state, rules, singleUnit, hoveredHex, hover.unitId) : null,
    [state, singleUnit, hoveredHex, hoverHasEnemy, hover.unitId],
  );
  const attackPreview = useMemo(
    () => (singleUnit && attackTarget ? previewAttack(state, rules, singleUnit.id, attackTarget.id) : null),
    [state, singleUnit, attackTarget],
  );
  const movePlan = useMemo(
    () => (commandable.length > 0 && hoveredHex && !hoverHasEnemy ? planGroupMove(state, rules, commandableIds, hoveredHex) : null),
    [state, commandable, commandableIds, hoveredHex, hoverHasEnemy],
  );

  const moveOverlay = useMemo<MoveOverlay>(
    () => ({
      targets: commandable.length > 0 ? groupMoveTargets(state, rules, commandableIds) : [],
      paths: movePlan?.ok ? movePlan.moves.map((m) => m.path) : [],
      attackHexes: singleUnit ? attackableHexes(state, rules, singleUnit) : [],
      targetUnitId: attackPreview && "attack" in attackPreview ? attackPreview.targetId : null,
    }),
    [state, commandable, commandableIds, singleUnit, movePlan, attackPreview],
  );

  /** Click or shift-click on a unit, on the map or in the hex detail view. */
  const pickUnit = useCallback(
    (unitId: string, extend: boolean) => {
      const unit = state.units[unitId];
      const own = unit?.ownerId === state.currentPlayerId;
      const groupIsOwn = commandable.length > 0 || selection?.kind !== "units";
      setSelection((current) => (extend && own && groupIsOwn ? toggleUnit(current, unitId) : selectUnit(unitId)));
    },
    [state, commandable, selection],
  );

  const ownUnitIdsAt = useCallback(
    (h: Hex) => unitsAt(state, h).filter((u) => u.ownerId === state.currentPlayerId).map((u) => u.id),
    [state],
  );

  const handleMapClick = useCallback(
    ({ hex, unitId, shiftKey }: MapClick) => {
      if (unitId) pickUnit(unitId, shiftKey);
      else if (hex && !shiftKey) setSelection({ kind: "hex", hex });
      else if (!hex) setSelection(null);
    },
    [pickUnit],
  );

  const handleDoubleClick = useCallback(
    ({ hex, shiftKey }: MapClick) => {
      if (!hex) return;
      const ids = ownUnitIdsAt(hex);
      if (ids.length > 0) setSelection((current) => addUnits(current, ids, shiftKey));
    },
    [ownUnitIdsAt],
  );

  const runAction = useCallback(
    (action: Action): ActionResult => {
      const result = applyAction(state, rules, action);
      if (result.ok) {
        setState(result.state);
        setLastError(null);
        if (result.events.length > 0) setEventLog(result.events.map((e) => describeEvent(e, state, rules)).join(" "));
      } else {
        setLastError(describeRejection(result.rejection, unitName));
      }
      return result;
    },
    [state, unitName],
  );

  const handleSecondaryClick = useCallback(
    ({ hex, unitId }: MapClick) => {
      if (commandable.length === 0 || !hex) return;
      const hasEnemy = unitsAt(state, hex).some((u) => u.ownerId !== state.currentPlayerId);
      if (!hasEnemy) {
        runAction({ type: "moveGroup", unitIds: commandableIds, to: hex });
        return;
      }
      if (!singleUnit) {
        setLastError(SINGLE_UNIT_ATTACK);
        return;
      }
      const target = attackTargetFor(state, rules, singleUnit, hex, unitId);
      if (!target) return;
      runAction({ type: "attack", attackerId: singleUnit.id, targetId: target.id });
    },
    [state, commandable, commandableIds, singleUnit, runAction],
  );

  const detailOwnIds = detailHex ? ownUnitIdsAt(detailHex) : [];
  const detailCity = detailHex ? cityAt(state, detailHex) : undefined;

  return (
    <div className="app">
      <GameCanvas
        // A different map needs a new renderer; same-map loads just update the state.
        key={state.map.id}
        state={state}
        rules={rules}
        display={mapDisplay}
        selection={selection}
        moveOverlay={moveOverlay}
        onHover={setHover}
        onClick={handleMapClick}
        onDoubleClick={handleDoubleClick}
        onSecondaryClick={handleSecondaryClick}
      />
      {state.winnerId !== null && (
        <VictoryBanner state={state} playerColors={mapDisplay.playerColors} onNewGame={() => replaceGame(initialState)} />
      )}
      <aside className="sidebar">
        <h1>Empire Reimagined</h1>
        <p className="muted">Engine v{ENGINE_VERSION}</p>
        <TurnBar state={state} rules={rules} playerColors={mapDisplay.playerColors} onEndTurn={endTurn} />
        <SavePanel
          platform={platform}
          state={state}
          scenarioId={scenarioId}
          savesVersion={savesVersion}
          onLoad={replaceGame}
          onNewGame={() => replaceGame(initialState)}
        />
        {state.winnerId === null && (
          <ResearchPanel state={state} rules={rules} onSetResearch={(techId) => runAction({ type: "setResearch", techId })} />
        )}
        {eventLog && <p className="combat-log">{eventLog}</p>}

        {detailCity && (
          <CityPanel
            state={state}
            rules={rules}
            city={detailCity}
            playerColors={mapDisplay.playerColors}
            onSetProduction={(cityId, unitTypeId) => runAction({ type: "setProduction", cityId, unitTypeId })}
          />
        )}
        {detailHex && unitsAt(state, detailHex).length > 0 && (
          <HexDetail
            state={state}
            rules={rules}
            display={mapDisplay}
            hex={detailHex}
            selectedUnitIds={groupUnits.map((u) => u.id)}
            onSelectUnit={pickUnit}
            onSelectAll={
              detailOwnIds.length > 0 ? () => setSelection((current) => addUnits(current, detailOwnIds, false)) : undefined
            }
          />
        )}
        {attackPreview && "attack" in attackPreview && (
          <AttackPanel state={state} rules={rules} preview={attackPreview} />
        )}
        {commandable.length > 0 && (
          <MovePanel
            units={commandable}
            plan={movePlan}
            unitName={unitName}
            attackProblem={
              attackPreview && !("attack" in attackPreview)
                ? describeRejection(attackPreview)
                : hoverHasEnemy && !singleUnit
                  ? SINGLE_UNIT_ATTACK
                  : null
            }
            lastError={lastError}
          />
        )}
        {singleUnit && getUnitType(rules.units, singleUnit.typeId).foundsCity && (
          <FoundCityPanel
            state={state}
            rules={rules}
            unit={singleUnit}
            onFound={(name) => {
              if (runAction({ type: "foundCity", unitId: singleUnit.id, name }).ok) setSelection({ kind: "hex", hex: singleUnit.hex });
            }}
          />
        )}
        {groupUnits.length > 1 && selection?.kind === "units" && (
          <GroupPanel
            rules={rules}
            units={groupUnits}
            focusId={selection.focusId}
            onFocus={(focusId) => setSelection({ ...selection, focusId })}
            onRemove={(unitId) => setSelection((current) => toggleUnit(current, unitId))}
          />
        )}
        {focusUnit && (
          <UnitInfo state={state} rules={rules} unit={focusUnit} playerColor={mapDisplay.playerColors[focusUnit.ownerId]} />
        )}

        <TileInfo state={state} rules={rules} playerColors={mapDisplay.playerColors} hex={hoveredHex ?? detailHex} />
        <p className="muted hint">
          Left-click selects, shift-click adds or removes a unit, double-click selects all your units on a hex.
          Right-click moves the selection or attacks an adjacent enemy with a single unit. Esc clears, Enter ends the
          turn. Scroll to zoom, drag to pan. Blue unit markers: filled dot = full movement points, ring = partly used,
          none = no movement points left. End a move in an undefended enemy city to capture it; the star marks a
          capital; taking the enemy capital wins the game. Click a city to choose what it builds; select settlers and press B to found a city.
        </p>
      </aside>
    </div>
  );
}
