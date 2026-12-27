import type { Link } from "./session";

/**
 * Direct connections between two browsers (WebRTC). There is no game server:
 * the host's invitation and the guest's reply are short texts that the players
 * exchange themselves, e.g. in a chat. Everything afterwards goes straight from
 * browser to browser, encrypted.
 */

/** Tells a browser under which address the internet sees it; needed unless both are in the same network. */
const STUN: RTCConfiguration = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };
/** Looking for addresses takes longer than this only when a server does not answer. */
const GATHERING_MS = 4000;
const CONNECT_MS = 25_000;

async function pipe(data: Uint8Array<ArrayBuffer>, through: ReadableWritablePair<Uint8Array, BufferSource>): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(through)).arrayBuffer());
}

/** Connection data as compact text that survives chats and web addresses. */
export async function encodeCode(description: { readonly type: string; readonly sdp?: string }): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify([description.type, description.sdp ?? ""]));
  const packed = await pipe(data, new CompressionStream("deflate-raw"));
  return btoa(String.fromCharCode(...packed)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** Reads a code or an invitation link; throws when it is neither. */
export async function decodeCode(text: string): Promise<RTCSessionDescriptionInit> {
  const code = text.trim().replace(/^.*#join=/s, "").replace(/\s/g, "");
  const packed = Uint8Array.from(atob(code.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
  const [type, sdp] = JSON.parse(new TextDecoder().decode(await pipe(packed, new DecompressionStream("deflate-raw")))) as [RTCSdpType, string];
  return { type, sdp };
}

/** Waits until all addresses are part of the description, so that one text is enough. */
async function complete(connection: RTCPeerConnection): Promise<string> {
  if (connection.iceGatheringState !== "complete") {
    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, GATHERING_MS);
      connection.addEventListener("icegatheringstatechange", () => {
        if (connection.iceGatheringState !== "complete") return;
        window.clearTimeout(timer);
        resolve();
      });
    });
  }
  return encodeCode(connection.localDescription!);
}

function openLink(connection: RTCPeerConnection, channel: RTCDataChannel): Promise<Link> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => fail(), CONNECT_MS);
    const fail = () => {
      window.clearTimeout(timer);
      connection.close();
      reject(new Error("No connection: the networks do not let the two browsers reach each other, or the code is no longer valid."));
    };
    let closed = false;
    const link: Link = {
      send: (text) => channel.readyState === "open" && channel.send(text),
      close: () => connection.close(),
      onText: () => {},
      onClose: () => {},
    };
    const lost = () => {
      if (closed) return;
      closed = true;
      link.onClose();
    };
    channel.addEventListener("message", (e) => link.onText(String(e.data)));
    channel.addEventListener("close", lost);
    connection.addEventListener("connectionstatechange", () => connection.connectionState === "failed" && lost());
    const opened = () => {
      window.clearTimeout(timer);
      resolve(link);
    };
    if (channel.readyState === "open") opened();
    else channel.addEventListener("open", opened);
  });
}

export type Invitation = {
  readonly code: string;
  /** Finishes the connection with the guest's reply. */
  readonly accept: (reply: string) => Promise<Link>;
  readonly cancel: () => void;
};

export async function invite(overInternet: boolean): Promise<Invitation> {
  const connection = new RTCPeerConnection(overInternet ? STUN : {});
  const channel = connection.createDataChannel("game");
  await connection.setLocalDescription(await connection.createOffer());
  return {
    code: await complete(connection),
    accept: async (reply) => {
      await connection.setRemoteDescription(await decodeCode(reply));
      return openLink(connection, channel);
    },
    cancel: () => connection.close(),
  };
}

/** Answers an invitation: the reply goes back to the host, then `link` opens. */
export async function join(invitation: string, overInternet: boolean): Promise<{ readonly reply: string; readonly link: Promise<Link> }> {
  const connection = new RTCPeerConnection(overInternet ? STUN : {});
  const channel = new Promise<RTCDataChannel>((resolve) => connection.addEventListener("datachannel", (e) => resolve(e.channel)));
  await connection.setRemoteDescription(await decodeCode(invitation));
  await connection.setLocalDescription(await connection.createAnswer());
  // The host may take minutes to enter the reply, so there is no time limit until then.
  return { reply: await complete(connection), link: channel.then((c) => openLink(connection, c)) };
}
