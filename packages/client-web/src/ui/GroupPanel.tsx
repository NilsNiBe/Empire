import { getUnitType, hexToOffset, type GameRules, type Unit } from "@empire/engine";

type Props = {
  rules: GameRules;
  units: readonly Unit[];
  focusId: string;
  onFocus: (unitId: string) => void;
  onRemove: (unitId: string) => void;
};

/** Members of a command group (design doc 4.2) with their movement points. */
export function GroupPanel({ rules, units, focusId, onFocus, onRemove }: Props) {
  const slowest = Math.min(...units.map((u) => u.movesLeft));
  return (
    <section className="panel">
      <h2>Command group ({units.length})</h2>
      <p className="muted">Moves together; the slowest unit ({slowest} MP left) limits the range.</p>
      <ul className="unit-list">
        {units.map((u) => {
          const type = getUnitType(rules.units, u.typeId);
          const { col, row } = hexToOffset(u.hex);
          return (
            <li key={u.id} className={u.id === focusId ? "focused" : undefined}>
              <button type="button" className="link-button unit-name" onClick={() => onFocus(u.id)}>
                {type.name}
              </button>
              <span className="muted">
                {col},{row}
              </span>
              <span className="unit-hp">
                {u.movesLeft}/{type.movementPoints} MP
              </span>
              <button type="button" className="icon-button" title="Remove from group" onClick={() => onRemove(u.id)}>
                ×
              </button>
            </li>
          );
        })}
      </ul>
      <p className="muted">Shift-click units to add or remove them, double-click a hex to select all units on it.</p>
    </section>
  );
}
