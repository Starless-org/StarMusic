import { Database } from "bun:sqlite";
import { beforeEach, describe, expect, test } from "bun:test";
import { connected, disconnected, type Hub, receive } from "./live";
import { LIMITS, type Row, Store } from "./store";

/** Delivery and keys, over real SQL, with sockets that only remember. */

const NOW = 1_800_000_000;
const KEY = "k".repeat(43);
const SIGNATURE = "s".repeat(86);

let db: Database;
let store: Store;
let inbox: Map<string, Record<string, unknown>[]>;
let online: Set<string>;
let hub: Hub;

const id = (letter: string) => letter.repeat(64);
const [ana, leo, eve] = [id("a"), id("b"), id("e")];
const account = (who: string) => ({
  id: who,
  username: who.slice(0, 3),
  publicKey: KEY,
  proofId: "p",
});

beforeEach(() => {
  db = new Database(":memory:");
  store = new Store({
    exec(query, ...bindings) {
      const rows = db.query(query).all(...bindings) as Row[];
      return { toArray: () => rows };
    },
  });
  for (const who of [ana, leo, eve]) store.register(account(who), who, NOW);
  db.query("INSERT INTO friendships VALUES (?, ?, 'r', 1, ?)").run(ana, leo, NOW);
  inbox = new Map();
  online = new Set([ana, leo, eve]);
  hub = {
    sockets: (who) =>
      online.has(who)
        ? [
            {
              send: (text) => inbox.set(who, [...(inbox.get(who) ?? []), JSON.parse(text)]),
              close: () => online.delete(who),
            },
          ]
        : [],
  };
});

const send = (from: string, to: string, extra: object = {}) =>
  receive(
    store,
    hub,
    from,
    JSON.stringify({ type: "send", to, kind: 1, data: "abc", ...extra }),
    NOW,
  );

describe("delivery", () => {
  test("reaches a friend, saying who it is from", () => {
    send(ana, leo);
    expect(inbox.get(leo)).toEqual([{ type: "message", from: ana, kind: 1, data: "abc" }]);
  });

  test("never reaches somebody who is not a friend, or once the friendship ends", () => {
    send(eve, leo);
    send(ana, eve);
    expect(inbox.size).toBe(0);
    store.block(account(leo), account(ana).username);
    send(ana, leo);
    expect(inbox.size).toBe(0);
  });

  test("stores nothing", () => {
    const rows = () =>
      db.query("SELECT bucket FROM counters").all().length +
      db.query("SELECT * FROM requests").all().length;
    send(ana, leo);
    const after = rows();
    send(ana, leo, { data: "otra" });
    expect(rows()).toBe(after);
    expect(JSON.stringify(db.query("SELECT * FROM counters").all())).not.toContain("abc");
  });

  test("drops what is malformed, oversized or too fast", () => {
    receive(store, hub, ana, "not json", NOW);
    send(ana, leo, { kind: 7 });
    send(ana, leo, { data: "x".repeat(5000) });
    send(ana, leo, { identity: { key: "short", signature: SIGNATURE } });
    expect(inbox.size).toBe(0);
    for (let i = 0; i < LIMITS.messagesPerMinute + 5; i += 1) send(ana, leo);
    expect(inbox.get(leo)?.length).toBeLessThanOrEqual(LIMITS.messagesPerMinute);
  });

  test("presence is told to friends only, both ways", () => {
    connected(store, hub, ana);
    expect(inbox.get(leo)).toEqual([{ type: "online", account: ana }]);
    expect(inbox.get(ana)).toEqual([{ type: "online", account: leo }]);
    expect(inbox.get(eve)).toBeUndefined();
    disconnected(store, hub, ana);
    expect(inbox.get(leo)?.at(-1)).toEqual({ type: "offline", account: ana });
  });
});

describe("keys", () => {
  const publish = (who: string, key = KEY) =>
    store.publishKeys(account(who), { key, signature: SIGNATURE }, [
      { id: "1", key: KEY, signature: SIGNATURE },
    ]);

  test("a friend gets each one-time key once, and a stranger gets none", () => {
    publish(leo);
    expect(store.claimKey(account(eve), leo, NOW).status).toBe(404);
    expect(store.claimKey(account(ana), leo, NOW).status).toBe(200);
    expect(store.claimKey(account(ana), leo, NOW).status).toBe(404);
  });

  test("a new identity key throws the old one-time keys away", () => {
    publish(leo);
    store.publishKeys(account(leo), { key: "n".repeat(43), signature: SIGNATURE }, []);
    expect(store.claimKey(account(ana), leo, NOW).status).toBe(404);
  });

  test("deleting the account takes its keys", () => {
    publish(leo);
    store.deleteAccount(account(leo));
    expect(db.query("SELECT * FROM identity_keys").all()).toEqual([]);
    expect(db.query("SELECT * FROM one_time_keys").all()).toEqual([]);
  });
});
