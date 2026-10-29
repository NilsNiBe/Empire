import { useState } from "react";
import { ENGINE_VERSION, type Hex } from "@empire/engine";
import { initialState, mapDisplay, rules } from "../game/content";
import { GameCanvas } from "./GameCanvas";
import { TileInfo } from "./TileInfo";

export function App() {
  const [state] = useState(initialState);
  const [hoveredHex, setHoveredHex] = useState<Hex | null>(null);

  return (
    <div className="app">
      <GameCanvas state={state} rules={rules} display={mapDisplay} onHoverHex={setHoveredHex} />
      <aside className="sidebar">
        <h1>Empire Reimagined</h1>
        <p className="muted">Engine v{ENGINE_VERSION}</p>
        <TileInfo state={state} rules={rules} playerColors={mapDisplay.playerColors} hex={hoveredHex} />
        <p className="muted hint">Scroll to zoom, drag to pan.</p>
      </aside>
    </div>
  );
}
