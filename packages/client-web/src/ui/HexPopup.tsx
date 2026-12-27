import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { GameRules, GameState, Hex } from "@empire/engine";
import { TileInfo } from "./TileInfo";

type Props = {
  state: GameState;
  rules: GameRules;
  playerColors: Readonly<Record<string, string>>;
  hex: Hex;
  /** Pointer position in the window. */
  at: { readonly x: number; readonly y: number };
  /** Why the selected units did not go there or attack, if that was the order. */
  problem: string | null;
  onClose: () => void;
};

const MARGIN = 8;

/** Properties of a hex at the pointer, opened with a right click. */
export function HexPopup({ state, rules, playerColors, hex, at, problem, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ left: at.x, top: at.y });
  useLayoutEffect(() => {
    const box = ref.current!.getBoundingClientRect();
    setPlace({
      left: Math.max(MARGIN, Math.min(at.x + 12, window.innerWidth - box.width - MARGIN)),
      top: Math.max(MARGIN, Math.min(at.y + 12, window.innerHeight - box.height - MARGIN)),
    });
  }, [at]);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Escape closes the popup first and leaves the selection alone.
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);
  return (
    <div className="menu-backdrop" onPointerDown={onClose} onContextMenu={(e) => e.preventDefault()}>
      <div ref={ref} className="hex-popup" role="dialog" aria-label="Terrain" style={place} onPointerDown={(e) => e.stopPropagation()}>
        {problem && <p className="move-blocked">{problem}</p>}
        <TileInfo state={state} rules={rules} playerColors={playerColors} hex={hex} detailed />
      </div>
    </div>
  );
}
