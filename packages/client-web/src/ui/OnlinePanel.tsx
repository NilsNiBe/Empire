import { useEffect, useRef, useState } from "react";
import type { GameState } from "@empire/engine";
import { invite, join, type Invitation } from "../online/peer";
import type { Link, OnlineSession } from "../online/session";

type Props = {
  state: GameState;
  /** Side played in this browser. */
  localId: string | null;
  session: OnlineSession | null;
  /** Trouble with a connection, for all to read. */
  problem: string | null;
  /** Invitation from the address the page was opened with. */
  invitation: string | null;
  /** A guest for the side `playerId` is connected. */
  onGuest: (link: Link, playerId: string) => void;
  /** Connected with the host of a game. */
  onHost: (link: Link) => void;
  onLeave: () => void;
};

/** A text to pass on, with a button that copies it. */
function CodeToSend({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // Without permission the player copies the marked text by hand.
      field.current?.select();
    }
  };
  return (
    <div className="online-code">
      <label>
        {label}
        <textarea ref={field} readOnly rows={3} value={text} onFocus={(e) => e.target.select()} />
      </label>
      <button type="button" className="secondary-button" onClick={() => void copy()}>
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

const describe = (error: unknown) =>
  error instanceof Error && error.message.startsWith("No connection") ? error.message : "This code cannot be read. Copy it completely, without anything else.";

/** Invite others into the running game, or join theirs. */
export function OnlinePanel({ state, localId, session, problem, invitation, onGuest, onHost, onLeave }: Props) {
  const [overInternet, setOverInternet] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Host: the open invitation and the side it is for. */
  const [open, setOpen] = useState<{ readonly playerId: string; readonly invitation: Invitation } | null>(null);
  const [answer, setAnswer] = useState("");
  const [code, setCode] = useState(invitation ?? "");
  const [reply, setReply] = useState<string | null>(null);
  useEffect(() => setCode(invitation ?? ""), [invitation]);

  const attempt = async (run: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await run();
    } catch (e) {
      setError(describe(e));
    } finally {
      setBusy(false);
    }
  };
  const startInvitation = (playerId: string) =>
    attempt(async () => {
      open?.invitation.cancel();
      setAnswer("");
      setOpen({ playerId, invitation: await invite(overInternet) });
    });
  const acceptReply = () =>
    attempt(async () => {
      if (!open) return;
      const link = await open.invitation.accept(answer);
      setOpen(null);
      onGuest(link, open.playerId);
    });
  const answerInvitation = () =>
    attempt(async () => {
      const answered = await join(code, overInternet);
      setReply(answered.reply);
      answered.link.then(
        (link) => {
          setReply(null);
          setCode("");
          onHost(link);
        },
        (e: unknown) => {
          setReply(null);
          setError(describe(e));
        },
      );
    });

  const isGuest = session?.role === "guest";
  const others = state.players.filter((p) => p.id !== localId && !state.defeatedPlayerIds.includes(p.id));
  const link = open && `${window.location.href.replace(/#.*$/s, "")}#join=${open.invitation.code}`;

  return (
    <details className="panel online-panel" open={invitation !== null || session !== null || undefined}>
      <summary>Play online</summary>
      {(error ?? problem) && <p className="move-blocked">{error ?? problem}</p>}
      {!session?.isOpen && (
        <>
          <p className="muted">
            The browsers connect directly, without a game server. For that you exchange two texts with your friend, for example in a chat.
          </p>
          <label className="map-option">
            <input type="checkbox" checked={overInternet} onChange={(e) => setOverInternet(e.target.checked)} />
            Over the internet
          </label>
          <p className="muted">
            {overInternet
              ? "A public server of Google (STUN) tells your browser its internet address; your friend learns that address, too."
              : "Works only when both are in the same network."}
          </p>
        </>
      )}
      {isGuest ? (
        <>
          <p className={session.isOpen ? "move-ok" : "move-blocked"}>
            {session.isOpen ? "Connected with the host." : "Not connected. Ask the host for a new invitation."}
          </p>
          <button type="button" className="secondary-button" onClick={onLeave}>
            Leave the online game
          </button>
        </>
      ) : (
        <>
          <h3>Invite into this game</h3>
          <ul className="online-players">
            {others.map((p) => (
              <li key={p.id}>
                <span>{p.name}</span>
                {session?.isConnected(p.id) ? (
                  <span className="move-ok">connected</span>
                ) : (
                  <button type="button" className="secondary-button" disabled={busy} onClick={() => void startInvitation(p.id)}>
                    Invite
                  </button>
                )}
              </li>
            ))}
          </ul>
          {open && link && (
            <>
              <CodeToSend label="1. Send this link to your friend:" text={link} />
              <div className="online-code">
                <label>
                  2. Enter the reply you get back:
                  <textarea rows={3} value={answer} onChange={(e) => setAnswer(e.target.value)} />
                </label>
                <button type="button" className="end-turn" disabled={busy || answer.trim() === ""} onClick={() => void acceptReply()}>
                  Connect
                </button>
              </div>
            </>
          )}
          {session?.isOpen ? (
            <button type="button" className="secondary-button" onClick={onLeave}>
              End the online game
            </button>
          ) : null}
        </>
      )}
      {!session?.isOpen && !open && (
        <>
          <h3>Join a game</h3>
          {reply ? (
            <>
              <CodeToSend label="Send this reply back to the host:" text={reply} />
              <p className="muted">Keep this page open. The game appears as soon as the host has entered your reply.</p>
            </>
          ) : (
            <div className="online-code">
              <label>
                Invitation:
                <textarea rows={3} value={code} onChange={(e) => setCode(e.target.value)} />
              </label>
              <button type="button" className="end-turn" disabled={busy || code.trim() === ""} onClick={() => void answerInvitation()}>
                Answer the invitation
              </button>
              <p className="muted">Joining replaces the game you are playing here; save it first if you need it.</p>
            </div>
          )}
        </>
      )}
    </details>
  );
}
