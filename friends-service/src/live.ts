/**
 * What travels while two friends are connected.
 *
 * **Nothing here is stored.** A message is checked and handed to the friend's
 * open sockets, or dropped. Its content is encrypted between the two apps; the
 * service reads who it is from and for, its size and when.
 */

import { isAccount, MAX_MESSAGE } from "./protocol";
import { LIMITS, type Store } from "./store";

export type Socket = { send(text: string): void; close(code?: number): void };

/** The open sockets of an account, however the runtime keeps them. */
export type Hub = { sockets(account: string): Socket[] };

function tell(hub: Hub, account: string, message: Record<string, unknown>): void {
  const text = JSON.stringify(message);
  for (const socket of hub.sockets(account)) {
    try {
      socket.send(text);
    } catch {
      // A socket on its way out. Its close will say so.
    }
  }
}

/** Introduce a new connection to the friends who are here, and them to it. */
export function connected(store: Store, hub: Hub, account: string): void {
  for (const peer of store.friendsOf(account)) {
    if (hub.sockets(peer).length === 0) continue;
    tell(hub, peer, { type: "online", account });
    tell(hub, account, { type: "online", account: peer });
  }
}

/** The last socket of an account closed: its friends stop seeing it at once. */
export function disconnected(store: Store, hub: Hub, account: string): void {
  for (const peer of store.friendsOf(account)) tell(hub, peer, { type: "offline", account });
}

/** A friendship ended while both may be connected. */
export function cut(hub: Hub, a: string, b: string): void {
  tell(hub, a, { type: "offline", account: b });
  tell(hub, b, { type: "offline", account: a });
}

const DATA = /^[A-Za-z0-9+/_-]{1,3000}$/;
const KEY = /^[A-Za-z0-9_-]{43}$/;
const SIGNATURE = /^[A-Za-z0-9_-]{86}$/;

/**
 * One message from a connected account. Anything wrong, or for somebody who is
 * not a friend right now, is dropped without a word.
 */
export function receive(store: Store, hub: Hub, from: string, raw: string, now: number): void {
  if (raw.length > MAX_MESSAGE) return;
  if (!store.allow(`live:${from}`, LIMITS.messagesPerMinute, 60, now)) return;
  let message: Record<string, unknown>;
  try {
    message = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return;
  }
  const to = message?.to;
  if (!isAccount(to) || !store.areFriends(from, to)) return;
  if (message.type === "reset") {
    tell(hub, to, { type: "reset", from });
    return;
  }
  const { kind, data, identity } = message;
  if (message.type !== "send" || (kind !== 0 && kind !== 1)) return;
  if (typeof data !== "string" || !DATA.test(data)) return;
  // The first messages of a session carry the sender's signed identity key.
  let key: { key: string; signature: string } | undefined;
  if (identity !== undefined) {
    const given = identity as Record<string, unknown> | null;
    if (typeof given?.key !== "string" || !KEY.test(given.key)) return;
    if (typeof given.signature !== "string" || !SIGNATURE.test(given.signature)) return;
    key = { key: given.key, signature: given.signature };
  }
  tell(hub, to, { type: "message", from, kind, data, identity: key });
}
