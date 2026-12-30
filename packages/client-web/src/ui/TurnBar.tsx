import {
  accessibleResources,
  activeEvents,
  citiesLinkedToCapital,
  cityStability,
  civilizationOf,
  currentSeason,
  getResource,
  playerBudget,
  playerEpoch,
  getTechnology,
  researchOf,
  turnsToResearch,
  supplyDemand,
  supplyPool,
  treasury,
  type GameRules,
  type GameState,
} from "@empire/engine";
import { ageName } from "../game/ages";
import { CitySkyline } from "./CitySkyline";
import { readyUnits, type OpenDecision, type SkippedUnits } from "../game/turnHelp";

type Props = {
  state: GameState;
  /** In an online game: somebody at another screen has the turn. */
  friendToMove: boolean;
  rules: GameRules;
  playerColors: Readonly<Record<string, string>>;
  /** What still needs a decision this turn. */
  decisions: readonly OpenDecision[];
  skipped: SkippedUnits;
  /** Units that did nothing this turn; reported when the player ends it. */
  untouched: number;
  /** The player pressed End Turn with something left to do and has to confirm. */
  confirming: boolean;
  onDecide: (decision: OpenDecision) => void;
  onSelectCity: (cityId: string) => void;
  onOpenTree: () => void;
  onNextUnit: () => void;
  onEndTurn: (force: boolean) => void;
};

/** Always visible head of the sidebar: whose turn, the budget at a glance, open decisions, next unit, end turn. */
export function TurnBar(props: Props) {
  const { state, friendToMove, rules, playerColors, decisions, skipped, untouched, confirming, onDecide, onSelectCity, onOpenTree, onNextUnit, onEndTurn } = props;
  const shownId = state.winnerId ?? state.currentPlayerId;
  const player = state.players.find((p) => p.id === shownId);
  const head = (text: string) => (
    <div className="turn-player">
      <span className="swatch" style={{ background: playerColors[shownId] }} />
      {text}
    </div>
  );

  const humans = state.players.filter((p) => p.controller !== "ai");
  if (state.winnerId === null && humans.length > 0 && humans.every((p) => state.defeatedPlayerIds.includes(p.id))) {
    return (
      <section className="turn-bar">
        <div className="turn-label">Game over in turn {state.turn}</div>
        <div className="turn-player">You are defeated</div>
      </section>
    );
  }

  if (state.winnerId !== null || friendToMove || player?.controller === "ai") {
    return (
      <section className="turn-bar" style={{ borderColor: playerColors[shownId] }}>
        <div className="turn-label">{state.winnerId !== null ? `Game over after turn ${state.turn}` : `Turn ${state.turn}`}</div>
        {head(state.winnerId !== null ? `${player?.name} wins` : friendToMove ? `${player?.name} is playing…` : `${player?.name} (AI) is playing…`)}
      </section>
    );
  }

  const me = state.currentPlayerId;
  const ready = readyUnits(state, skipped).length;
  const civilization = civilizationOf(state, rules, me);
  const events = activeEvents(state, rules);
  const gold = treasury(state, me);
  const net = playerBudget(state, rules, me).net;
  const pool = supplyPool(state, rules, me);
  const demand = supplyDemand(state, rules, me);
  const railSupply = citiesLinkedToCapital(state, me).length * rules.supply.railLinkSupply;
  const resources = [...accessibleResources(state, rules, me)].sort().map((id) => getResource(rules, id)?.name ?? id);
  const research = researchOf(state, me);
  const tech = research.current ? getTechnology(rules, research.current) : undefined;
  const techTurns = turnsToResearch(state, rules, me);
  const troubled = Object.values(state.cities).filter((c) => c.ownerId === me && cityStability(state, rules, c).level.id !== "content");

  return (
    <section className="turn-bar" style={{ borderColor: playerColors[me] }}>
      <div className="turn-row">
        {head(player?.name ?? me)}
        <span className="turn-label" title={civilization ? `${civilization.name}, ${civilization.trait}` : undefined}>
          Turn {state.turn} · {currentSeason(state, rules).name}
        </span>
      </div>
      <div className="turn-label turn-age">
        <CitySkyline epoch={playerEpoch(state, rules, me)} population={8} width={36} />
        {ageName(rules, playerEpoch(state, rules, me))}
      </div>
      {events.length > 0 && <div className="turn-label">{events.map((e) => e.name).join(", ")}</div>}
      <div className="turn-stats">
        <span className={gold < 0 ? "turn-warning" : undefined} title="Treasury and income per turn">
          Gold <strong>{gold}</strong> ({net >= 0 ? "+" : ""}
          {net})
        </span>
        <span className={demand > pool ? "turn-warning" : undefined} title={`Supply your units need / your cities provide (${railSupply} of it from cities joined to the capital by rail)`}>
          Supply <strong>{demand}</strong>/{pool}
        </span>
      </div>
      {tech && (
        <button type="button" className="turn-research" onClick={onOpenTree} title="Change the research (T)">
          <span className="build-text">
            <span>
              Research: <strong>{tech.name}</strong>
            </span>
            <span className="progress">
              <span className="progress-fill" style={{ width: `${Math.min(100, (100 * research.progress) / tech.cost)}%` }} />
            </span>
          </span>
          <span className="build-turns">{techTurns === null ? "–" : `${techTurns} ${techTurns === 1 ? "turn" : "turns"}`}</span>
        </button>
      )}
      <div className="turn-label">Resources: {resources.length > 0 ? resources.join(", ") : "none"}</div>
      {(decisions.length > 0 || troubled.length > 0) && (
        <div className="turn-decisions">
          {decisions.map((d) => (
            <button key={d.kind === "city" ? d.city.id : d.kind} type="button" className="decision" onClick={() => onDecide(d)}>
              {d.kind === "city" ? `${d.city.name} builds nothing` : "Choose research"}
            </button>
          ))}
          {troubled.map((c) => (
            <button key={`unstable-${c.id}`} type="button" className="decision" onClick={() => onSelectCity(c.id)}>
              {c.name} is unstable
            </button>
          ))}
        </div>
      )}
      {confirming && (
        <p className="move-blocked" role="alert">
          {untouched > 0 && `${untouched} ${untouched === 1 ? "unit has" : "units have"} not moved yet (marked on the map). `}
          {decisions.length > 0 && "Some decisions are still open. "}
          End the turn anyway?
        </p>
      )}
      <div className="turn-actions">
        <button
          type="button"
          className={confirming && untouched > 0 ? "secondary-button suggested" : "secondary-button"}
          disabled={ready === 0}
          title="Select the next unit waiting for orders (N)"
          onClick={(e) => {
            onNextUnit();
            e.currentTarget.blur();
          }}
        >
          {confirming && untouched > 0 ? "Show unit" : `Next unit (${ready})`}
        </button>
        <button type="button" className="end-turn" onClick={() => onEndTurn(confirming)} title="End turn (Enter)">
          {confirming ? "End anyway" : "End turn"}
        </button>
      </div>
    </section>
  );
}
