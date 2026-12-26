import type { GameRules, UnitType } from "@empire/engine";
import { unitAbilities, unitMatchups } from "../game/unitFacts";
import { UnitIcon } from "./UnitIcon";

type Props = {
  rules: GameRules;
  units: readonly UnitType[];
  /** Well-known unit shown below for comparison. */
  compareWith?: UnitType;
  color: string | undefined;
};

/** Properties of unit types side by side. */
export function UnitTable({ rules, units, compareWith, color }: Props) {
  const rows = compareWith && !units.includes(compareWith) ? [...units, compareWith] : units;
  return (
    <table className="unit-table">
      <thead>
        <tr>
          <th>Unit</th>
          <th>Attack</th>
          <th>Defense</th>
          <th>HP</th>
          <th>Moves</th>
          <th>Sight</th>
          <th>Space</th>
          <th>Supply</th>
          <th>Cost</th>
          <th>Particulars</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((type) => {
          const { strong, weak } = unitMatchups(rules, type);
          const facts = [
            ...unitAbilities(type),
            ...(strong.length > 0 ? [`strong against ${strong.join(", ")}`] : []),
            ...(weak.length > 0 ? [`weak against ${weak.join(", ")}`] : []),
          ];
          return (
            <tr key={type.id} className={type === compareWith ? "comparison" : undefined}>
              <th scope="row">
                <UnitIcon typeId={type.id} color={color} width={24} /> {type.name}
              </th>
              <td>{type.rangedAttack ?? type.attack}</td>
              <td>{type.defense}</td>
              <td>{type.maxHp}</td>
              <td>{type.movementPoints}</td>
              <td>{type.sight}</td>
              <td>{type.spaceCost}</td>
              <td>{type.supplyCost}</td>
              <td>{type.productionCost}</td>
              <td className="particulars">{type === compareWith ? "for comparison" : facts.join("; ") || "–"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
