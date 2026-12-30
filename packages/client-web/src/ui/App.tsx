import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  applyAction,
  applyMods,
  cargoOf,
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
import { battleReports, forecast, type BattleReport } from "../game/battleReport";
import { newAgeFor, type NewAge } from "../game/ages";
import { describeEvent, visibleEvents } from "../game/eventText";
import {
  DEFAULT_GAME,
  defaultDefinitions,
  initialState,
  displayFor,
  newGame,
  rules as baseRules,
  type NewGameOptions,
} from "../game/content";
import { AUTOSAVE_ID, defaultSaveName, storeGame } from "../game/saves";
import { createBrowserPlatform } from "../platform";
import { describeRejection } from "../game/moveText";
import { attackableHexes, previewStrike, strikeAction, strikeFor } from "../game/orders";
import { playSound, soundFor } from "../game/sounds";
import { NONE_SKIPPED, nextReadyUnit, openDecisions, skipUnits, untouchedUnits, type OpenDecision } from "../game/turnHelp";
import { combatEffects, isWorthWatching, type MapEffects } from "../render/animations";
import { addUnits, selectedHex, selectedUnits, selectUnit, toggleUnit, type Selection } from "../game/selection";
import type { MapClick, MoveOverlay } from "../render/MapRenderer";
import { AgeOverlay } from "./AgeOverlay";
import { BattleOverlay } from "./BattleOverlay";
import { BattleHint, BattleReports, BattleView } from "./BattleView";
import { CityMenu } from "./CityMenu";
import { CityOverview, productionName } from "./CityOverview";
import { CityPanel } from "./CityPanel";
import { EditorView } from "./EditorView";
import { FirstSteps } from "./FirstSteps";
import { FoundCityPanel } from "./FoundCityPanel";
import { GameCanvas } from "./GameCanvas";
import { DiplomacyPanel } from "./DiplomacyPanel";
import { GovernmentPanel } from "./GovernmentPanel";
import { GroupAttackPanel } from "./GroupAttackPanel";
import { GroupPanel } from "./GroupPanel";
import { HandoverScreen } from "./HandoverScreen";
import { HelpOverlay } from "./HelpOverlay";
import { HexDetail } from "./HexDetail";
import { HexPopup } from "./HexPopup";
import { setLanguage } from "../i18n";
import { OnlineSession, type Link, type SessionEvents } from "../online/session";
import { LogList, type LogEntry } from "./LogList";
import { OnlinePanel } from "./OnlinePanel";
import { StatisticsOverlay } from "./StatisticsOverlay";
import { MovePanel } from "./MovePanel";
import { NewGamePanel } from "./NewGamePanel";
import { OrdersPanel } from "./OrdersPanel";
import { ProjectsPanel } from "./ProjectsPanel";
import { ResearchPanel } from "./ResearchPanel";
import { SavePanel } from "./SavePanel";
import { SettingsPanel } from "./SettingsPanel";
import { StayPanel } from "./StayPanel";
import { TechTreeOverlay } from "./TechTreeOverlay";
import { TileInfo } from "./TileInfo";
import { TurnBar } from "./TurnBar";
import { UnitInfo } from "./UnitInfo";
import { VictoryBanner } from "./VictoryBanner";

const NO_HOVER: MapClick = { hex: null, unitId: null, shiftKey: false };
/** Pauses between AI actions: long enough to follow fights and moves in sight, none for the rest. */
const AI_FIGHT_MS = 450;
const AI_MOVE_MS = 200;
const AI_HIDDEN_MS = 10;
/** With animations switched off. */
const AI_FAST_MS = 60;
/** Messages kept in the history, and shown on the map. */
const LOG_LENGTH = 100;
const LOG_ON_MAP = 6;

const TABS = [
  ["selection", "Selection"],
  ["empire", "Empire"],
  ["game", "Game"],
] as const;
type Tab = (typeof TABS)[number][0];

/** Host platform services (save storage, later e.g. Steam features). */
const platform = createBrowserPlatform();

function uniqueHexes(hexes: readonly Hex[]): Hex[] {
  return [...new Map(hexes.map((h) => [hexKey(h), h])).values()];
}

/** Code of an invitation the page was opened with (…#join=code). */
function invitationFromAddress(): string | null {
  return window.location.hash.startsWith("#join=") ? window.location.hash.slice("#join=".length) : null;
}

/** The human whose view is shown: the one to move, or the one waiting while the AI plays. */
function viewerOf(game: GameState): string | null {
  const humans = game.players.filter((p) => p.controller !== "ai" && !game.defeatedPlayerIds.includes(p.id));
  return (humans.find((p) => p.id === game.currentPlayerId) ?? humans[0])?.id ?? null;
}

export function App() {
  /** The full game; only actions, saves and the AI see all of it. */
  const [game, showGame] = useState(initialState);
  /** The newest game, also for messages that arrive before the next drawing. */
  const latestGame = useRef(game);
  const setGame = useCallback((next: GameState) => {
    latestGame.current = next;
    showGame(next);
  }, []);
  /** Connection with other browsers, if this is an online game. */
  const [session, setSession] = useState<OnlineSession | null>(null);
  /** Side played here in an online game; set for guests once the host has sent the game. */
  const [localId, setLocalId] = useState<string | null>(null);
  const [onlineProblem, setOnlineProblem] = useState<string | null>(null);
  /** Counts comings and goings, which happen inside the session. */
  const [, countOnlineChange] = useReducer((n: number) => n + 1, 0);
  const [invitation, setInvitation] = useState(invitationFromAddress);
  const leaveOnline = useCallback(() => {
    session?.close();
    setSession(null);
    setLocalId(null);
    setOnlineProblem(null);
  }, [session]);
  /** Mods of the running game and the rules they produce. */
  const [mods, setMods] = useState<readonly Mod[]>([]);
  const rules = useMemo(() => applyMods(baseRules, mods).rules, [mods]);
  /** Whose eyes the screen shows (fog of war); null when no human plays. */
  const seer = useCallback(
    (of: GameState) => (localId === null ? viewerOf(of) : of.defeatedPlayerIds.includes(localId) ? null : localId),
    [localId],
  );
  const viewerId = seer(game);
  /** What the viewer knows: enemy units outside their vision are left out. Everything on screen uses this. */
  const state = useMemo(() => (viewerId ? viewForPlayer(game, rules, viewerId) : game), [game, viewerId]);
  const display = useMemo(() => displayFor(game.players), [game.players]);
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
  const [eventLog, setEventLog] = useState<readonly LogEntry[]>([]);
  /** Messages since the player's last turn started or order was given, shown on the map. */
  const [news, setNews] = useState<readonly LogEntry[]>([]);
  /** Fights of the player's last attack, explained in the sidebar. */
  const [lastFights, setLastFights] = useState<readonly BattleReport[]>([]);
  /** Past fight opened from a message. */
  const [openReport, setOpenReport] = useState<BattleReport | null>(null);
  const closeReport = useCallback(() => setOpenReport(null), []);
  const [settings, setSettings] = useState(platform.settings.load);
  // Every element created from here on is in this language.
  setLanguage(settings.language);
  /** Choices for the last new game, offered again for the next one. */
  const [gameOptions, setGameOptions] = useState<NewGameOptions>(DEFAULT_GAME);
  const [tab, setTab] = useState<Tab>("selection");
  const [showHelp, setShowHelp] = useState(false);
  const [showTree, setShowTree] = useState(false);
  /** A new age to announce, until the player has seen it. */
  const [newAge, setNewAge] = useState<NewAge | null>(null);
  const [showStatistics, setShowStatistics] = useState(false);
  const closeStatistics = useCallback(() => setShowStatistics(false), []);
  const [cityMenu, setCityMenu] = useState<{ readonly cityId: string; readonly at: { readonly x: number; readonly y: number } } | null>(null);
  const closeCityMenu = useCallback(() => setCityMenu(null), []);
  /** Terrain properties opened with a right click. */
  const [hexPopup, setHexPopup] = useState<{
    readonly hex: Hex;
    readonly at: { readonly x: number; readonly y: number };
    readonly problem: string | null;
  } | null>(null);
  const closeHexPopup = useCallback(() => setHexPopup(null), []);
  /** Units told to do nothing this turn. */
  const [skipped, setSkipped] = useState(NONE_SKIPPED);
  /** End Turn was pressed with something left to do and waits for a second press. */
  const [confirmingEnd, setConfirmingEnd] = useState(false);
  const [effects, setEffects] = useState<MapEffects | null>(null);
  const [focus, setFocus] = useState<{ readonly hex: Hex } | null>(null);
  /** Pause before the next AI action, set by what the last one showed. */
  const aiPause = useRef(AI_MOVE_MS);

  const changeSettings = useCallback((next: typeof settings) => {
    setSettings(next);
    platform.settings.save(next);
  }, []);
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
    setNews([]);
    setLastFights([]);
    setOpenReport(null);
    setEffects(null);
    setLastError(null);
    setNewAge(null);
  }, []);

  const startGame = useCallback(
    (options: NewGameOptions, nextMods: readonly Mod[] = mods) => {
      leaveOnline();
      const { seed: _once, ...lasting } = options;
      setGameOptions(lasting);
      replaceGame(newGame(options, applyMods(baseRules, nextMods).rules), nextMods);
      setTab("selection");
    },
    [mods, replaceGame, leaveOnline],
  );

  /** All humans are out; what the computer players do among themselves is not played on. */
  const closeNewAge = useCallback(() => setNewAge(null), []);
  const beaten = game.winnerId === null && viewerId === null && game.players.some((p) => p.controller !== "ai");
  const computerToMove = game.winnerId === null && !beaten && isAiPlayer(game, game.currentPlayerId);
  /** It is the turn of somebody at another screen. */
  const friendToMove = game.winnerId === null && localId !== null && !computerToMove && game.currentPlayerId !== localId;
  /** Nothing to do here but watch. */
  const aiToMove = computerToMove || friendToMove;

  /** Shows what an action did: log, sound, animations; `append` keeps earlier news (used during AI turns). */
  const showEvents = useCallback(
    (events: readonly GameEvent[], before: GameState, after: GameState, append: boolean, fallback?: "move") => {
      const viewer = seer(before);
      const seenBefore = viewer ? viewForPlayer(before, rules, viewer) : before;
      const seenAfter = viewer ? viewForPlayer(after, rules, viewer) : after;
      const shown = visibleEvents(events, before, after, seenAfter);
      // The budget is always visible in the turn bar.
      const reports = battleReports(before, rules, events);
      const age = newAgeFor(shown, after, localId);
      if (age) setNewAge(age);
      let fight = 0;
      const texts = shown
        .filter((e) => e.type !== "budget")
        .map((e): LogEntry => {
          const report = e.type === "combat" ? reports[fight++] : undefined;
          return { text: describeEvent(e, before, rules), ...(report ? { report } : {}) };
        });
      if (!append && reports.length > 0) setLastFights(reports);
      setEventLog((log) => [...log, ...texts].slice(-LOG_LENGTH));
      setNews((old) => (append ? [...old, ...texts] : texts.length > 0 ? texts : old).slice(-LOG_ON_MAP));
      if (settings.sound) {
        const sound = soundFor(shown, viewer) ?? fallback;
        if (sound) playSound(sound);
      }
      const fights = combatEffects(events, seenBefore).length > 0;
      if (fights) setEffects((last) => ({ id: (last?.id ?? 0) + 1, events, before: seenBefore }));
      if (!isWorthWatching(seenBefore, seenAfter, events)) aiPause.current = AI_HIDDEN_MS;
      else aiPause.current = !settings.animations ? AI_FAST_MS : fights ? AI_FIGHT_MS : AI_MOVE_MS;
    },
    [rules, seer, localId, settings.sound, settings.animations],
  );

  /** Autosave whenever a human player is about to move. */
  const autosave = useCallback((next: GameState) => {
    if (isAiPlayer(next, next.currentPlayerId)) return;
    const slot = { id: AUTOSAVE_ID, name: defaultSaveName(next), autosave: true };
    storeGame(platform.saves, next, next.map.id, slot, new Date(), mods).then(
      () => setSavesVersion((v) => v + 1),
      (e: unknown) => setLastError(`Autosave failed: ${e}`),
    );
  }, [mods]);

  const decisions = useMemo(() => (aiToMove ? [] : openDecisions(state, rules)), [aiToMove, state, rules]);
  const untouched = useMemo(
    () => (aiToMove || !settings.warnUnits ? [] : untouchedUnits(state, rules, skipped)),
    [aiToMove, settings.warnUnits, state, rules, skipped],
  );
  const attention = useMemo(() => (confirmingEnd ? uniqueHexes(untouched.map((u) => u.hex)) : []), [confirmingEnd, untouched]);
  useEffect(() => setConfirmingEnd(false), [game, skipped]);

  /** Ends the turn; with decisions open or units forgotten, only when `force` is set (second press). */
  const endTurn = useCallback(
    (force: boolean) => {
      if (aiToMove || handoverTo) return;
      if ((decisions.length > 0 || untouched.length > 0) && !force) {
        setConfirmingEnd(true);
        return;
      }
      const result = applyAction(game, rules, { type: "endTurn" });
      if (!result.ok) return;
      setGame(result.state);
      session?.share({ type: "endTurn" }, result.state);
      setSelection(null);
      setNews([]);
      setLastFights([]);
      showEvents(result.events, game, result.state, false);
      autosave(result.state);
      if (localId === null && result.state.winnerId === null && !isAiPlayer(result.state, result.state.currentPlayerId)) {
        setHandoverTo(result.state.currentPlayerId);
      }
    },
    [game, rules, aiToMove, handoverTo, decisions, untouched, showEvents, autosave, session, localId],
  );

  const selectCity = useCallback(
    (cityId: string) => {
      const city = state.cities[cityId];
      if (!city) return;
      setSelection({ kind: "hex", hex: city.hex });
      setFocus({ hex: city.hex });
      setTab("selection");
    },
    [state],
  );
  const decide = useCallback(
    (decision: OpenDecision) => (decision.kind === "city" ? selectCity(decision.city.id) : setShowTree(true)),
    [selectCity],
  );

  const selectNextUnit = useCallback(() => {
    if (aiToMove) return;
    const next = nextReadyUnit(state, rules, selection?.kind === "units" ? selection.focusId : null, skipped);
    if (!next) return;
    // Looking after the units answers the question; the next press asks again if some are left.
    setConfirmingEnd(false);
    setSelection(selectUnit(next.id));
    setFocus({ hex: next.hex });
    setTab("selection");
  }, [state, rules, selection, skipped, aiToMove]);

  // The AI plays one action per tick until its turn ends.
  useEffect(() => {
    // In an online game only the host plays the computer's sides.
    if (!computerToMove || session?.role === "guest") return;
    const timer = window.setTimeout(() => {
      let action = nextAiAction(game, rules);
      let result = applyAction(game, rules, action);
      // A rejected AI action would be an engine bug; end the turn rather than stall the game.
      if (!result.ok) result = applyAction(game, rules, (action = { type: "endTurn" }));
      if (!result.ok) return;
      setGame(result.state);
      session?.share(action, result.state);
      showEvents(result.events, game, result.state, true);
      if (result.state.currentPlayerId !== game.currentPlayerId) autosave(result.state);
    }, aiPause.current);
    return () => window.clearTimeout(timer);
  }, [game, rules, computerToMove, showEvents, autosave, session]);

  /** What the session needs from the app; always the newest version, as it outlives single drawings. */
  const online = useRef<SessionEvents | null>(null);
  online.current = {
    current: () => ({ state: latestGame.current, mods }),
    onGame: (next, nextMods, playerId) => {
      setMods(nextMods);
      setGame(next);
      setLocalId(playerId);
      setSelection(null);
      setHandoverTo(null);
    },
    onAction: (action) => {
      const before = latestGame.current;
      const result = applyAction(before, rules, action);
      if (!result.ok) return null;
      setGame(result.state);
      showEvents(result.events, before, result.state, true);
      if (result.state.currentPlayerId !== before.currentPlayerId) autosave(result.state);
      return result.state;
    },
    onChange: (problem) => {
      setOnlineProblem(problem ?? null);
      countOnlineChange();
    },
  };
  const openSession = (role: "host" | "guest", playerId: string) => {
    const created = new OnlineSession(role, playerId, {
      current: () => online.current!.current(),
      onGame: (...args) => online.current!.onGame(...args),
      onAction: (action) => online.current!.onAction(action),
      onChange: (problem) => online.current!.onChange(problem),
    });
    setSession(created);
    return created;
  };
  const welcomeGuest = (link: Link, playerId: string) => {
    const host = session ?? openSession("host", viewerId ?? game.currentPlayerId);
    setLocalId(host.playerId);
    setHandoverTo(null);
    // The computer hands its side over to the guest.
    if (isAiPlayer(latestGame.current, playerId)) {
      setGame(setController(latestGame.current, playerId, "human"));
      host.sendGameToAll();
    }
    host.connect(link, playerId);
  };
  const joinHost = (link: Link) => {
    session?.close();
    setEventLog([]);
    setNews([]);
    openSession("guest", "").connect(link);
    setInvitation(null);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  };
  // Whoever follows an invitation finds it entered already.
  useEffect(() => {
    if (invitation) setTab("game");
  }, [invitation]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (editing || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === "?") setShowHelp((shown) => !shown);
      if (showHelp) return;
      if (e.key.toLowerCase() === "t" && !e.ctrlKey && !e.metaKey && !aiToMove && state.winnerId === null) setShowTree((shown) => !shown);
      if (showTree || newAge) return;
      if (e.key === "Escape") {
        setSelection(null);
        setConfirmingEnd(false);
      }
      if (e.key.toLowerCase() === "n" && !e.ctrlKey && !e.metaKey) selectNextUnit();
      // Buttons handle Enter themselves; avoid ending two turns at once.
      if (e.key === "Enter" && !e.repeat && !(e.target instanceof HTMLButtonElement)) endTurn(confirmingEnd);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [endTurn, confirmingEnd, selectNextUnit, showHelp, showTree, newAge, editing, aiToMove, state.winnerId]);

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
  const attackForecast = useMemo(
    () =>
      attackPreview && "attack" in attackPreview
        ? forecast(state, rules, attackPreview.attackerId, attackPreview.targetId, attackPreview.kind)
        : null,
    [state, rules, attackPreview],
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
      if (hex) setTab("selection");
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
        session?.share(action, result.state);
        setLastError(null);
        const moved = action.type === "moveUnit" || action.type === "moveGroup" || action.type === "railMove";
        showEvents(result.events, game, result.state, false, moved ? "move" : undefined);
      } else {
        setLastError(describeRejection(result.rejection, unitName));
      }
      return result;
    },
    [game, rules, unitName, showEvents, session],
  );

  /** Every selected unit holds its position for good; if all do already, they are released. */
  const holdAll = useCallback(() => {
    let next = game;
    const release = commandable.every((u) => u.guard || u.holding);
    for (const id of commandableIds) {
      const action = { type: release ? "releaseHold" : "holdPosition", unitId: id } as const;
      const result = applyAction(next, rules, action);
      if (!result.ok) continue;
      next = result.state;
      session?.share(action, next);
    }
    if (next !== game) setGame(next);
  }, [game, rules, commandable, commandableIds, session]);

  /** The selected units do nothing this turn; on to the next one. */
  const skipSelected = useCallback(() => {
    if (commandableIds.length === 0 || aiToMove) return;
    const now = skipUnits(state, skipped, commandableIds);
    setSkipped(now);
    const next = nextReadyUnit(state, rules, commandableIds.at(-1)!, now);
    setSelection(next ? selectUnit(next.id) : null);
    if (next) setFocus({ hex: next.hex });
  }, [state, rules, skipped, commandableIds, aiToMove]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
      if (editing || showHelp || showTree || newAge || openReport || commandableIds.length === 0 || typing) return;
      // Space on a focused button presses that button.
      if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        skipSelected();
      }
      // Single units have H among their special orders.
      if (e.key.toLowerCase() === "h" && commandableIds.length > 1) holdAll();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editing, showHelp, showTree, newAge, openReport, commandableIds, skipSelected, holdAll]);

  const handleSecondaryClick = useCallback(
    ({ hex, unitId, shiftKey, pointer }: MapClick) => {
      if (!hex || aiToMove || state.winnerId !== null) return;
      // Own city: production menu, unless the selected units can move in (Shift always opens the menu).
      const city = cityAt(state, hex);
      if (city?.ownerId === state.currentPlayerId && pointer) {
        const byRail = singleUnit !== undefined && railOptions.some((h) => hexKey(h) === hexKey(hex));
        const canEnter = commandable.length > 0 && (byRail || planGroupMove(state, rules, commandableIds, hex).ok);
        if (shiftKey || !canEnter) {
          setCityMenu({ cityId: city.id, at: pointer });
          return;
        }
      }
      /** Terrain at the pointer, with the reason if an order was impossible. */
      const showHex = (problem: string | null) => pointer && setHexPopup({ hex, at: pointer, problem });
      if (commandable.length === 0 || shiftKey) return showHex(null);
      if (!unitsAt(state, hex).some((u) => u.ownerId !== state.currentPlayerId)) {
        const byRail = singleUnit !== undefined && railOptions.some((h) => hexKey(h) === hexKey(hex));
        const plan = planGroupMove(state, rules, commandableIds, hex);
        if (byRail) runAction({ type: "railMove", unitId: singleUnit.id, to: hex });
        else if (plan.ok) runAction({ type: "moveGroup", unitIds: commandableIds, to: hex });
        // Units standing here already: nothing to explain.
        else showHex(plan.reason === "same-hex" ? null : describeRejection(plan, unitName));
        return;
      }
      if (!singleUnit) {
        const plan = planGroupAttack(state, rules, commandableIds, hex);
        if (plan.ok) runAction({ type: "groupAttack", unitIds: commandableIds, hex });
        else showHex(describeRejection(plan));
        return;
      }
      const clicked = strikeFor(state, rules, singleUnit, hex, unitId);
      const preview = clicked && previewStrike(state, rules, singleUnit, clicked);
      if (clicked && preview && "attack" in preview) runAction(strikeAction(singleUnit, clicked));
      else showHex(preview && !("attack" in preview) ? `Cannot attack: ${describeRejection(preview)}` : null);
    },
    [state, rules, commandable, commandableIds, singleUnit, railOptions, runAction, unitName, aiToMove],
  );

  /** Touch screens have no right button: a tap on a hex the selection can reach shows what would happen, a second tap does it. */
  const tapped = useRef<string | null>(null);
  const handleTap = useCallback(
    (click: MapClick) => {
      const key = click.hex && hexKey(click.hex);
      const possible = [...moveOverlay.targets, ...moveOverlay.railTargets, ...moveOverlay.attackHexes].some((h) => hexKey(h) === key);
      if (!click.touch || !key || !possible) {
        tapped.current = null;
        handleMapClick(click);
      } else if (tapped.current === key) {
        tapped.current = null;
        handleSecondaryClick(click);
      } else tapped.current = key;
    },
    [moveOverlay, handleMapClick, handleSecondaryClick],
  );

  const detailOwnIds = detailHex ? ownUnitIdsAt(detailHex) : [];
  const detailCity = detailHex ? cityAt(state, detailHex) : undefined;

  if (editing) {
    return (
      <EditorView
        rules={rules}
        display={display}
        start={defaultDefinitions}
        onClose={() => setEditing(false)}
        onPlay={(next) => {
          setEditing(false);
          replaceGame(next, mods);
        }}
      />
    );
  }

  const cityPanel = detailCity && (
    <CityPanel
      state={state}
      rules={rules}
      city={detailCity}
      playerColors={display.playerColors}
      onSetProduction={(cityId, unitTypeId) => runAction({ type: "setProduction", cityId, unitTypeId })}
      onBuy={(cityId) => runAction({ type: "buyUnit", cityId })}
      onSetSeat={(cityId, seat) => runAction({ type: "setProvinceSeat", cityId, seat })}
      onSetGovernor={(cityId, on) => runAction({ type: "setGovernor", cityId, on })}
      onResearch={(techId) => {
        runAction({ type: "setResearchGoal", techId });
        setShowTree(true);
      }}
    />
  );
  const playing = state.winnerId === null && !aiToMove;
  const proposals = playing ? state.proposals.filter((p) => p.toPlayerId === state.currentPlayerId).length : 0;

  const selectionTab = (
    <>
      {!settings.introDone && playing && viewerId && (
        <FirstSteps
          compact={selection !== null}
          state={state}
          rules={rules}
          playerId={viewerId}
          onClose={() => changeSettings({ ...settings, introDone: true })}
          onHelp={() => setShowHelp(true)}
        />
      )}
      {selection?.kind === "hex" && cityPanel}
      {selection?.kind === "units" && detailCity && detailCity.ownerId === state.currentPlayerId && playing && (
        <button type="button" className={detailCity.producing ? "build-row city-line" : "build-row city-line attention"} onClick={() => selectCity(detailCity.id)}>
          <span className="build-text">
            <span>{detailCity.name}</span>
            <span className="muted">builds: {productionName(rules, detailCity)}</span>
          </span>
          <span className="build-turns">Change</span>
        </button>
      )}
      {groupAttackPlan?.ok && hoveredHex && (
        <GroupAttackPanel state={state} rules={rules} hex={hoveredHex} strikes={groupAttackPlan.strikes} colors={display.playerColors} />
      )}
      {attackForecast ? (
        <section className="panel attack-panel">
          <h2>Attack forecast</h2>
          <BattleView report={attackForecast} rules={rules} colors={display.playerColors} />
        </section>
      ) : (
        lastFights.length > 0 &&
        !groupAttackPlan?.ok && (
          <section className="panel attack-panel">
            <BattleReports
              key={lastFights[0]!.strike.striker.id + state.rngState}
              reports={lastFights}
              rules={rules}
              colors={display.playerColors}
              title="What happened"
              onClose={() => setLastFights([])}
            />
          </section>
        )
      )}
      {commandable.length > 0 && (
        <MovePanel
          rules={rules}
          units={commandable}
          travelling={[...new Set(commandable.flatMap((u) => [u, ...cargoOf(state, u)]))]}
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
      {commandable.length === 0 && lastError && <p className="move-blocked">Order rejected: {lastError}</p>}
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
      {singleUnit && !aiToMove && (
        <OrdersPanel state={state} rules={rules} unit={singleUnit} hoveredHex={hoveredHex} onAction={runAction} />
      )}
      {commandable.some((u) => u.movesLeft > 0) && playing && (
        <StayPanel state={state} units={commandable} onHold={holdAll} onSkip={skipSelected} />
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
      {detailHex && unitsAt(state, detailHex).length > 0 && (
        <HexDetail
          state={state}
          rules={rules}
          display={display}
          hex={detailHex}
          selectedUnitIds={groupUnits.map((u) => u.id)}
          onSelectUnit={pickUnit}
          onSelectAll={detailOwnIds.length > 0 ? () => setSelection((current) => addUnits(current, detailOwnIds, false)) : undefined}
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
          playerColor={display.playerColors[focusUnit.ownerId]}
          next={focusUnit.ownerId === viewerId ? supplyReport(state, rules, focusUnit.ownerId).units[focusUnit.id] : undefined}
        />
      )}
      {selection?.kind !== "hex" && detailCity?.ownerId !== state.currentPlayerId && cityPanel}
      <TileInfo state={state} rules={rules} playerColors={display.playerColors} hex={hoveredHex ?? detailHex} />
    </>
  );

  const empireTab = (
    <>
      <label className="map-option">
        <input type="checkbox" checked={showSupply} onChange={(e) => setShowSupply(e.target.checked)} />
        Show supply network on the map
      </label>
      {playing ? (
        <>
          <CityOverview state={state} rules={rules} playerColors={display.playerColors} onSelectCity={selectCity} onOpenMenu={(cityId, at) => setCityMenu({ cityId, at })} />
          <ResearchPanel state={state} rules={rules} onOpenTree={() => setShowTree(true)} />
          <DiplomacyPanel state={state} game={game} rules={rules} playerColors={display.playerColors} onAction={runAction} />
          <GovernmentPanel state={state} rules={rules} onAdopt={(governmentId) => runAction({ type: "setGovernment", governmentId })} />
          <ProjectsPanel state={state} rules={rules} onAction={runAction} />
        </>
      ) : (
        <p className="muted">Available during your turn.</p>
      )}
    </>
  );

  const gameTab = (
    <>
      <OnlinePanel
        state={game}
        localId={localId ?? viewerId}
        session={session}
        problem={onlineProblem}
        invitation={invitation}
        onGuest={welcomeGuest}
        onHost={joinHost}
        onLeave={leaveOnline}
      />
      <NewGamePanel state={game} rules={rules} options={gameOptions} onStart={startGame} />
      <SavePanel
        platform={platform}
        state={game}
        scenarioId={game.map.id}
        savesVersion={savesVersion}
        mods={mods}
        baseRules={baseRules}
        onLoad={(next, nextMods) => {
          leaveOnline();
          replaceGame(next, nextMods);
        }}
        onStartWithMods={(nextMods) => startGame(gameOptions, nextMods)}
        onSetAi={(playerId, ai) => setGame(setController(game, playerId, ai ? "ai" : "human"))}
      />
      <SettingsPanel settings={settings} onChange={changeSettings} onHelp={() => setShowHelp(true)} />
      <details className="panel">
        <summary>History</summary>
        <LogList entries={eventLog} className="history" onOpen={setOpenReport} />
        {eventLog.length === 0 && <p className="muted">Nothing has happened yet.</p>}
      </details>
      <p className="muted">
        Engine v{ENGINE_VERSION} ·{" "}
        <button type="button" className="link-button" onClick={() => setEditing(true)}>
          Scenario editor
        </button>
      </p>
    </>
  );

  return (
    <div className="app">
      <div className="map-area">
        <GameCanvas
          // A different map needs a new renderer; same-map loads just update the state.
          key={`${state.map.id}|${mods.map((m) => m.id).join(",")}`}
          state={state}
          viewerId={viewerId}
          attention={attention}
          effects={effects}
          animate={settings.animations}
          focus={focus}
          rules={rules}
          display={display}
          fog={visible}
          supplyOverlay={supplyOverlay}
          projectRoutes={projectRoutes}
          selection={selection}
          moveOverlay={moveOverlay}
          onHover={setHover}
          onClick={handleTap}
          onDoubleClick={handleDoubleClick}
          onSecondaryClick={handleSecondaryClick}
        />
        {news.length > 0 && <LogList entries={news} className="news" onOpen={setOpenReport} />}
        {attackForecast && hover.pointer && !cityMenu && !hexPopup && (
          <BattleHint report={attackForecast} rules={rules} colors={display.playerColors} at={hover.pointer} />
        )}
        {(state.winnerId !== null || beaten) && (
          <VictoryBanner
            state={state}
            beaten={beaten}
            playerColors={display.playerColors}
            onNewGame={() => startGame(gameOptions)}
            onStatistics={() => setShowStatistics(true)}
          />
        )}
      </div>
      <aside className="sidebar game-sidebar">
        <TurnBar
          state={state}
          friendToMove={friendToMove}
          rules={rules}
          playerColors={display.playerColors}
          decisions={decisions}
          skipped={skipped}
          untouched={untouched.length}
          confirming={confirmingEnd}
          onDecide={decide}
          onSelectCity={selectCity}
          onOpenTree={() => setShowTree(true)}
          onNextUnit={selectNextUnit}
          onEndTurn={endTurn}
        />
        <nav className="tabs" role="tablist">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "tab active" : "tab"} onClick={() => setTab(id)}>
              {label}
              {id === "empire" && proposals > 0 && <span className="badge">{proposals}</span>}
            </button>
          ))}
          <button type="button" className="tab" title="Controls and rules (?)" onClick={() => setShowHelp(true)}>
            ?
          </button>
        </nav>
        <div className="sidebar-content">{tab === "selection" ? selectionTab : tab === "empire" ? empireTab : gameTab}</div>
      </aside>
      {handoverTo && game.winnerId === null && (
        <HandoverScreen
          playerName={game.players.find((p) => p.id === handoverTo)?.name ?? handoverTo}
          color={display.playerColors[handoverTo]}
          onStart={() => setHandoverTo(null)}
        />
      )}
      {cityMenu && playing && state.cities[cityMenu.cityId] && (
        <CityMenu
          key={cityMenu.cityId}
          state={state}
          rules={rules}
          city={state.cities[cityMenu.cityId]!}
          at={cityMenu.at}
          color={display.playerColors[state.currentPlayerId]}
          onAction={runAction}
          onOpenCity={selectCity}
          onOpenTree={() => setShowTree(true)}
          onOpenTerrain={() => setHexPopup({ hex: state.cities[cityMenu.cityId]!.hex, at: cityMenu.at, problem: null })}
          onClose={closeCityMenu}
        />
      )}
      {hexPopup && (
        <HexPopup
          state={state}
          rules={rules}
          playerColors={display.playerColors}
          hex={hexPopup.hex}
          at={hexPopup.at}
          problem={hexPopup.problem}
          onClose={closeHexPopup}
        />
      )}
      {showTree && playing && (
        <TechTreeOverlay
          state={state}
          rules={rules}
          playerColors={display.playerColors}
          onAction={runAction}
          onClose={() => setShowTree(false)}
        />
      )}
      {newAge && !handoverTo && playing && (
        <AgeOverlay
          age={newAge}
          state={state}
          rules={rules}
          playerColors={display.playerColors}
          onOpenTree={() => {
            setNewAge(null);
            setShowTree(true);
          }}
          onClose={closeNewAge}
        />
      )}
      {showStatistics && <StatisticsOverlay state={game} playerColors={display.playerColors} onClose={closeStatistics} />}
      {openReport && <BattleOverlay report={openReport} rules={rules} colors={display.playerColors} onClose={closeReport} />}
      {showHelp && <HelpOverlay rules={rules} onClose={() => setShowHelp(false)} />}
    </div>
  );
}
