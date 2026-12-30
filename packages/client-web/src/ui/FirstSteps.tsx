import { useEffect, useState } from "react";
import type { GameRules, GameState } from "@empire/engine";
import { firstStepsDone, type FirstStep } from "../game/turnHelp";

const STEPS: readonly { readonly id: FirstStep; readonly title: string; readonly text: string }[] = [
  { id: "found", title: "Found your capital", text: "Your people start with one group of settlers (covered wagon). Select it and press B to found a city where it stands. Forest and plains around it let a city grow." },
  { id: "research", title: "Choose research", text: "Press T for the technology tree and pick one. You begin in the Stone Age; research leads your people through the ages up to space travel." },
  { id: "production", title: "Give every city something to build", text: "Right-click a city and choose. At first only warriors and settlers are available; research unlocks the rest." },

  { id: "move", title: "Move your units", text: "Press N for the next unit, then right-click a blue hex. A red hex is an enemy you can attack." },
  { id: "endTurn", title: "End the turn", text: "Press Enter. Cities produce and units heal at the start of your next turn." },
];

type Props = {
  /** Something is selected: show only the current step, so its details stay in view. */
  compact: boolean;
  state: GameState;
  rules: GameRules;
  playerId: string;
  onClose: () => void;
  onHelp: () => void;
};

/** Introduction for the first game: a checklist that ticks itself off. */
export function FirstSteps({ compact, state, rules, playerId, onClose, onHelp }: Props) {
  /** Steps stay done, e.g. "move" after the units are refreshed in the next turn. */
  const [done, setDone] = useState<ReadonlySet<FirstStep>>(new Set());
  useEffect(() => {
    const now = firstStepsDone(state, rules, playerId);
    setDone((before) => (now.every((s) => before.has(s)) ? before : new Set([...before, ...now])));
  }, [state, rules, playerId]);
  const current = STEPS.find((s) => !done.has(s.id));

  if (compact && current) {
    return (
      <section className="panel first-steps">
        <p>
          <strong>
            Step {STEPS.indexOf(current) + 1} of {STEPS.length}: {current.title}
          </strong>
          <span className="muted"> {current.text}</span>
        </p>
      </section>
    );
  }
  return (
    <section className="panel first-steps">
      <h2>First steps</h2>
      <ol>
        {STEPS.map((s) => (
          <li key={s.id} className={done.has(s.id) ? "step-done" : undefined}>
            <strong>{s.title}</strong>
            {s === current && <div className="muted">{s.text}</div>}
          </li>
        ))}
      </ol>
      {!current && <p className="move-ok">That is all you need. Take all enemy cities to win, or be the first to reach space.</p>}
      <div className="new-game-row">
        <button type="button" className="secondary-button" onClick={onClose}>
          {current ? "Skip introduction" : "Close"}
        </button>
        <button type="button" className="secondary-button" onClick={onHelp}>
          All controls
        </button>
      </div>
    </section>
  );
}
