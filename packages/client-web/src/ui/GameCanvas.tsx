import { useEffect, useRef } from "react";
import type { GameRules, GameState, Hex } from "@empire/engine";
import { MapRenderer, type MapRendererDisplay } from "../render/MapRenderer";

type Props = {
  state: GameState;
  rules: GameRules;
  display: MapRendererDisplay;
  onHoverHex: (hex: Hex | null) => void;
};

export function GameCanvas({ state, rules, display, onHoverHex }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  // Keep the latest callback without recreating the renderer.
  const onHoverRef = useRef(onHoverHex);
  onHoverRef.current = onHoverHex;

  useEffect(() => {
    const renderer = new MapRenderer(state, rules, display, { onHoverHex: (h) => onHoverRef.current(h) });
    void renderer.mount(hostRef.current!);
    return () => renderer.destroy();
  }, [state, rules, display]);

  return <div ref={hostRef} className="game-canvas" />;
}
