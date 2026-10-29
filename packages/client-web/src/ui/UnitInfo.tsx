import { getUnitType, type GameRules, type GameState, type Unit } from "@empire/engine";

type Props = {
  state: GameState;
  rules: GameRules;
  unit: Unit;
  playerColor: string | undefined;
};

export function UnitInfo({ state, rules, unit, playerColor }: Props) {
  const type = getUnitType(rules.units, unit.typeId);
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
        {unit.holding && (
          <>
            <dt>Order</dt>
            <dd>Holding position</dd>
          </>
        )}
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
        <dd className="capitalize">{unit.experience}</dd>
        <dt>Space</dt>
        <dd>
          {type.spaceCost} of {rules.units.hexCapacity}
        </dd>
      </dl>
    </section>
  );
}
