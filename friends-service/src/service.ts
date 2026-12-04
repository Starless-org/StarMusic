/**
 * One request, from bytes to answer: limits, shape, signature, then the store.
 *
 * **Nothing here logs.** No bodies, usernames, accounts or addresses
 * (`docs/friends.md`, section 5).
 */

import { cut, type Hub } from "./live";
import {
  accountId,
  CLOCK_SKEW,
  HEADERS,
  isAccount,
  isKeyId,
  isPlaylistId,
  isPublicKey,
  isRequestId,
  isSignature,
  isUsername,
  MAX_BODY,
  readEnvelope,
  sha256Hex,
  verify,
} from "./protocol";
import {
  type Account,
  LIMITS,
  type OneTimeKey,
  type Result,
  type Signed,
  type Store,
} from "./store";

type Fields = Record<string, unknown>;

/** Each action names the one field it takes, so nothing unchecked gets through. */
const ACTIONS: Record<
  string,
  {
    field?: [name: string, check: (value: unknown) => value is string];
    run: (store: Store, me: Account, value: string, now: number) => Result;
  }
> = {
  "GET /v1/state": { run: (s, me, _, now) => ({ status: 200, body: s.state(me, now) }) },
  "GET /v1/export": { run: (s, me, _, now) => ({ status: 200, body: s.exportData(me, now) }) },
  "POST /v1/requests": {
    field: ["username", isUsername],
    run: (s, me, v, now) => s.request(me, v, now),
  },
  "POST /v1/requests/cancel": {
    field: ["username", isUsername],
    run: (s, me, v) => s.cancel(me, v),
  },
  "POST /v1/requests/accept": {
    field: ["id", isRequestId],
    run: (s, me, v, now) => s.accept(me, v, now),
  },
  "POST /v1/requests/reject": {
    field: ["id", isRequestId],
    run: (s, me, v, now) => s.reject(me, v, now),
  },
  "POST /v1/friends/confirm": {
    field: ["account", isAccount],
    run: (s, me, v) => s.confirm(me, v),
  },
  "POST /v1/friends/remove": { field: ["account", isAccount], run: (s, me, v) => s.remove(me, v) },
  "POST /v1/blocks": { field: ["username", isUsername], run: (s, me, v) => s.block(me, v) },
  "POST /v1/blocks/remove": {
    field: ["username", isUsername],
    run: (s, me, v) => s.unblock(me, v),
  },
  "POST /v1/keys/claim": {
    field: ["account", isAccount],
    run: (s, me, v, now) => s.claimKey(me, v, now),
  },
  "POST /v1/account/delete": { run: (s, me) => s.deleteAccount(me) },
};

const REGISTER = "POST /v1/register";
const PUBLISH = "POST /v1/keys";
/** The socket. Its upgrade differs by runtime, so only the check is shared. */
export const LIVE = "GET /v1/live";

const isRecord = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const signed = (value: unknown): Signed | null =>
  isRecord(value) && isPublicKey(value.key) && isSignature(value.signature)
    ? { key: value.key, signature: value.signature }
    : null;

function keyBundle(fields: Fields): { identity: Signed; oneTime: OneTimeKey[] } | null {
  const identity = signed(fields.identity);
  const list = fields.oneTime;
  if (!identity || !Array.isArray(list) || list.length > 10) return null;
  const oneTime: OneTimeKey[] = [];
  for (const item of list) {
    const key = signed(item);
    const id = isRecord(item) ? item.id : null;
    if (!key || !isKeyId(id)) return null;
    oneTime.push({ ...key, id });
  }
  return { identity, oneTime };
}

function answer({ status, body }: Result): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

const refuse = (status: number, error: string) => answer({ status, body: { error } });

/** The body as text, giving up as soon as it is longer than anything we take. */
async function readBody(request: Request): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function parseFields(body: string): Fields | null {
  if (body === "") return {};
  try {
    const value: unknown = JSON.parse(body);
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Fields)
      : null;
  } catch {
    return null;
  }
}

/** Who signed this, once every check has passed; otherwise the refusal. */
async function admit(
  store: Store,
  request: Request,
  now: number,
): Promise<
  { route: string; id: string; fields: Fields; address: string; publicKey: string } | Response
> {
  store.sweep(now);

  const url = new URL(request.url);
  const route = `${request.method} ${url.pathname}`;
  const action = ACTIONS[route];
  // The query is not signed, so a request that has one is not taken.
  const known = action || route === REGISTER || route === PUBLISH || route === LIVE;
  if (!known || url.search !== "") return refuse(404, "not_found");

  const from = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const address = await sha256Hex(`${store.salt(now)}\n${from}`);
  if (!store.allow(`call:${address}`, LIMITS.callsPerMinute, 60, now)) {
    return refuse(429, "rate_limited");
  }

  const body = await readBody(request);
  if (body === null) return refuse(413, "too_large");
  const fields = parseFields(body);
  if (!fields) return refuse(400, "bad_request");

  const envelope = readEnvelope(request.headers);
  if (!envelope) return refuse(401, "unauthorized");
  if (Math.abs(now - envelope.time) > CLOCK_SKEW) return refuse(401, "clock_skew");

  // Registering is the one call signed by a key the service does not know yet.
  let publicKey: string;
  let id: string;
  if (route === REGISTER) {
    const key = request.headers.get(HEADERS.key);
    if (!isPublicKey(key)) return refuse(401, "unauthorized");
    publicKey = key;
    id = await accountId(key);
  } else {
    const claimed = request.headers.get(HEADERS.account);
    const held = isAccount(claimed) ? store.account(claimed) : null;
    if (!held) return refuse(401, "unauthorized");
    publicKey = held.publicKey;
    id = held.id;
  }

  if (!(await verify(publicKey, envelope, request.method, url.pathname, body))) {
    return refuse(401, "unauthorized");
  }
  if (!store.freshNonce(id, envelope.nonce, envelope.time + CLOCK_SKEW + 1)) {
    return refuse(409, "replayed");
  }

  return { route, id, fields, address, publicKey };
}

/** The account asking to open the live socket, or the refusal. */
export async function admitLive(
  store: Store,
  request: Request,
  now: number,
): Promise<string | Response> {
  const admitted = await admit(store, request, now);
  if (admitted instanceof Response) return admitted;
  if (admitted.route !== LIVE || !store.account(admitted.id)) return refuse(404, "not_found");
  return admitted.id;
}

export async function handle(
  store: Store,
  request: Request,
  now: number,
  hub?: Hub,
): Promise<Response> {
  const admitted = await admit(store, request, now);
  if (admitted instanceof Response) return admitted;
  const { route, id, fields, address, publicKey } = admitted;
  const action = ACTIONS[route];

  if (route === REGISTER) {
    const { username, proofId } = fields;
    if (!isUsername(username) || !isPlaylistId(proofId)) return refuse(400, "bad_request");
    return answer(store.register({ id, username, publicKey, proofId }, address, now));
  }

  // Read again after the awaits: the account may have been deleted meanwhile.
  const me = store.account(id);
  if (!me) return refuse(401, "unauthorized");
  if (route === PUBLISH) {
    const bundle = keyBundle(fields);
    if (!bundle) return refuse(400, "bad_request");
    return answer(store.publishKeys(me, bundle.identity, bundle.oneTime));
  }
  // The socket is opened by the runtime, never answered as a plain request.
  if (!action) return refuse(404, "not_found");
  let value = "";
  if (action.field) {
    const [name, check] = action.field;
    const given = fields[name];
    if (!check(given)) return refuse(400, "bad_request");
    value = given;
  }
  const before = store.friendsOf(me.id);
  const result = action.run(store, me, value, now);
  if (hub) {
    // Whoever stopped being a friend goes dark on both sides at once.
    const after = new Set(store.friendsOf(me.id));
    for (const peer of before) if (!after.has(peer)) cut(hub, me.id, peer);
    if (!store.account(me.id)) for (const socket of hub.sockets(me.id)) socket.close(1000);
  }
  return answer(result);
}
