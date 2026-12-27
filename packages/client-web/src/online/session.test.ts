import { applyAction, nextAiAction, setController, type Action, type GameState } from "@empire/engine";
import { describe, expect, it } from "vitest";
import { newGame, rules } from "../game/content";
import { DUEL } from "../game/testGame";
import { fingerprint, OnlineSession, type Link } from "./session";

/** Two ends of a connection that delivers at once, through text like the real one. */
function wire(): [Link, Link] {
  const end = (): Link & { other?: Link } => ({ send: () => {}, close: () => {}, onText: () => {}, onClose: () => {} });
  const [a, b] = [end(), end()];
  const link = (self: Link, other: Link): Link => Object.assign(self, { send: (t: string) => other.onText(t), close: () => (other.onClose(), self.onClose()) });
  return [link(a, b), link(b, a)];
}

/** One browser: its copy of the game and what it was told. */
function browser(role: "host" | "guest", state: GameState | null, playerId = "") {
  const me = { state, playerId, problems: [] as string[], session: null as unknown as OnlineSession };
  const apply = (action: Action) => {
    const result = applyAction(me.state!, rules, action);
    if (!result.ok) return null;
    return (me.state = result.state);
  };
  me.session = new OnlineSession(role, playerId, {
    current: () => ({ state: me.state!, mods: [] }),
    onGame: (next, _mods, id) => {
      me.state = next;
      me.playerId = id;
    },
    onAction: apply,
    onChange: (problem) => problem && me.problems.push(problem),
  });
  const act = (action: Action) => {
    const after = apply(action);
    if (!after) throw new Error(`rejected ${action.type}`);
    me.session.share(action, after);
  };
  return Object.assign(me, { act });
}

const humans = (count: number) => {
  let state = newGame({ ...DUEL, map: "large", sides: ["Red", "Blue", "Gold"].slice(0, count).map((color) => ({ controller: "human" as const, civilizationId: "random", color })) });
  state = state.players.reduce((s, p) => setController(s, p.id, "human"), state);
  return state;
};

describe("online games", () => {
  it("keep all browsers equal, also with a guest's actions passed on to another guest", () => {
    const host = browser("host", humans(3), "p1");
    const guests = ["p2", "p3"].map((id) => {
      const guest = browser("guest", null);
      const [a, b] = wire();
      guest.session.connect(b);
      host.session.connect(a, id);
      return guest;
    });
    const all = [host, ...guests];
    expect(guests.map((g) => g.playerId)).toEqual(["p2", "p3"]);
    for (let i = 0; i < 120; i++) {
      const mover = all.find((b) => b.playerId === host.state!.currentPlayerId)!;
      mover.act(nextAiAction(mover.state!, rules));
    }
    expect(host.state!.turn).toBeGreaterThan(2);
    expect(new Set(all.map((b) => fingerprint(b.state!))).size).toBe(1);
    expect(all.flatMap((b) => b.problems)).toEqual([]);
  });

  it("repair a copy that has drifted, at the end of the turn", () => {
    const host = browser("host", humans(2), "p1");
    const guest = browser("guest", null);
    const [a, b] = wire();
    guest.session.connect(b);
    host.session.connect(a, "p2");
    guest.state = { ...guest.state!, treasury: { p1: 999, p2: 999 } };
    host.act({ type: "endTurn" });
    expect(guest.state).toEqual(host.state);
  });

  it("do not let a guest act for others", () => {
    const host = browser("host", humans(2), "p1");
    const guest = browser("guest", null);
    const [a, b] = wire();
    guest.session.connect(b);
    host.session.connect(a, "p2");
    const before = host.state!;
    guest.act({ type: "endTurn" });
    expect(host.state).toBe(before);
    expect(guest.state).toEqual(before);
  });

  it("tell about a lost connection and go on after a new one", () => {
    const host = browser("host", humans(2), "p1");
    const guest = browser("guest", null);
    const [a, b] = wire();
    guest.session.connect(b);
    host.session.connect(a, "p2");
    a.close();
    expect([host.problems.length, guest.problems.length]).toEqual([1, 1]);
    host.act({ type: "endTurn" });
    const [c, d] = wire();
    guest.session.connect(d);
    host.session.connect(c, "p2");
    expect(guest.state).toEqual(host.state);
  });

  it("refuse a browser with another version", () => {
    const guest = browser("guest", null);
    const [a, b] = wire();
    guest.session.connect(b);
    a.send(JSON.stringify({ type: "game", protocol: "0/0", playerId: "p2", save: "{}" }));
    expect(guest.state).toBeNull();
    expect(guest.problems[0]).toMatch(/different version/);
  });
});
