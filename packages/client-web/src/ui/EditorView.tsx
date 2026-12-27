import { useMemo, useState } from "react";
import {
  hexToOffset,
  loadScenario,
  setController,
  UNKNOWN_TERRAIN_ID,
  type GameRules,
  type GameState,
  type MapDefinition,
  type ScenarioDefinition,
} from "@empire/engine";
import {
  addUnit,
  blankDraft,
  draftToState,
  exportDraft,
  paintTerrain,
  removeUnit,
  toggleCity,
  toggleResource,
  validateDraft,
  type Draft,
} from "../game/editor";
import type { MapRendererDisplay, MoveOverlay } from "../render/MapRenderer";
import { GameCanvas } from "./GameCanvas";

type Props = {
  rules: GameRules;
  display: MapRendererDisplay;
  start: { readonly map: MapDefinition; readonly scenario: ScenarioDefinition };
  onClose: () => void;
  onPlay: (state: GameState) => void;
};

type Tool = "terrain" | "city" | "unit" | "resource";

const NO_OVERLAY: MoveOverlay = { targets: [], railTargets: [], paths: [], attackHexes: [], targetUnitId: null };
const CITY_NAMES = ["Alder", "Brook", "Cairn", "Dale", "Elm", "Fen", "Glen", "Holt", "Isle", "Jade", "Kell", "Loch"];

/** Scenario and map editor (design doc 13, phase 5). Left click applies the tool, right click removes units. */
export function EditorView({ rules, display, start, onClose, onPlay }: Props) {
  const [draft, setDraft] = useState<Draft>(start);
  const [tool, setTool] = useState<Tool>("terrain");
  const [symbol, setSymbol] = useState(".");
  const [ownerId, setOwnerId] = useState(start.scenario.players[0]?.id ?? "p1");
  const [unitType, setUnitType] = useState("infantry");
  const [resourceId, setResourceId] = useState(rules.resources.resources[0]?.id ?? "");
  const [size, setSize] = useState({ width: 16, height: 10 });
  const [showExport, setShowExport] = useState(false);

  const state = useMemo(() => draftToState(draft, rules), [draft, rules]);
  const problem = useMemo(() => validateDraft(draft, rules), [draft, rules]);
  const exported = showExport ? exportDraft(draft) : null;

  const apply = (cell: readonly [number, number]) => {
    if (tool === "terrain") setDraft(paintTerrain(draft, cell, symbol));
    else if (tool === "city") setDraft(toggleCity(draft, cell, ownerId, CITY_NAMES[draft.scenario.cities.length % CITY_NAMES.length]!));
    else if (tool === "unit") setDraft(addUnit(draft, cell, ownerId, unitType));
    else setDraft(toggleResource(draft, cell, resourceId));
  };
  const toCell = (h: { q: number; r: number }) => {
    const { col, row } = hexToOffset(h);
    return [col, row] as const;
  };

  return (
    <div className="app">
      <GameCanvas
        key={`${draft.map.width}x${draft.map.height}`}
        state={state}
        rules={rules}
        display={display}
        fog={null}
        supplyOverlay={null}
        projectRoutes={[]}
        selection={null}
        moveOverlay={NO_OVERLAY}
        onHover={() => {}}
        onClick={({ hex }) => hex && apply(toCell(hex))}
        onDoubleClick={() => {}}
        onSecondaryClick={({ hex }) => hex && setDraft(removeUnit(draft, toCell(hex)))}
      />
      <aside className="sidebar">
        <h1>Scenario editor</h1>
        <button type="button" className="secondary-button" onClick={onClose}>
          Back to the game
        </button>
        <section className="panel">
          <h2>Tool</h2>
          <div className="new-game-row">
            {(["terrain", "city", "unit", "resource"] as const).map((t) => (
              <button key={t} type="button" className={t === tool ? "build-option active" : "build-option"} onClick={() => setTool(t)}>
                {t}
              </button>
            ))}
          </div>
          {tool === "terrain" && (
            <div className="new-game-row">
              {rules.terrain.terrains
                .filter((t) => t.id !== UNKNOWN_TERRAIN_ID)
                .filter((t) => t.symbol !== "C")
                .map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={t.symbol === symbol ? "build-option active" : "build-option"}
                    onClick={() => setSymbol(t.symbol)}
                  >
                    {t.name}
                  </button>
                ))}
            </div>
          )}
          {(tool === "city" || tool === "unit") && (
            <select value={ownerId} onChange={(e) => setOwnerId(e.target.value)} aria-label="Owner">
              {draft.scenario.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
          {tool === "unit" && (
            <select value={unitType} onChange={(e) => setUnitType(e.target.value)} aria-label="Unit type">
              {rules.units.unitTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
          {tool === "resource" && (
            <select value={resourceId} onChange={(e) => setResourceId(e.target.value)} aria-label="Resource">
              {rules.resources.resources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          )}
          <p className="muted">
            Left click applies the tool (cities toggle; the first city of a side is its capital). Right click removes the
            last unit placed on a hex.
          </p>
        </section>
        <section className="panel">
          <h2>Check</h2>
          {problem ? <p className="move-blocked">{problem}</p> : <p className="move-ok">The scenario is valid.</p>}
          <div className="new-game-row">
            <button
              type="button"
              className="secondary-button"
              disabled={problem !== null}
              onClick={() => onPlay(draft.scenario.players.slice(1).reduce((s, p) => setController(s, p.id, "ai"), loadScenario(draft.scenario, draft.map, rules)))}
            >
              Play against the AI
            </button>
            <button type="button" className="secondary-button" onClick={() => setShowExport(!showExport)}>
              {showExport ? "Hide JSON" : "Export JSON"}
            </button>
          </div>
          {exported && (
            <>
              <h3>maps/{draft.map.id}.json</h3>
              <textarea className="export" readOnly value={exported.map} rows={6} />
              <h3>scenarios/{draft.scenario.id}.json</h3>
              <textarea className="export" readOnly value={exported.scenario} rows={6} />
            </>
          )}
        </section>
        <section className="panel">
          <h2>New map</h2>
          <div className="save-row">
            <input
              type="number"
              min={4}
              max={40}
              value={size.width}
              onChange={(e) => setSize({ ...size, width: Number(e.target.value) })}
              aria-label="Width"
            />
            <span>×</span>
            <input
              type="number"
              min={4}
              max={30}
              value={size.height}
              onChange={(e) => setSize({ ...size, height: Number(e.target.value) })}
              aria-label="Height"
            />
            <button
              type="button"
              className="secondary-button"
              onClick={() => setDraft(blankDraft(size.width, size.height, draft.scenario.players))}
            >
              Blank map
            </button>
          </div>
        </section>
      </aside>
    </div>
  );
}
