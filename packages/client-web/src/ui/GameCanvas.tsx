import { useEffect, useRef } from "react";
import { MapRenderer } from "../render/MapRenderer";

export function GameCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const renderer = new MapRenderer();
    void renderer.mount(hostRef.current!);
    return () => renderer.destroy();
  }, []);

  return <div ref={hostRef} className="game-canvas" />;
}
