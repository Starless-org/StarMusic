/**
 * One request, from bytes to answer: limits, shape, signature, then the store.
 *
 * **Nothing here logs.** No bodies, usernames, accounts or addresses
 * (`docs/friends.md`, section 5).
 */

import {
  accountId,
  CLOCK_SKEW,
  HEADERS,
  isAccount,
  isPlaylistId,
  isPublicKey,
  isRequestId,
  isUsername,
  MAX_BODY,
  readEnvelope,
  sha256Hex,
  verify,
} from "./protocol";
import { type Account, LIMITS, type Result, type Store } from "./store";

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
  "POST /v1/account/delete": { run: (s, me) => s.deleteAccount(me) },
};

const REGISTER = "POST /v1/register";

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

export async function handle(store: Store, request: Request, now: number): Promise<Response> {
  store.sweep(now);

  const url = new URL(request.url);
  const route = `${request.method} ${url.pathname}`;
  const action = ACTIONS[route];
  // The query is not signed, so a request that has one is not taken.
  if ((!action && route !== REGISTER) || url.search !== "") return refuse(404, "not_found");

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
    const known = isAccount(claimed) ? store.account(claimed) : null;
    if (!known) return refuse(401, "unauthorized");
    publicKey = known.publicKey;
    id = known.id;
  }

  if (!(await verify(publicKey, envelope, request.method, url.pathname, body))) {
    return refuse(401, "unauthorized");
  }
  if (!store.freshNonce(id, envelope.nonce, envelope.time + CLOCK_SKEW + 1)) {
    return refuse(409, "replayed");
  }

  if (!action) {
    const { username, proofId } = fields;
    if (!isUsername(username) || !isPlaylistId(proofId)) return refuse(400, "bad_request");
    return answer(store.register({ id, username, publicKey, proofId }, address, now));
  }

  // Read again after the awaits: the account may have been deleted meanwhile.
  const me = store.account(id);
  if (!me) return refuse(401, "unauthorized");
  let value = "";
  if (action.field) {
    const [name, check] = action.field;
    const given = fields[name];
    if (!check(given)) return refuse(400, "bad_request");
    value = given;
  }
  return answer(action.run(store, me, value, now));
}
