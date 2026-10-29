import { useEffect, useRef } from "react";
import type { GameRules, GameState, Hex } from "@empire/engine";
import type { Selection } from "../game/selection";
import { MapRenderer, type MapClick, type MapRendererDisplay } from "../render/MapRenderer";

type Props = {
  state: GameState;
  rules: GameRules;
  display: MapRendererDisplay;
  selection: Selection;
  onHoverHex: (hex: Hex | null) => void;
  onClick: (click: MapClick) => void;
};

export function GameCanvas({ state, rules, display, selection, onHoverHex, onClick }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<MapRenderer | null>(null);
  // Keep the latest callbacks and selection without recreating the renderer.
  const callbacks = useRef({ onHoverHex, onClick });
  callbacks.current = { onHoverHex, onClick };
  const selectionRef = useRef(selection);
  selectionRef.current = selection;

  useEffect(() => {
    const renderer = new MapRenderer(state, rules, display, {
      onHoverHex: (h) => callbacks.current.onHoverHex(h),
      onClick: (c) => callbacks.current.onClick(c),
    });
    renderer.setSelection(selectionRef.current);
    rendererRef.current = renderer;
    void renderer.mount(hostRef.current!);
    return () => {
      rendererRef.current = null;
      renderer.destroy();
    };
  }, [state, rules, display]);

  useEffect(() => {
    rendererRef.current?.setSelection(selection);
  }, [selection]);

  return <div ref={hostRef} className="game-canvas" />;
}
