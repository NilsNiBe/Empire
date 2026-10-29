import { useEffect, useRef } from "react";
import type { GameMap, Hex } from "@empire/engine";
import { MapRenderer } from "../render/MapRenderer";

type Props = {
  map: GameMap;
  terrainColors: Readonly<Record<string, string>>;
  onHoverHex: (hex: Hex | null) => void;
};

export function GameCanvas({ map, terrainColors, onHoverHex }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  // Keep the latest callback without recreating the renderer.
  const onHoverRef = useRef(onHoverHex);
  onHoverRef.current = onHoverHex;

  useEffect(() => {
    const renderer = new MapRenderer(map, terrainColors, { onHoverHex: (h) => onHoverRef.current(h) });
    void renderer.mount(hostRef.current!);
    return () => renderer.destroy();
  }, [map, terrainColors]);

  return <div ref={hostRef} className="game-canvas" />;
}
