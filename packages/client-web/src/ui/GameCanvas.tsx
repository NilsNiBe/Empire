import { useEffect, useRef } from "react";
import type { GameRules, GameState, Hex } from "@empire/engine";
import type { Selection } from "../game/selection";
import { MapRenderer, type MapClick, type MapRendererDisplay, type MoveOverlay } from "../render/MapRenderer";

type Props = {
  state: GameState;
  rules: GameRules;
  display: MapRendererDisplay;
  selection: Selection;
  moveOverlay: MoveOverlay;
  onHoverHex: (hex: Hex | null) => void;
  onClick: (click: MapClick) => void;
  onSecondaryClick: (hex: Hex) => void;
};

export function GameCanvas(props: Props) {
  const { state, rules, display, selection, moveOverlay } = props;
  const hostRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<MapRenderer | null>(null);
  // Latest props for the renderer's callbacks and initial drawing, without recreating it.
  const latest = useRef(props);
  latest.current = props;

  useEffect(() => {
    const renderer = new MapRenderer(latest.current.state, rules, display, {
      onHoverHex: (h) => latest.current.onHoverHex(h),
      onClick: (c) => latest.current.onClick(c),
      onSecondaryClick: (h) => latest.current.onSecondaryClick(h),
    });
    renderer.setSelection(latest.current.selection);
    renderer.setMoveOverlay(latest.current.moveOverlay);
    rendererRef.current = renderer;
    void renderer.mount(hostRef.current!);
    return () => {
      rendererRef.current = null;
      renderer.destroy();
    };
  }, [rules, display]);

  useEffect(() => rendererRef.current?.setState(state), [state]);
  useEffect(() => rendererRef.current?.setSelection(selection), [selection]);
  useEffect(() => rendererRef.current?.setMoveOverlay(moveOverlay), [moveOverlay]);

  return <div ref={hostRef} className="game-canvas" />;
}
