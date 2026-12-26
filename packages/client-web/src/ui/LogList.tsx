import type { BattleReport } from "../game/battleReport";

/** A message of the event log; fights carry their calculation. */
export type LogEntry = { readonly text: string; readonly report?: BattleReport };

type Props = { entries: readonly LogEntry[]; className: string; onOpen: (report: BattleReport) => void };

/** Messages, newest last; fights can be opened to see how they were calculated. */
export function LogList({ entries, className, onOpen }: Props) {
  return (
    <ul className={className} aria-live="polite">
      {entries.map(({ text, report }, i) => (
        <li key={i}>
          {report ? (
            <button type="button" className="log-fight" title="Show how this fight was calculated" onClick={() => onOpen(report)}>
              {text} <span className="log-how">How?</span>
            </button>
          ) : (
            text
          )}
        </li>
      ))}
    </ul>
  );
}
