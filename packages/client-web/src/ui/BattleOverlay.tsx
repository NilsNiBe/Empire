import { useEffect } from "react";
import type { GameRules } from "@empire/engine";
import type { BattleReport } from "../game/battleReport";
import { BattleReports } from "./BattleView";

type Props = { report: BattleReport; rules: GameRules; colors: Readonly<Record<string, string>>; onClose: () => void };

/** The calculation of a past fight, opened from a message. */
export function BattleOverlay({ report, rules, colors, onClose }: Props) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="overlay-box battle-box" role="dialog" aria-label="Battle report" onClick={(e) => e.stopPropagation()}>
        <BattleReports reports={[report]} rules={rules} colors={colors} title="Battle report" onClose={onClose} />
      </div>
    </div>
  );
}
