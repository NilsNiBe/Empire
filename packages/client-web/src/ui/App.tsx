import { useCallback, useEffect, useMemo, useState } from "react";
import {
  applyAction,
  applyMods,
  cityAt,
  ENGINE_VERSION,
  getUnitType,
  groupMoveTargets,
  hexKey,
  isAiPlayer,
  nextAiAction,
  planGroupAttack,
  planGroupMove,
  railCapacity,
  railCapacityLeft,
  railTargets,
  setController,
  supplyNetwork,
  supplyReport,
  unitsAt,
  viewForPlayer,
  visibleHexes,
  type Action,
  type ActionResult,
  type GameEvent,
  type Mod,
  type GameState,
  type Hex,
} from "@empire/engine";
import { describeEvent, visibleEvents } from "../game/eventText";
import { defaultDefinitions, initialState, mapDisplay, newGame, rules as baseRules, scenarioId } from "../game/content";
import { AUTOSAVE_ID, defaultSaveName, storeGame } from "../game/saves";
import { createBrowserPlatform } from "../platform";
import { describeRejection } from "../game/moveText";
import { attackableHexes, previewStrike, strikeAction, strikeFor } from "../game/orders";
import { addUnits, selectedHex, selectedUnits, selectUnit, toggleUnit, type Selection } from "../game/selection";
import type { MapClick, MoveOverlay } from "../render/MapRenderer";
import { AttackPanel } from "./AttackPanel";
import { CityPanel } from "./CityPanel";
import { EditorView } from "./EditorView";
import { FoundCityPanel } from "./FoundCityPanel";
import { GameCanvas } from "./GameCanvas";
import { DiplomacyPanel } from "./DiplomacyPanel";
import { GovernmentPanel } from "./GovernmentPanel";
import { GroupAttackPanel } from "./GroupAttackPanel";
import { GroupPanel } from "./GroupPanel";
import { HandoverScreen } from "./HandoverScreen";
import { HexDetail } from "./HexDetail";
import { MovePanel } from "./MovePanel";
import { OrdersPanel } from "./OrdersPanel";
import { ProjectsPanel } from "./ProjectsPanel";
import { ResearchPanel } from "./ResearchPanel";
import { SavePanel } from "./SavePanel";
import { TileInfo } from "./TileInfo";
import { TurnBar } from "./TurnBar";
import { UnitInfo } from "./UnitInfo";
import { VictoryBanner } from "./VictoryBanner";

const NO_HOVER: MapClick = { hex: null, unitId: null, shiftKey: false };
/** Pause between AI actions so its moves can be followed on the map. */
const AI_STEP_MS = 150;
/** Messages kept in the event log. */
const LOG_LENGTH = 12;

/** Host platform services (save storage, later e.g. Steam features). */
const platform = createBrowserPlatform();

function uniqueHexes(hexes: readonly Hex[]): Hex[] {
  return [...new Map(hexes.map((h) => [hexKey(h), h])).values()];
}

/** The human whose view is shown: the one to move, or the one waiting while the AI plays. */
function viewerOf(game: GameState): string | null {
  const humans = game.players.filter((p) => p.controller !== "ai" && !game.defeatedPlayerIds.includes(p.id));
  return (humans.find((p) => p.id === game.currentPlayerId) ?? humans[0])?.id ?? null;
}

export function App() {
  /** The full game; only actions, saves and the AI see all of it. */
  const [game, setGame] = useState(initialState);
  /** Mods of the running game and the rules they produce. */
  const [mods, setMods] = useState<readonly Mod[]>([]);
  const rules = useMemo(() => applyMods(baseRules, mods).rules, [mods]);
  /** Whose eyes the screen shows (fog of war); null when no human plays. */
  const viewerId = viewerOf(game);
  /** What the viewer knows: enemy units outside their vision are left out. Everything on screen uses this. */
  const state = useMemo(() => (viewerId ? viewForPlayer(game, rules, viewerId) : game), [game, viewerId]);
  const visible = useMemo(() => (viewerId ? visibleHexes(game, rules, viewerId) : null), [game, viewerId]);
  /** Hotseat: the next human must confirm before their side of the map is shown. */
  const [handoverTo, setHandoverTo] = useState<string | null>(null);
  const [showSupply, setShowSupply] = useState(false);
  const [editing, setEditing] = useState(false);
  const projectRoutes = useMemo(
    () => Object.values(state.projects).filter((p) => p.ownerId === viewerId).map((p) => p.path),
    [state, viewerId],
  );
  const supplyOverlay = useMemo(
    () => (showSupply && viewerId ? new Set(supplyNetwork(state, rules, viewerId).keys()) : null),
    [showSupply, state, viewerId],
  );
  const [hover, setHover] = useState<MapClick>(NO_HOVER);
  const [selection, setSelection] = useState<Selection>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [eventLog, setEventLog] = useState<readonly string[]>([]);
  /** Bumped after autosaves so the save list refreshes. */
  const [savesVersion, setSavesVersion] = useState(0);

  /** Replaces the whole game (load or new game) and clears all UI state tied to the old one. */
  const replaceGame = useCallback((next: GameState, nextMods: readonly Mod[] = []) => {
    setMods(nextMods);
    setGame(next);
    setHandoverTo(null);
    setSelection(null);
    setHover(NO_HOVER);
    setEventLog([]);
    setLastError(null);
  }, []);

  const aiToMove = game.winnerId === null && isAiPlayer(game, game.currentPlayerId);

  /** Log texts for what an action did; `append` keeps earlier messages (used during AI turns). */
  const logEvents = useCallback((events: readonly GameEvent[], before: GameState, after: GameState, append: boolean) => {
    const texts = visibleEvents(events, before, after).map((e) => describeEvent(e, before, rules));
    if (append) setEventLog((log) => [...log, ...texts].slice(-LOG_LENGTH));
    else if (texts.length > 0) setEventLog(texts);
  }, []);

  /** Autosave whenever a human player is about to move. */
  const autosave = useCallback((next: GameState) => {
    if (isAiPlayer(next, next.currentPlayerId)) return;
    const slot = { id: AUTOSAVE_ID, name: defaultSaveName(next), autosave: true };
    storeGame(platform.saves, next, scenarioId, slot, new Date(), mods).then(
      () => setSavesVersion((v) => v + 1),
      (e: unknown) => setLastError(`Autosave failed: ${e}`),
    );
  }, [mods]);

  const endTurn = useCallback(() => {
    if (aiToMove || handoverTo) return;
    const result = applyAction(game, rules, { type: "endTurn" });
    if (!result.ok) return;
    setGame(result.state);
    setSelection(null);
    setEventLog([]);
    logEvents(result.events, game, result.state, false);
    autosave(result.state);
    if (!isAiPlayer(result.state, result.state.currentPlayerId)) setHandoverTo(result.state.currentPlayerId);
  }, [game, aiToMove, handoverTo, logEvents, autosave]);

  // The AI plays one action per tick until its turn ends.
  useEffect(() => {
    if (!aiToMove) return;
    const timer = window.setTimeout(() => {
      let result = applyAction(game, rules, nextAiAction(game, rules));
      // A rejected AI action would be an engine bug; end the turn rather than stall the game.
      if (!result.ok) result = applyAction(game, rules, { type: "endTurn" });
      if (!result.ok) return;
      setGame(result.state);
      logEvents(result.events, game, result.state, true);
      if (result.state.currentPlayerId !== game.currentPlayerId) autosave(result.state);
    }, AI_STEP_MS);
    return () => window.clearTimeout(timer);
  }, [game, aiToMove, logEvents, autosave]);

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

  const strike = useMemo(
    () => (singleUnit && hoveredHex && hoverHasEnemy ? strikeFor(state, rules, singleUnit, hoveredHex, hover.unitId) : null),
    [state, singleUnit, hoveredHex, hoverHasEnemy, hover.unitId],
  );
  const attackPreview = useMemo(
    () => (singleUnit && strike ? previewStrike(state, rules, singleUnit, strike) : null),
    [state, singleUnit, strike],
  );
  const movePlan = useMemo(
    () => (commandable.length > 0 && hoveredHex && !hoverHasEnemy ? planGroupMove(state, rules, commandableIds, hoveredHex) : null),
    [state, commandable, commandableIds, hoveredHex, hoverHasEnemy],
  );
  /** Joint attack of a selected group on the hovered enemy hex. */
  const groupAttackPlan = useMemo(
    () => (commandable.length > 1 && hoveredHex && hoverHasEnemy ? planGroupAttack(state, rules, commandableIds, hoveredHex) : null),
    [state, commandable, commandableIds, hoveredHex, hoverHasEnemy],
  );

  /** Rail destinations of a single selected unit that it cannot simply march to. */
  const railOptions = useMemo(() => {
    if (!singleUnit) return [];
    const marching = new Set(groupMoveTargets(state, rules, [singleUnit.id]).map(hexKey));
    return railTargets(state, rules, singleUnit.id).filter((h) => !marching.has(hexKey(h)));
  }, [state, singleUnit]);
  const hoverRail = hoveredHex !== null && railOptions.some((h) => hexKey(h) === hexKey(hoveredHex));

  const moveOverlay = useMemo<MoveOverlay>(
    () => ({
      targets: commandable.length > 0 ? groupMoveTargets(state, rules, commandableIds) : [],
      railTargets: railOptions,
      paths: movePlan?.ok ? movePlan.moves.map((m) => m.path) : [],
      attackHexes: uniqueHexes(commandable.flatMap((u) => attackableHexes(state, rules, u))),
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
      if (aiToMove) return;
      if (unitId) pickUnit(unitId, shiftKey);
      else if (hex && !shiftKey) setSelection({ kind: "hex", hex });
      else if (!hex) setSelection(null);
    },
    [pickUnit, aiToMove],
  );

  const handleDoubleClick = useCallback(
    ({ hex, shiftKey }: MapClick) => {
      if (!hex || aiToMove) return;
      const ids = ownUnitIdsAt(hex);
      if (ids.length > 0) setSelection((current) => addUnits(current, ids, shiftKey));
    },
    [ownUnitIdsAt, aiToMove],
  );

  const runAction = useCallback(
    (action: Action): ActionResult => {
      const result = applyAction(game, rules, action);
      if (result.ok) {
        setGame(result.state);
        setLastError(null);
        logEvents(result.events, game, result.state, false);
      } else {
        setLastError(describeRejection(result.rejection, unitName));
      }
      return result;
    },
    [game, unitName, logEvents],
  );

  const handleSecondaryClick = useCallback(
    ({ hex, unitId }: MapClick) => {
      if (commandable.length === 0 || !hex || aiToMove) return;
      const hasEnemy = unitsAt(state, hex).some((u) => u.ownerId !== state.currentPlayerId);
      if (!hasEnemy) {
        const byRail = singleUnit !== undefined && railOptions.some((h) => hexKey(h) === hexKey(hex));
        runAction(byRail ? { type: "railMove", unitId: singleUnit.id, to: hex } : { type: "moveGroup", unitIds: commandableIds, to: hex });
        return;
      }
      if (!singleUnit) {
        runAction({ type: "groupAttack", unitIds: commandableIds, hex });
        return;
      }
      const clicked = strikeFor(state, rules, singleUnit, hex, unitId);
      if (clicked) runAction(strikeAction(singleUnit, clicked));
    },
    [state, commandable, commandableIds, singleUnit, railOptions, runAction, aiToMove],
  );

  const detailOwnIds = detailHex ? ownUnitIdsAt(detailHex) : [];
  const detailCity = detailHex ? cityAt(state, detailHex) : undefined;

  if (editing) {
    return (
      <EditorView
        rules={rules}
        display={mapDisplay}
        start={defaultDefinitions}
        onClose={() => setEditing(false)}
        onPlay={(next) => {
          setEditing(false);
          replaceGame(next, mods);
        }}
      />
    );
  }

  return (
    <div className="app">
      <GameCanvas
        // A different map needs a new renderer; same-map loads just update the state.
        key={`${state.map.id}|${mods.map((m) => m.id).join(",")}`}
        state={state}
        rules={rules}
        display={mapDisplay}
        fog={visible}
        supplyOverlay={supplyOverlay}
        projectRoutes={projectRoutes}
        selection={selection}
        moveOverlay={moveOverlay}
        onHover={setHover}
        onClick={handleMapClick}
        onDoubleClick={handleDoubleClick}
        onSecondaryClick={handleSecondaryClick}
      />
      {handoverTo && game.winnerId === null && (
        <HandoverScreen
          playerName={game.players.find((p) => p.id === handoverTo)?.name ?? handoverTo}
          color={mapDisplay.playerColors[handoverTo]}
          onStart={() => setHandoverTo(null)}
        />
      )}
      {state.winnerId !== null && (
        <VictoryBanner state={state} playerColors={mapDisplay.playerColors} onNewGame={() => replaceGame(newGame(true, rules), mods)} />
      )}
      <aside className="sidebar">
        <h1>Empire Reimagined</h1>
        <p className="muted">
          Engine v{ENGINE_VERSION} ·{" "}
          <button type="button" className="link-button" onClick={() => setEditing(true)}>
            Scenario editor
          </button>
        </p>
        <TurnBar state={state} rules={rules} playerColors={mapDisplay.playerColors} onEndTurn={endTurn} />
        <SavePanel
          platform={platform}
          state={game}
          scenarioId={scenarioId}
          savesVersion={savesVersion}
          mods={mods}
          baseRules={baseRules}
          onLoad={replaceGame}
          onStartWithMods={(nextMods) => replaceGame(newGame(true, applyMods(baseRules, nextMods).rules), nextMods)}
          onNewGame={(blueIsAi) => replaceGame(newGame(blueIsAi, rules), mods)}
          onSetAi={(playerId, ai) => setGame((g) => setController(g, playerId, ai ? "ai" : "human"))}
        />
        {state.winnerId === null && !aiToMove && (
          <ResearchPanel state={state} rules={rules} onSetResearch={(techId) => runAction({ type: "setResearch", techId })} />
        )}
        {state.winnerId === null && !aiToMove && <ProjectsPanel state={state} rules={rules} onAction={runAction} />}
        {state.winnerId === null && !aiToMove && (
          <DiplomacyPanel state={state} game={game} rules={rules} playerColors={mapDisplay.playerColors} onAction={runAction} />
        )}
        {state.winnerId === null && !aiToMove && (
          <GovernmentPanel state={state} rules={rules} onAdopt={(governmentId) => runAction({ type: "setGovernment", governmentId })} />
        )}
        <label className="map-option">
          <input type="checkbox" checked={showSupply} onChange={(e) => setShowSupply(e.target.checked)} />
          Show supply network
        </label>
        {eventLog.length > 0 && (
          <ul className="combat-log">
            {eventLog.map((text, i) => (
              <li key={i}>{text}</li>
            ))}
          </ul>
        )}

        {detailCity && (
          <CityPanel
            state={state}
            rules={rules}
            city={detailCity}
            playerColors={mapDisplay.playerColors}
            onSetProduction={(cityId, unitTypeId) => runAction({ type: "setProduction", cityId, unitTypeId })}
            onBuy={(cityId) => runAction({ type: "buyUnit", cityId })}
            onSetSeat={(cityId, seat) => runAction({ type: "setProvinceSeat", cityId, seat })}
            onSetGovernor={(cityId, on) => runAction({ type: "setGovernor", cityId, on })}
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
        {groupAttackPlan?.ok && hoveredHex && (
          <GroupAttackPanel state={state} rules={rules} hex={hoveredHex} strikes={groupAttackPlan.strikes} />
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
                : groupAttackPlan && !groupAttackPlan.ok
                  ? describeRejection(groupAttackPlan)
                  : null
            }
            lastError={lastError}
          />
        )}
        {singleUnit && railOptions.length > 0 && (
          <section className="panel">
            <h2>Rail transport</h2>
            <p className="muted">
              {hoverRail ? "Right-click to go by rail. " : "Violet hexes are reachable by rail. "}
              Uses the unit's whole turn (no attack afterwards). Capacity left this turn: {railCapacityLeft(state, rules)} of{" "}
              {railCapacity(state, rules, state.currentPlayerId)} space points.
            </p>
          </section>
        )}
        {singleUnit && !aiToMove && (
          <OrdersPanel state={state} rules={rules} unit={singleUnit} hoveredHex={hoveredHex} onAction={runAction} />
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
          <UnitInfo
            state={state}
            rules={rules}
            unit={focusUnit}
            playerColor={mapDisplay.playerColors[focusUnit.ownerId]}
            next={focusUnit.ownerId === viewerId ? supplyReport(state, rules, focusUnit.ownerId).units[focusUnit.id] : undefined}
          />
        )}

        <TileInfo state={state} rules={rules} playerColors={mapDisplay.playerColors} hex={hoveredHex ?? detailHex} />
        <p className="muted hint">
          Left-click selects, shift-click adds or removes a unit, double-click selects all your units on a hex.
          Right-click moves the selection or attacks an enemy hex (a group attacks together). Esc clears, Enter ends the
          turn. Scroll to zoom, drag to pan. Blue unit markers: filled dot = full movement points, ring = partly used,
          none = no movement points left. End a move in an undefended enemy city to capture it; the star marks a
          capital; taking the enemy capital wins the game. Click a city to choose what it builds; select settlers
          and press B to found a city. H holds position, F lets pioneers fortify, S lets artillery shell the hovered
          fortification, D builds a supply depot. Corner marks on units: amber = limited supply, red = none.
        </p>
      </aside>
    </div>
  );
}
