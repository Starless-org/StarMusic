import { Database } from "bun:sqlite";
import { beforeEach, describe, expect, test } from "bun:test";
import { accountId, CLOCK_SKEW, HEADERS, signedText, toBase64Url } from "./protocol";
import { handle } from "./service";
import { LIMITS, type Row, type Sql, Store } from "./store";

/**
 * The service end to end, without a Cloudflare account: real signatures, real
 * SQL (Bun's SQLite stands in for the Durable Object's), a clock the test sets.
 */

const PROOF = "1I0vuVi1AbCdEfGhIjKlMn";

let db: Database;
let store: Store;
let now: number;

beforeEach(() => {
  db = new Database(":memory:");
  const sql: Sql = {
    exec(query, ...bindings) {
      const rows = db.query(query).all(...bindings) as Row[];
      return { toArray: () => rows };
    },
  };
  store = new Store(sql);
  now = 1_800_000_000;
});

type Options = {
  address?: string;
  time?: number;
  nonce?: string;
  /** Sign this instead of the body sent. */
  signedBody?: string;
};

async function person(username: string) {
  const pair = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  const publicKey = toBase64Url(
    new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)),
  );
  const account = await accountId(publicKey);

  async function build(method: string, path: string, body: unknown, options: Options = {}) {
    const text = body === undefined ? "" : JSON.stringify(body);
    const time = options.time ?? now;
    const nonce = options.nonce ?? toBase64Url(crypto.getRandomValues(new Uint8Array(16)));
    const message = await signedText(method, path, time, nonce, options.signedBody ?? text);
    const signature = await crypto.subtle.sign(
      { name: "Ed25519" },
      pair.privateKey,
      new TextEncoder().encode(message),
    );
    return new Request(`https://friends.test${path}`, {
      method,
      body: method === "GET" ? undefined : text,
      headers: {
        "CF-Connecting-IP": options.address ?? username,
        [HEADERS.key]: publicKey,
        [HEADERS.account]: account,
        [HEADERS.time]: String(time),
        [HEADERS.nonce]: nonce,
        [HEADERS.signature]: toBase64Url(new Uint8Array(signature)),
      },
    });
  }

  async function send(method: string, path: string, body?: unknown, options?: Options) {
    const response = await handle(store, await build(method, path, body, options), now);
    // biome-ignore lint/suspicious/noExplicitAny: the test reads whatever came back.
    return { status: response.status, body: (await response.json()) as any };
  }

  const post = (path: string, body?: unknown) => send("POST", path, body);
  const state = async () => (await send("GET", "/v1/state")).body;
  const register = () => post("/v1/register", { username, proofId: PROOF });
  return { username, account, build, send, post, state, register };
}

type Person = Awaited<ReturnType<typeof person>>;

async function joined(username: string): Promise<Person> {
  const someone = await person(username);
  expect((await someone.register()).status).toBe(201);
  return someone;
}

async function ask(from: Person, to: Person) {
  return from.post("/v1/requests", { username: to.username });
}

async function befriend(a: Person, b: Person) {
  await ask(a, b);
  const [request] = (await b.state()).incoming;
  expect((await b.post("/v1/requests/accept", { id: request.id })).status).toBe(200);
  expect((await a.post("/v1/friends/confirm", { account: b.account })).status).toBe(200);
}

const dump = () =>
  ["accounts", "requests", "rejections", "friendships", "blocks"].flatMap((table) =>
    db.query(`SELECT * FROM ${table}`).all(),
  );

describe("signatures", () => {
  test("a call without a valid signature does nothing", async () => {
    const ana = await joined("ana");
    const forged = await ana.send(
      "POST",
      "/v1/blocks",
      { username: "leo" },
      { signedBody: JSON.stringify({ username: "eva" }) },
    );
    expect(forged.status).toBe(401);
    expect((await ana.state()).blocked).toEqual([]);
  });

  test("another key cannot act as an account", async () => {
    const ana = await joined("ana");
    const eve = await joined("eve");
    const request = await eve.build("GET", "/v1/export", undefined);
    request.headers.set(HEADERS.account, ana.account);
    expect((await handle(store, request, now)).status).toBe(401);
  });

  test("a captured request cannot be sent twice", async () => {
    const ana = await joined("ana");
    const request = await ana.build("POST", "/v1/blocks", { username: "leo" });
    expect((await handle(store, request.clone(), now)).status).toBe(200);
    expect((await handle(store, request.clone(), now)).status).toBe(409);
  });

  test("a registration cannot be replayed to undo a deletion", async () => {
    const ana = await person("ana");
    const request = await ana.build("POST", "/v1/register", { username: "ana", proofId: PROOF });
    expect((await handle(store, request.clone(), now)).status).toBe(201);
    await ana.post("/v1/account/delete");
    expect((await handle(store, request.clone(), now)).status).toBe(409);
    expect(dump()).toEqual([]);
  });

  test("a clock too far away is refused", async () => {
    const ana = await joined("ana");
    const late = await ana.send("GET", "/v1/state", undefined, { time: now - CLOCK_SKEW - 1 });
    expect(late.body.error).toBe("clock_skew");
  });

  test("a query, an unknown route and an oversized body are refused", async () => {
    const ana = await joined("ana");
    expect((await ana.send("GET", "/v1/state?x=1")).status).toBe(404);
    expect((await ana.send("GET", "/v1/users")).status).toBe(404);
    expect((await ana.post("/v1/requests", { username: "a".repeat(3000) })).status).toBe(413);
    expect((await ana.post("/v1/requests", { username: "../me" })).status).toBe(400);
  });

  test("a key cannot move to another username", async () => {
    const ana = await joined("ana");
    const moved = await ana.post("/v1/register", { username: "leo", proofId: PROOF });
    expect(moved.body.error).toBe("key_in_use");
  });
});

describe("requests and friendship", () => {
  test("asking answers the same whether the name exists, blocked you or neither", async () => {
    const ana = await joined("ana");
    const leo = await joined("leo");
    const eva = await joined("eva");
    await eva.post("/v1/blocks", { username: "ana" });
    const answers = [
      await ask(ana, leo),
      await ask(ana, eva),
      await ana.post("/v1/requests", { username: "nobody" }),
    ];
    for (const answer of answers) expect(answer).toEqual({ status: 202, body: { ok: true } });
    const mine = await ana.state();
    expect(mine.outgoing.map((o: { username: string }) => o.username).sort()).toEqual([
      "eva",
      "leo",
      "nobody",
    ]);
    expect(mine.friends).toEqual([]);
    expect((await eva.state()).incoming).toEqual([]);
  });

  test("a friendship needs the accept and then the requester's confirmation", async () => {
    const ana = await joined("ana");
    const leo = await joined("leo");
    await ask(ana, leo);
    const [request] = (await leo.state()).incoming;
    expect(request.from).toMatchObject({ username: "ana", account: ana.account, proofId: PROOF });
    await leo.post("/v1/requests/accept", { id: request.id });
    expect((await ana.state()).friends[0].status).toBe("confirm");
    expect((await leo.state()).friends[0].status).toBe("waiting");
    // The one who accepted cannot confirm on the other's behalf.
    expect((await leo.post("/v1/friends/confirm", { account: ana.account })).status).toBe(404);
    await ana.post("/v1/friends/confirm", { account: leo.account });
    expect((await ana.state()).friends[0].status).toBe("friends");
    expect((await ana.state()).outgoing).toEqual([]);
  });

  test("somebody else cannot accept a request, even knowing its id", async () => {
    const ana = await joined("ana");
    const leo = await joined("leo");
    const eve = await joined("eve");
    await ask(ana, leo);
    const [request] = (await leo.state()).incoming;
    expect((await eve.post("/v1/requests/accept", { id: request.id })).status).toBe(404);
    expect((await ana.post("/v1/requests/accept", { id: request.id })).status).toBe(404);
  });

  test("an impostor who accepts does not take the request from the real person", async () => {
    const ana = await joined("ana");
    const leo = await joined("leo");
    const fake = await person("leo");
    await fake.register();
    await ask(ana, leo);
    const [seen] = (await fake.state()).incoming;
    await fake.post("/v1/requests/accept", { id: seen.id });
    // Ana's app finds no proof and refuses.
    await ana.post("/v1/friends/remove", { account: fake.account });
    expect((await fake.post("/v1/requests/accept", { id: seen.id })).status).toBe(404);

    const [request] = (await leo.state()).incoming;
    expect((await leo.post("/v1/requests/accept", { id: request.id })).status).toBe(200);
    await ana.post("/v1/friends/confirm", { account: leo.account });
    expect((await ana.state()).friends.map((f: { account: string }) => f.account)).toEqual([
      leo.account,
    ]);
    expect((await fake.state()).incoming).toEqual([]);
  });

  test("no unconfirmed accept outlives the request it came from", async () => {
    const ana = await joined("ana");
    const leo = await joined("leo");
    const fake = await person("ana");
    await fake.register();
    await ask(ana, leo);
    await ask(leo, ana);
    // An impostor accepts leo's request to "ana", then leo and ana settle theirs.
    const toAna = (await fake.state()).incoming[0];
    await fake.post("/v1/requests/accept", { id: toAna.id });
    const fromAna = (await leo.state()).incoming[0];
    await leo.post("/v1/requests/accept", { id: fromAna.id });
    await ana.post("/v1/friends/confirm", { account: leo.account });
    expect((await leo.state()).friends.map((f: { account: string }) => f.account)).toEqual([
      ana.account,
    ]);
    expect(db.query("SELECT * FROM friendships WHERE confirmed = 0").all()).toEqual([]);
  });

  test("turning a request down holds when it is sent again", async () => {
    const ana = await joined("ana");
    const leo = await joined("leo");
    await ask(ana, leo);
    const [request] = (await leo.state()).incoming;
    await leo.post("/v1/requests/reject", { id: request.id });
    await ask(ana, leo);
    expect((await leo.state()).incoming).toEqual([]);
  });

  test("a request expires after 30 days, and so does an unconfirmed accept", async () => {
    const ana = await joined("ana");
    const leo = await joined("leo");
    await ask(ana, leo);
    const [request] = (await leo.state()).incoming;
    await leo.post("/v1/requests/accept", { id: request.id });
    now += LIMITS.requestLife + 1;
    expect((await ana.state()).outgoing).toEqual([]);
    expect((await ana.state()).friends).toEqual([]);
  });

  test("requests are limited per day", async () => {
    const ana = await joined("ana");
    for (let i = 0; i < LIMITS.requestsPerDay; i += 1) {
      expect((await ana.post("/v1/requests", { username: `p${i}` })).status).toBe(202);
    }
    expect((await ana.post("/v1/requests", { username: "one-more" })).status).toBe(429);
  });

  test("registrations and calls are limited per address", async () => {
    for (let i = 0; i < LIMITS.registrationsPerHour; i += 1) {
      const someone = await person(`p${i}`);
      const made = await someone.send(
        "POST",
        "/v1/register",
        { username: someone.username, proofId: PROOF },
        { address: "one" },
      );
      expect(made.status).toBe(201);
    }
    const extra = await person("extra");
    const body = { username: "extra", proofId: PROOF };
    expect((await extra.send("POST", "/v1/register", body, { address: "one" })).status).toBe(429);
    let last = 0;
    for (let i = 0; i <= LIMITS.callsPerMinute; i += 1) {
      last = (await extra.send("GET", "/v1/state", undefined, { address: "two" })).status;
    }
    expect(last).toBe(429);
  });
});

describe("removing, blocking and deleting", () => {
  test("removing a friend ends it for both", async () => {
    const ana = await joined("ana");
    const leo = await joined("leo");
    await befriend(ana, leo);
    await leo.post("/v1/friends/remove", { account: ana.account });
    expect((await ana.state()).friends).toEqual([]);
    expect((await leo.state()).friends).toEqual([]);
  });

  test("a block cuts both directions and survives a new key", async () => {
    const ana = await joined("ana");
    const leo = await joined("leo");
    await befriend(ana, leo);
    await ana.post("/v1/blocks", { username: "leo" });
    expect((await leo.state()).friends).toEqual([]);

    expect((await ask(leo, ana)).status).toBe(202);
    expect((await ana.state()).incoming).toEqual([]);
    const again = await person("leo");
    await again.register();
    await ask(again, ana);
    expect((await ana.state()).incoming).toEqual([]);
    expect((await ask(ana, leo)).body.error).toBe("blocked_by_you");
  });

  test("the blocked person's request stays in their own list", async () => {
    const ana = await joined("ana");
    const leo = await joined("leo");
    await ask(leo, ana);
    await ana.post("/v1/blocks", { username: "leo" });
    expect((await leo.state()).outgoing).toHaveLength(1);
    expect((await ana.state()).incoming).toEqual([]);
    await ana.post("/v1/blocks/remove", { username: "leo" });
    expect((await ana.state()).incoming).toHaveLength(1);
  });

  test("deleting an account leaves nothing of it", async () => {
    const ana = await joined("ana");
    const leo = await joined("leo");
    await befriend(ana, leo);
    await ana.post("/v1/blocks", { username: "eva" });
    await ana.post("/v1/requests", { username: "mia" });
    expect((await ana.post("/v1/account/delete")).status).toBe(200);
    expect((await ana.send("GET", "/v1/state")).status).toBe(401);
    expect(JSON.stringify(dump())).not.toContain(ana.account);
    expect((await leo.state()).friends).toEqual([]);
  });

  test("the export holds what the account made", async () => {
    const ana = await joined("ana");
    await ana.post("/v1/blocks", { username: "eva" });
    await ana.post("/v1/requests", { username: "mia" });
    const { body } = await ana.send("GET", "/v1/export");
    expect(body).toMatchObject({ username: "ana", blocked: ["eva"], createdAt: now });
    expect(body.outgoing[0].username).toBe("mia");
  });
});
