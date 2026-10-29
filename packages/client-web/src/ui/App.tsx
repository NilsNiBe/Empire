import { useState } from "react";
import { ENGINE_VERSION, type Hex } from "@empire/engine";
import { terrainById, testGameMap } from "../game/content";
import { GameCanvas } from "./GameCanvas";
import { TileInfo } from "./TileInfo";

const terrainColors = Object.fromEntries(Object.values(terrainById).map((t) => [t.id, t.color]));

export function App() {
  const [hoveredHex, setHoveredHex] = useState<Hex | null>(null);

  return (
    <div className="app">
      <GameCanvas map={testGameMap} terrainColors={terrainColors} onHoverHex={setHoveredHex} />
      <aside className="sidebar">
        <h1>Empire Reimagined</h1>
        <p className="muted">Engine v{ENGINE_VERSION}</p>
        <TileInfo map={testGameMap} hex={hoveredHex} />
        <p className="muted hint">Scroll to zoom, drag to pan.</p>
      </aside>
    </div>
  );
}
