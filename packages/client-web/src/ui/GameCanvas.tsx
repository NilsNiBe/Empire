import { useEffect, useRef } from "react";
import type { GameRules, GameState, Hex } from "@empire/engine";
import type { Selection } from "../game/selection";
import type { MapEffects } from "../render/animations";
import { MapRenderer, type MapClick, type MapRendererDisplay, type MoveOverlay } from "../render/MapRenderer";

type Props = {
  state: GameState;
  /** Player whose city production is shown; none in the editor. */
  viewerId?: string | null;
  /** Hexes to point out, e.g. with units that have not moved. */
  attention?: readonly Hex[];
  /** Fights to show on the map (animations.ts). */
  effects?: MapEffects | null;
  animate?: boolean;
  /** Hex to bring into view; a new object moves the camera again. */
  focus?: { readonly hex: Hex } | null;
  rules: GameRules;
  display: MapRendererDisplay;
  /** Hexes the viewer sees; everything else is shaded. Null shows the whole map. */
  fog: ReadonlySet<string> | null;
  /** Hexes of the viewer's supply network to mark, or null. */
  supplyOverlay: ReadonlySet<string> | null;
  /** Routes of the viewer's running railway projects. */
  projectRoutes: readonly (readonly Hex[])[];
  selection: Selection;
  moveOverlay: MoveOverlay;
  onHover: (hover: MapClick) => void;
  onClick: (click: MapClick) => void;
  onDoubleClick: (click: MapClick) => void;
  onSecondaryClick: (click: MapClick) => void;
};

const NO_HEXES: readonly Hex[] = [];

export function GameCanvas(props: Props) {
  const { state, rules, display, fog, supplyOverlay, projectRoutes, selection, moveOverlay, effects, animate = true, focus, viewerId = null, attention = NO_HEXES } = props;
  const hostRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<MapRenderer | null>(null);
  // Latest props for the renderer's callbacks and initial drawing, without recreating it.
  const latest = useRef(props);
  latest.current = props;

  useEffect(() => {
    const renderer = new MapRenderer(latest.current.state, rules, display, {
      onHover: (h) => latest.current.onHover(h),
      onClick: (c) => latest.current.onClick(c),
      onDoubleClick: (c) => latest.current.onDoubleClick(c),
      onSecondaryClick: (c) => latest.current.onSecondaryClick(c),
    });
    renderer.setAnimate(latest.current.animate ?? true);
    renderer.setViewer(latest.current.viewerId ?? null);
    renderer.setFog(latest.current.fog);
    renderer.setSupplyOverlay(latest.current.supplyOverlay);
    renderer.setProjectRoutes(latest.current.projectRoutes);
    renderer.setSelection(latest.current.selection);
    renderer.setMoveOverlay(latest.current.moveOverlay);
    rendererRef.current = renderer;
    void renderer.mount(hostRef.current!);
    return () => {
      rendererRef.current = null;
      renderer.destroy();
    };
  }, [rules, display]);

  useEffect(() => rendererRef.current?.setAnimate(animate), [animate]);
  useEffect(() => rendererRef.current?.setViewer(viewerId), [viewerId]);
  useEffect(() => rendererRef.current?.setAttention(attention), [attention]);
  useEffect(() => rendererRef.current?.setState(state), [state]);
  useEffect(() => void (effects && rendererRef.current?.playEffects(effects)), [effects]);
  useEffect(() => void (focus && rendererRef.current?.showHex(focus.hex)), [focus]);
  useEffect(() => rendererRef.current?.setFog(fog), [fog]);
  useEffect(() => rendererRef.current?.setSupplyOverlay(supplyOverlay), [supplyOverlay]);
  useEffect(() => rendererRef.current?.setProjectRoutes(projectRoutes), [projectRoutes]);
  useEffect(() => rendererRef.current?.setSelection(selection), [selection]);
  useEffect(() => rendererRef.current?.setMoveOverlay(moveOverlay), [moveOverlay]);

  return <div ref={hostRef} className="game-canvas" />;
}
