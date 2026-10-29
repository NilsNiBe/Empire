import { ENGINE_VERSION } from "@empire/engine";
import { GameCanvas } from "./GameCanvas";

export function App() {
  return (
    <div className="app">
      <GameCanvas />
      <aside className="sidebar">
        <h1>Empire Reimagined</h1>
        <p className="muted">Engine v{ENGINE_VERSION}</p>
      </aside>
    </div>
  );
}
