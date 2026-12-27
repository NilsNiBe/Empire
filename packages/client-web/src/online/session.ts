import { createSaveGame, ENGINE_VERSION, parseSaveGame, serializeSaveGame, type Action, type GameState, type Mod } from "@empire/engine";

/**
 * A game shared by several browsers. Every browser holds the whole game and
 * applies the same actions in the same order; the engine is deterministic, so
 * all stay equal. The host is the authority: it plays the computer's sides,
 * passes actions on and sends the whole game again when a copy has drifted.
 * How the browsers are connected (peer.ts) does not matter here.
 */

/** An open connection to one other browser. */
export type Link = {
  readonly send: (text: string) => void;
  readonly close: () => void;
  onText: (text: string) => void;
  onClose: () => void;
};

/** Raised whenever the messages below or the rules of the engine change. */
export const PROTOCOL = `1/${ENGINE_VERSION}`;

type Message =
  | { readonly type: "game"; readonly protocol: string; readonly playerId: string; readonly save: string }
  | { readonly type: "action"; readonly action: Action; readonly check?: string }
  | { readonly type: "resync" };

export type SessionEvents = {
  /** The game as this browser has it. */
  readonly current: () => { readonly state: GameState; readonly mods: readonly Mod[] };
  /** The host sent the whole game; `playerId` is the side played here. */
  readonly onGame: (state: GameState, mods: readonly Mod[], playerId: string) => void;
  /** Applies an action made elsewhere; returns the new game, or null if it is not possible. */
  readonly onAction: (action: Action) => GameState | null;
  /** Somebody joined or left, or a message needs to be shown. */
  readonly onChange: (problem?: string) => void;
};

/** Short fingerprint of a game (FNV-1a over its JSON). */
export function fingerprint(state: GameState): string {
  const text = JSON.stringify(state);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(16);
}

export class OnlineSession {
  /** Connections by the player at the other end; a guest has only the host. */
  private readonly links = new Map<string, Link>();
  private localId: string;

  constructor(
    readonly role: "host" | "guest",
    playerId: string,
    private readonly events: SessionEvents,
  ) {
    this.localId = playerId;
  }

  /** The side played in this browser. */
  get playerId(): string {
    return this.localId;
  }

  isConnected(playerId: string): boolean {
    return this.links.has(playerId);
  }

  get isOpen(): boolean {
    return this.links.size > 0;
  }

  /** Host: `playerId` is played at the other end of the link from now on. Guest: the link to the host. */
  connect(link: Link, playerId = "host"): void {
    this.links.get(playerId)?.close();
    this.links.set(playerId, link);
    link.onText = (text) => this.receive(playerId, link, text);
    link.onClose = () => {
      if (this.links.get(playerId) !== link) return;
      this.links.delete(playerId);
      this.events.onChange("The connection was lost. The host can invite again; the game goes on where it was.");
    };
    if (this.role === "host") this.sendGame(playerId);
    this.events.onChange();
  }

  close(): void {
    const links = [...this.links.values()];
    this.links.clear();
    for (const link of links) link.close();
  }

  /** Tells the others about an action made here; `after` is the game with it. */
  share(action: Action, after: GameState): void {
    this.broadcast(this.actionMessage(action, after));
  }

  /** Host: the game was replaced or changed by other means than an action. */
  sendGameToAll(): void {
    for (const id of this.links.keys()) this.sendGame(id);
  }

  private actionMessage(action: Action, after: GameState): Message {
    // Comparing whole games costs a little, so it happens once per turn.
    return action.type === "endTurn" ? { type: "action", action, check: fingerprint(after) } : { type: "action", action };
  }

  private broadcast(message: Message, except?: string): void {
    for (const [id, link] of this.links) if (id !== except) link.send(JSON.stringify(message));
  }

  private sendGame(playerId: string): void {
    const { state, mods } = this.events.current();
    const save = serializeSaveGame(createSaveGame(state, state.map.id, new Date().toISOString(), mods));
    const message: Message = { type: "game", protocol: PROTOCOL, playerId, save };
    this.links.get(playerId)?.send(JSON.stringify(message));
  }

  private receive(from: string, link: Link, text: string): void {
    let message: Message;
    try {
      message = JSON.parse(text) as Message;
    } catch {
      return;
    }
    if (message.type === "game" && this.role === "guest") this.receiveGame(message, link);
    else if (message.type === "resync" && this.role === "host") this.sendGame(from);
    else if (message.type === "action") this.receiveAction(from, link, message);
  }

  private receiveGame(message: Extract<Message, { type: "game" }>, link: Link): void {
    const loaded = message.protocol === PROTOCOL ? parseSaveGame(message.save) : null;
    if (!loaded?.ok) {
      this.events.onChange("The other player uses a different version of the game. Reload the page on both sides.");
      link.close();
      return;
    }
    this.localId = message.playerId;
    this.events.onGame(loaded.save.state, loaded.save.mods ?? [], message.playerId);
    this.events.onChange();
  }

  private receiveAction(from: string, link: Link, { action, check }: Extract<Message, { type: "action" }>): void {
    // Guests may only act for their own side, and only in their turn.
    const allowed = this.role === "guest" || this.events.current().state.currentPlayerId === from;
    const after = allowed ? this.events.onAction(action) : null;
    const equal = after !== null && (check === undefined || check === fingerprint(after));
    if (this.role === "host") {
      if (after) this.broadcast(this.actionMessage(action, after), from);
      if (!equal) this.sendGame(from);
    } else if (!equal) link.send(JSON.stringify({ type: "resync" } satisfies Message));
  }
}
