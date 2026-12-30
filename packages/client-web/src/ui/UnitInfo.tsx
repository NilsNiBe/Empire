import { cargoOf, freeCargoSpace, getUnitType, pointsToNextLevel, type GameRules, type GameState, type Unit, type UnitSupply } from "@empire/engine";

type Props = {
  state: GameState;
  rules: GameRules;
  unit: Unit;
  playerColor: string | undefined;
  /** Supply forecast for the next round end (own units only). */
  next?: UnitSupply;
};

export function UnitInfo({ state, rules, unit, playerColor, next }: Props) {
  const type = getUnitType(rules.units, unit.typeId);
  const missingXp = pointsToNextLevel(rules, unit);
  const ship = unit.aboard ? state.units[unit.aboard] : undefined;
  const cargo = type.transportCapacity ? cargoOf(state, unit) : [];
  const owner = state.players.find((p) => p.id === unit.ownerId)?.name ?? unit.ownerId;

  return (
    <section className="panel">
      <h2>
        <span className="swatch" style={{ background: playerColor }} /> {type.name}
      </h2>
      <dl className="stats">
        <dt>Owner</dt>
        <dd>{owner}</dd>
        <dt>HP</dt>
        <dd>
          {unit.currentHp} / {type.maxHp}
        </dd>
        {ship && (
          <>
            <dt>Aboard</dt>
            <dd>{getUnitType(rules.units, ship.typeId).name}</dd>
          </>
        )}
        {type.transportCapacity !== undefined && (
          <>
            <dt>Cargo</dt>
            <dd>
              {type.transportCapacity - freeCargoSpace(state, rules, unit)} of {type.transportCapacity} space
              {cargo.length > 0 && <span className="muted"> ({cargo.map((u) => getUnitType(rules.units, u.typeId).name).join(", ")})</span>}
            </dd>
          </>
        )}
        {(unit.holding || unit.guard) && (
          <>
            <dt>Order</dt>
            <dd>
              Holding position until moved or released
              {!unit.holding && <span className="muted"> (bonus from next turn)</span>}
            </dd>
          </>
        )}
        <dt>Supply</dt>
        <dd>
          <span className={`supply-${unit.supply}`}>{unit.supply}</span>
          {next && (
            <span className="muted">
              {" "}
              · next round {next.status} ({next.received}/{next.need}
              {next.distance === null ? ", cut off" : `, ${next.distance} from network`})
            </span>
          )}
        </dd>
        <dt>Class</dt>
        <dd className="capitalize">{type.targetClass}</dd>
        <dt>Attack</dt>
        <dd>{type.attack}</dd>
        <dt>Defense</dt>
        <dd>{type.defense}</dd>
        {type.rangedAttack !== undefined && (
          <>
            <dt>Ranged attack</dt>
            <dd>{type.rangedAttack}</dd>
          </>
        )}
        <dt>Range</dt>
        <dd>
          {type.range} {type.range === 1 ? "hex" : "hexes"}
        </dd>
        <dt>Movement</dt>
        <dd>
          {unit.movesLeft} / {type.movementPoints} MP
        </dd>
        <dt>Supply / turn</dt>
        <dd>{type.supplyCost}</dd>
        <dt>Experience</dt>
        <dd>
          <span className="capitalize">{unit.experience}</span>{" "}
          <span className="muted">
            (+{rules.combat.experienceBonusPercent[unit.experience]}%
            {missingXp !== null && `, ${missingXp} more ${missingXp === 1 ? "point" : "points"} to the next level`})
          </span>
        </dd>
        <dt>Space</dt>
        <dd>
          {type.spaceCost} of {rules.units.hexCapacity}
        </dd>
      </dl>
    </section>
  );
}
