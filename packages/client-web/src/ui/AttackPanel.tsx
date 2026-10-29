import { getUnitType, type AttackPreview, type CombatValue, type GameRules, type GameState } from "@empire/engine";
import { FACTOR_LABELS, formatMultiplier, formatRange } from "../game/combatText";

type Props = {
  state: GameState;
  rules: GameRules;
  preview: AttackPreview;
};

/** Attack forecast with the full factor breakdown (design doc 11.2). */
export function AttackPanel({ state, rules, preview }: Props) {
  const attacker = state.units[preview.attackerId]!;
  const target = state.units[preview.targetId]!;
  const attackerType = getUnitType(rules.units, attacker.typeId);
  const targetType = getUnitType(rules.units, target.typeId);

  return (
    <section className="panel attack-panel">
      <h2>
        {preview.kind === "ranged" ? "Bombard" : "Attack"} {targetType.name} ({target.currentHp}/{targetType.maxHp} HP)
      </h2>
      <div className="combat-columns">
        <Breakdown
          title={`${attackerType.name} ${preview.kind === "ranged" ? "ranged attack" : "attack"}`}
          value={preview.attack}
        />
        <Breakdown title={`${targetType.name} defense`} value={preview.defense} />
      </div>
      <dl className="stats">
        <dt>Damage dealt</dt>
        <dd>
          {formatRange(preview.damage.min, preview.damage.max)} HP{" "}
          <span className="muted">
            ({preview.damage.outcomes.map((o) => `${o.chancePercent}%: ${o.damage}`).join(", ")})
          </span>
        </dd>
        <dt>Destroy chance</dt>
        <dd>{preview.destroyChancePercent}%</dd>
        <dt>Counterattack</dt>
        <dd>
          {preview.counter
            ? `${formatRange(preview.counter.min, preview.counter.max)} HP to your ${attackerType.name}`
            : preview.destroyChancePercent === 100
              ? "none (target destroyed)"
              : "none (target cannot reach your unit)"}
        </dd>
      </dl>
      <p className="muted">
        Right-click to {preview.kind === "ranged" ? "fire" : "attack"}. The attacking unit's turn ends.
      </p>
    </section>
  );
}

function Breakdown({ title, value }: { title: string; value: CombatValue }) {
  return (
    <div className="breakdown">
      <h3>{title}</h3>
      <dl className="stats">
        <dt>Base</dt>
        <dd>{value.base}</dd>
        {value.factors.map((f) => (
          <div key={f.kind} className={f.multiplier === 1 ? "neutral-factor" : undefined} style={{ display: "contents" }}>
            <dt>{FACTOR_LABELS[f.kind]}</dt>
            <dd>{formatMultiplier(f.multiplier)}</dd>
          </div>
        ))}
        <dt>Effective</dt>
        <dd className="strong">{value.total.toFixed(2)}</dd>
      </dl>
    </div>
  );
}
