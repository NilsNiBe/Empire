import {
  checkDeclareWar,
  checkPropose,
  cultureTotal,
  getTechnology,
  militaryStrength,
  relation,
  researchOf,
  type Action,
  type GameRules,
  type GameState,
  type Treaty,
} from "@empire/engine";
import { describeRejection } from "../game/moveText";

type Props = {
  state: GameState;
  /** The full game, only for the public comparison of army strength. */
  game: GameState;
  rules: GameRules;
  playerColors: Readonly<Record<string, string>>;
  onAction: (action: Action) => void;
};

const TREATY_NAMES: Readonly<Record<Treaty, string>> = { peace: "peace", partnership: "research partnership" };

/** Relations to every other player, open proposals and victory progress (design doc 10.6, 10.8). */
export function DiplomacyPanel({ state, game, rules, playerColors, onAction }: Props) {
  const me = state.currentPlayerId;
  const others = state.players.filter((p) => p.id !== me && !state.defeatedPlayerIds.includes(p.id));
  const incoming = state.proposals.filter((p) => p.toPlayerId === me);
  const name = (id: string) => state.players.find((p) => p.id === id)?.name ?? id;
  const spaceTech = getTechnology(rules, rules.diplomacy.scienceVictoryTech);
  const research = researchOf(state, me);

  const button = (label: string, action: Action, problem: Parameters<typeof describeRejection>[0] | null) => (
    <button
      type="button"
      className="secondary-button"
      disabled={problem !== null}
      title={problem ? describeRejection(problem) : undefined}
      onClick={() => onAction(action)}
    >
      {label}
    </button>
  );

  return (
    <details className="panel" open={incoming.length > 0}>
      <summary>Diplomacy{incoming.length > 0 ? ` (${incoming.length} proposal${incoming.length === 1 ? "" : "s"})` : ""}</summary>
      {incoming.map((p) => (
        <div key={`${p.fromPlayerId}-${p.treaty}`} className="proposal">
          <p>
            {name(p.fromPlayerId)} offers {TREATY_NAMES[p.treaty]}.
          </p>
          <div className="new-game-row">
            {button("Accept", { type: "answerTreaty", fromPlayerId: p.fromPlayerId, treaty: p.treaty, accept: true }, null)}
            {button("Decline", { type: "answerTreaty", fromPlayerId: p.fromPlayerId, treaty: p.treaty, accept: false }, null)}
          </div>
        </div>
      ))}
      {others.map((other) => {
        const rel = relation(state, me, other.id);
        return (
          <div key={other.id} className="relation">
            <div>
              <span className="swatch" style={{ background: playerColors[other.id] }} /> {other.name}:{" "}
              <strong className={rel.status === "war" ? "move-blocked" : "move-ok"}>{rel.status}</strong>
              {rel.partnership && <span className="muted"> · research partners</span>}
            </div>
            <div className="muted">
              Army strength: you {Math.round(militaryStrength(game, rules, me))}, {other.name}{" "}
              {Math.round(militaryStrength(game, rules, other.id))}
            </div>
            <div className="new-game-row">
              {rel.status === "war"
                ? button("Offer peace", { type: "proposeTreaty", toPlayerId: other.id, treaty: "peace" }, checkPropose(state, rules, other.id, "peace"))
                : button("Declare war", { type: "declareWar", onPlayerId: other.id }, checkDeclareWar(state, rules, other.id))}
              {rel.status === "peace" &&
                !rel.partnership &&
                button(
                  "Offer research partnership",
                  { type: "proposeTreaty", toPlayerId: other.id, treaty: "partnership" },
                  checkPropose(state, rules, other.id, "partnership"),
                )}
            </div>
          </div>
        );
      })}
      <h3>Victory</h3>
      <p className="muted">
        Conquest: take every enemy capital. Culture: {cultureTotal(state, me)} / {rules.diplomacy.cultureVictoryPoints}.
        Science: research {spaceTech?.name}
        {research.known.includes(rules.diplomacy.scienceVictoryTech) ? " (done)" : ""}.
      </p>
    </details>
  );
}
