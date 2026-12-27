import { useState } from "react";
import { getUnitType, type GameRules, type Unit } from "@empire/engine";
import { averageDamage, likeliestDamage, modifiers, outcomes, verdict, type BattleReport, type Blow } from "../game/battleReport";
import { formatRange, unitLabel } from "../game/combatText";
import { UnitIcon } from "./UnitIcon";

type Colors = Readonly<Record<string, string>>;
type Common = { rules: GameRules; report: BattleReport; colors: Colors };

const oneDigit = (n: number) => (Number.isInteger(n) ? `${n}` : n.toFixed(1));

/** HP bar with the part that is lost: solid for the sure loss, striped for what the dice may add. */
function HpBar({ hp, max, least, most }: { hp: number; max: number; least: number; most: number }) {
  const share = (n: number) => `${(100 * Math.max(0, n)) / max}%`;
  return (
    <span className="battle-hp" role="img" aria-label={`${hp} of ${max} HP, loses ${formatRange(least, most)}`}>
      <span className="hp-left" style={{ width: share(hp - most) }} />
      <span className="hp-maybe" style={{ width: share(most - least) }} />
      <span className="hp-lost" style={{ width: share(least) }} />
    </span>
  );
}

/** One side of a blow: base value, every bonus and penalty, result. */
function Side({ name, value, report, rules, unit, opponent }: { name: string; value: Blow["attack"]; report: BattleReport; rules: GameRules; unit: Unit; opponent: Unit }) {
  return (
    <div className="battle-side">
      <span className="battle-label">{name}</span>
      <span className="battle-chips">
        <span className="chip">{value.base} base</span>
        {modifiers(report.state, rules, value, unit, opponent).map((m) => (
          <span key={m.label} className={m.percent > 0 ? "chip plus" : "chip minus"}>
            {m.percent > 0 ? "+" : "−"}
            {Math.abs(m.percent)}% {m.label}
          </span>
        ))}
      </span>
      <strong className="battle-total">{oneDigit(value.total)}</strong>
    </div>
  );
}

/** A blow from values to damage: sides, balance of power, dice. */
function BlowView({ blow, title, report, rules, colors }: Common & { blow: Blow; title: string }) {
  const { striker, target, attack, defense, damage, rolled } = blow;
  const strikerName = unitLabel(report.state, rules, striker);
  const targetName = unitLabel(report.state, rules, target);
  const sum = attack.total + defense.total;
  const share = sum > 0 ? attack.total / sum : 0;
  const expected = likeliestDamage(damage);
  const options = outcomes(damage);
  const luck = rolled === null || rolled === expected ? null : rolled > expected ? "lucky roll" : "unlucky roll";
  return (
    <div className="battle-blow">
      <h3>{title}</h3>
      <Side name="Attack" value={attack} report={report} rules={rules} unit={striker} opponent={target} />
      <Side name="Defense" value={defense} report={report} rules={rules} unit={target} opponent={striker} />
      <div className="battle-balance" title="Share of attack and defense in the sum of both">
        <span style={{ width: `${share * 100}%`, background: colors[striker.ownerId] }}>{share >= 0.18 && `${Math.round(share * 100)}%`}</span>
        <span style={{ width: `${(1 - share) * 100}%`, background: colors[target.ownerId] }}>
          {share <= 0.82 && `${Math.round((1 - share) * 100)}%`}
        </span>
      </div>
      <p className="muted">
        {rules.combat.damageScale} × {Math.round(share * 100)}% attack share = {oneDigit(rules.combat.damageScale * share)}, about {damage.base}{" "}
        damage; the dice change it by up to 1.
        {options.at(-1)!.damage === target.currentHp && ` ${targetName} has only ${target.currentHp} HP left.`}
      </p>
      <div className="battle-dice">
        {options.map((o) => (
          <span key={o.damage} className={rolled === o.damage ? "die rolled" : rolled === null ? "die" : "die missed"}>
            <strong>{o.damage}</strong>
            <span>{o.chancePercent}%</span>
          </span>
        ))}
        <span className="muted">
          {rolled === null ? `damage to ${targetName}` : `${strikerName} rolled ${rolled}${luck ? ` (${luck})` : ""}`}
        </span>
      </div>
    </div>
  );
}

function UnitLine({ name, unit, rules, colors, least, most }: { name: string; unit: Unit; rules: GameRules; colors: Colors; least: number; most: number }) {
  const type = getUnitType(rules.units, unit.typeId);
  const low = Math.max(0, unit.currentHp - most);
  const high = Math.max(0, unit.currentHp - least);
  return (
    <div className="battle-unit">
      <UnitIcon typeId={type.id} color={colors[unit.ownerId]} width={33} />
      <span className="build-text">
        <span>{name}</span>
        <HpBar hp={unit.currentHp} max={type.maxHp} least={least} most={most} />
      </span>
      <span className="battle-result">
        {high === 0 ? "destroyed" : `${unit.currentHp} → ${formatRange(low, high)} HP`}
      </span>
    </div>
  );
}

/** Least and most damage a blow does; the rolled damage once it is known. */
function losses(blow: Blow | null): { least: number; most: number } {
  if (!blow) return { least: 0, most: 0 };
  if (blow.rolled !== null) return { least: blow.rolled, most: blow.rolled };
  return { least: blow.damage.min, most: blow.damage.max };
}

/** Both units with their losses. */
function Outcome({ report, rules, colors }: Common) {
  const dealt = losses(report.strike);
  const taken = report.counterRange ? { least: report.counterRange.min, most: report.counterRange.max } : losses(report.counter);
  const name = (unit: Unit) => unitLabel(report.state, rules, unit);
  return (
    <>
      <UnitLine name={name(report.strike.striker)} unit={report.strike.striker} rules={rules} colors={colors} {...taken} />
      <UnitLine name={name(report.strike.target)} unit={report.strike.target} rules={rules} colors={colors} {...dealt} />
    </>
  );
}

/** The complete calculation of one fight, as a forecast or with the rolled results. */
export function BattleView({ report, rules, colors }: Common) {
  const { strike, counter, noCounter } = report;
  const name = (unit: Unit) => unitLabel(report.state, rules, unit);
  return (
    <div className="battle">
      <Outcome report={report} rules={rules} colors={colors} />
      <BlowView
        blow={strike}
        title={`1. ${name(strike.striker)} ${strike.kind === "ranged" ? "fires at" : "attacks"} ${name(strike.target)}`}
        report={report}
        rules={rules}
        colors={colors}
      />
      {counter ? (
        <BlowView
          blow={counter}
          title={
            counter.striker.id !== strike.target.id
              ? `2. ${name(counter.striker)} intercepts`
              : `2. ${name(counter.striker)} strikes back${strike.rolled === null ? `, with ${counter.striker.currentHp} HP left in the likeliest case` : ` with ${counter.striker.currentHp} HP left`}`
          }
          report={report}
          rules={rules}
          colors={colors}
        />
      ) : (
        <p className="muted">
          2. No counterattack: {noCounter === "destroyed" ? "the target is destroyed" : "the target cannot reach the attacker"}.
        </p>
      )}
    </div>
  );
}

/** Small forecast beside the pointer: both units, their losses and a judgment. */
export function BattleHint({ report, rules, colors, at }: Common & { at: { readonly x: number; readonly y: number } }) {
  const judgment = verdict(report);
  // Keep it inside the window and off the hex under the pointer.
  const left = Math.min(at.x + 24, window.innerWidth - 290);
  const top = at.y > window.innerHeight - 190 ? at.y - 170 : at.y + 20;
  return (
    <div className="battle-hint" style={{ left, top }}>
      <Outcome report={report} rules={rules} colors={colors} />
      <p className={`verdict ${judgment.tone}`}>{judgment.text}</p>
      <p className="muted">
        Deals about {oneDigit(Math.round(averageDamage(report.strike.damage) * 10) / 10)}
        {report.counter && `, takes about ${oneDigit(Math.round(averageDamage(report.counter.damage) * 10) / 10)}`}. Right-click to{" "}
        {report.strike.kind === "ranged" ? "fire" : "attack"}.
      </p>
    </div>
  );
}

/** One or several fights to page through (a joint attack has one per unit). */
export function BattleReports({ reports, rules, colors, title, onClose }: { reports: readonly BattleReport[]; rules: GameRules; colors: Colors; title: string; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const report = reports[Math.min(index, reports.length - 1)]!;
  return (
    <>
      <div className="battle-head">
        <h2>{title}</h2>
        {reports.length > 1 && (
          <span className="battle-pager">
            <button type="button" className="icon-button" aria-label="Previous fight" disabled={index === 0} onClick={() => setIndex(index - 1)}>
              ◀
            </button>
            {index + 1} of {reports.length}
            <button type="button" className="icon-button" aria-label="Next fight" disabled={index >= reports.length - 1} onClick={() => setIndex(index + 1)}>
              ▶
            </button>
          </span>
        )}
        <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </div>
      <BattleView report={report} rules={rules} colors={colors} />
    </>
  );
}
