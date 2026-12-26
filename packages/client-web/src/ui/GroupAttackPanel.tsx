import { autoTarget, getUnitType, previewAttack, previewBombard, type GameRules, type GameState, type GroupStrike, type Hex } from "@empire/engine";
import { formatRange } from "../game/combatText";
import { UnitIcon } from "./UnitIcon";

type Props = {
  state: GameState;
  rules: GameRules;
  hex: Hex;
  strikes: readonly GroupStrike[];
  colors: Readonly<Record<string, string>>;
};

/** Preview of a joint attack: who strikes in which order, with each unit's damage against the current weakest target. */
export function GroupAttackPanel({ state, rules, hex, strikes, colors }: Props) {
  return (
    <section className="panel attack-panel">
      <h2>Joint attack ({strikes.length} {strikes.length === 1 ? "unit" : "units"})</h2>
      <ol className="strike-list">
        {strikes.map(({ attackerId, kind }) => {
          const attacker = state.units[attackerId]!;
          const target = autoTarget(state, rules, attackerId, hex);
          const preview = target
            ? kind === "ranged"
              ? previewBombard(state, rules, attackerId, target.id)
              : previewAttack(state, rules, attackerId, target.id)
            : null;
          return (
            <li key={attackerId}>
              <UnitIcon typeId={attacker.typeId} color={colors[attacker.ownerId]} width={24} />{" "}
              {getUnitType(rules.units, attacker.typeId).name} {kind === "ranged" ? "fires" : "attacks"}
              {preview && "damage" in preview && (
                <span className="muted"> · {formatRange(preview.damage.min, preview.damage.max)} damage as things stand</span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="muted">
        Artillery fires first. Each unit strikes the weakest remaining enemy; the attack stops when the hex is empty.
        Right-click to attack; afterwards you see how every fight was calculated.
      </p>
    </section>
  );
}
