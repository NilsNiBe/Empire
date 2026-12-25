import type { Effect } from "./effects";
import type { GameRules, GameState } from "./state";

/**
 * Diplomacy (design doc 10.6): every pair of players is at war or at peace.
 * Peace forbids attacks and city captures between the two; peace and research
 * partnerships must be proposed by one side and accepted by the other. War can
 * be declared again once a peace has lasted a few turns.
 */

export type Treaty = "peace" | "partnership";

export type Relation = {
  readonly status: "war" | "peace";
  /** Turn the current status began. */
  readonly since: number;
  /** Research partnership (only during peace). */
  readonly partnership: boolean;
};

export type Proposal = { readonly fromPlayerId: string; readonly toPlayerId: string; readonly treaty: Treaty };

export type DiplomacyRules = {
  readonly minPeaceTurnsBeforeWar: number;
  /** Turns to wait before offering the same treaty again after it was declined or ignored. */
  readonly refusalCooldownTurns: number;
  /** Effects every partner gets while a research partnership lasts. */
  readonly partnershipEffects: readonly Effect[];
  /** Culture of all own cities together that wins the game. */
  readonly cultureVictoryPoints: number;
  /** Technology whose discovery wins the game. */
  readonly scienceVictoryTech: string;
};

export type DiplomacyRejection =
  | { readonly ok: false; readonly reason: "unknown-player" | "same-player" | "already-at-peace" | "already-at-war" }
  | { readonly ok: false; readonly reason: "needs-peace" | "already-partners" | "no-proposal" | "proposal-pending" }
  | { readonly ok: false; readonly reason: "peace-too-recent" | "refused-recently"; readonly turnsLeft: number };

export type DiplomacyEvent =
  | { readonly type: "treatyProposed"; readonly fromPlayerId: string; readonly toPlayerId: string; readonly treaty: Treaty }
  | { readonly type: "treatyAnswered"; readonly fromPlayerId: string; readonly toPlayerId: string; readonly treaty: Treaty; readonly accepted: boolean }
  | { readonly type: "warDeclared"; readonly byPlayerId: string; readonly onPlayerId: string };

const AT_WAR: Relation = { status: "war", since: 0, partnership: false };

export function relationKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function relation(state: GameState, a: string, b: string): Relation {
  return state.diplomacy[relationKey(a, b)] ?? AT_WAR;
}

/** Whether units of the two players may fight and take each other's cities. */
export function atWar(state: GameState, a: string, b: string): boolean {
  return a !== b && relation(state, a, b).status === "war";
}

function setRelation(state: GameState, a: string, b: string, value: Relation): GameState {
  return { ...state, diplomacy: { ...state.diplomacy, [relationKey(a, b)]: value } };
}

function checkOther(state: GameState, other: string): DiplomacyRejection | null {
  if (!state.players.some((p) => p.id === other) || state.defeatedPlayerIds.includes(other)) {
    return { ok: false, reason: "unknown-player" };
  }
  if (other === state.currentPlayerId) return { ok: false, reason: "same-player" };
  return null;
}

function refusalKey(p: Proposal): string {
  return `${p.fromPlayerId}|${p.toPlayerId}|${p.treaty}`;
}

/** Remembers that proposals were turned down, so they cannot be repeated every turn. */
function refuse(state: GameState, proposals: readonly Proposal[]): GameState {
  return { ...state, refusals: { ...state.refusals, ...Object.fromEntries(proposals.map((p) => [refusalKey(p), state.turn])) } };
}

/** Proposals expire when their author's turn comes round again unanswered; that counts as a refusal. */
export function expireProposals(state: GameState, authorId: string): GameState {
  const expired = state.proposals.filter((p) => p.fromPlayerId === authorId);
  if (expired.length === 0) return state;
  return { ...refuse(state, expired), proposals: state.proposals.filter((p) => p.fromPlayerId !== authorId) };
}

export function checkPropose(state: GameState, rules: GameRules, toPlayerId: string, treaty: Treaty): DiplomacyRejection | null {
  const problem = checkOther(state, toPlayerId);
  if (problem) return problem;
  const current = relation(state, state.currentPlayerId, toPlayerId);
  if (treaty === "peace" && current.status === "peace") return { ok: false, reason: "already-at-peace" };
  if (treaty === "partnership" && current.status !== "peace") return { ok: false, reason: "needs-peace" };
  if (treaty === "partnership" && current.partnership) return { ok: false, reason: "already-partners" };
  const pending = state.proposals.some(
    (p) => p.treaty === treaty && relationKey(p.fromPlayerId, p.toPlayerId) === relationKey(state.currentPlayerId, toPlayerId),
  );
  if (pending) return { ok: false, reason: "proposal-pending" };
  const refused = state.refusals[refusalKey({ fromPlayerId: state.currentPlayerId, toPlayerId, treaty })];
  const turnsLeft = refused === undefined ? 0 : refused + rules.diplomacy.refusalCooldownTurns - state.turn;
  return turnsLeft > 0 ? { ok: false, reason: "refused-recently", turnsLeft } : null;
}

export function propose(state: GameState, toPlayerId: string, treaty: Treaty): { state: GameState; events: DiplomacyEvent[] } {
  const proposal: Proposal = { fromPlayerId: state.currentPlayerId, toPlayerId, treaty };
  return {
    state: { ...state, proposals: [...state.proposals, proposal] },
    events: [{ type: "treatyProposed", ...proposal }],
  };
}

export function checkAnswer(state: GameState, fromPlayerId: string, treaty: Treaty): DiplomacyRejection | null {
  const found = state.proposals.some(
    (p) => p.fromPlayerId === fromPlayerId && p.toPlayerId === state.currentPlayerId && p.treaty === treaty,
  );
  return found ? null : { ok: false, reason: "no-proposal" };
}

export function answer(
  state: GameState,
  fromPlayerId: string,
  treaty: Treaty,
  accept: boolean,
): { state: GameState; events: DiplomacyEvent[] } {
  const me = state.currentPlayerId;
  const proposals = state.proposals.filter((p) => !(p.fromPlayerId === fromPlayerId && p.toPlayerId === me && p.treaty === treaty));
  let next: GameState = { ...state, proposals };
  if (!accept) next = refuse(next, [{ fromPlayerId, toPlayerId: me, treaty }]);
  else {
    const current = relation(state, me, fromPlayerId);
    next =
      treaty === "peace"
        ? setRelation(next, me, fromPlayerId, { status: "peace", since: state.turn, partnership: false })
        : setRelation(next, me, fromPlayerId, { ...current, partnership: true });
  }
  return { state: next, events: [{ type: "treatyAnswered", fromPlayerId, toPlayerId: me, treaty, accepted: accept }] };
}

export function checkDeclareWar(state: GameState, rules: GameRules, onPlayerId: string): DiplomacyRejection | null {
  const problem = checkOther(state, onPlayerId);
  if (problem) return problem;
  const current = relation(state, state.currentPlayerId, onPlayerId);
  if (current.status === "war") return { ok: false, reason: "already-at-war" };
  const turnsLeft = current.since + rules.diplomacy.minPeaceTurnsBeforeWar - state.turn;
  return turnsLeft > 0 ? { ok: false, reason: "peace-too-recent", turnsLeft } : null;
}

/** War ends peace and partnership and drops all proposals between the two. */
export function declareWar(state: GameState, onPlayerId: string): { state: GameState; events: DiplomacyEvent[] } {
  const me = state.currentPlayerId;
  const key = relationKey(me, onPlayerId);
  const proposals = state.proposals.filter((p) => relationKey(p.fromPlayerId, p.toPlayerId) !== key);
  const next = setRelation({ ...state, proposals }, me, onPlayerId, { status: "war", since: state.turn, partnership: false });
  return { state: next, events: [{ type: "warDeclared", byPlayerId: me, onPlayerId }] };
}

/** Number of research partnerships a player has. */
export function partnershipCount(state: GameState, playerId: string): number {
  return state.players.filter((p) => p.id !== playerId && relation(state, playerId, p.id).partnership).length;
}
