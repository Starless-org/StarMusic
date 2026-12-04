/**
 * Accounts, requests, friendships and blocks, and the rules between them.
 *
 * Everything here is synchronous on purpose: the Durable Object runs one piece
 * of synchronous code at a time, so a check and the write that depends on it
 * cannot be separated by another request. The signature is verified before any
 * of this is called.
 *
 * **A request is addressed to a username, not to an account.** Whoever sends it
 * is told nothing — not whether that name has an account, not whether they are
 * blocked — and it is shown to every account that claims the name. A fake claim
 * therefore cannot swallow a request meant for the real one.
 *
 * **A friendship is not settled until both sides have checked.** The one who
 * accepts has verified the requester's proof before accepting; the requester
 * verifies the accepter's and then confirms. Until that confirmation the request
 * stays alive, so refusing an impostor leaves it waiting for the real person.
 *
 * **A block is on the username.** A block on an account would be undone by
 * making a new key.
 */

export type Row = Record<string, unknown>;

/** The part of a Durable Object's SQLite the store uses. */
export type Sql = {
  exec(query: string, ...bindings: (string | number | null)[]): { toArray(): Row[] };
};

export const LIMITS = {
  /** How long a request waits for an answer, in seconds. */
  requestLife: 30 * 24 * 60 * 60,
  /** Friend requests an account may send per day, repeats included. */
  requestsPerDay: 20,
  pendingRequests: 100,
  friends: 500,
  blocks: 1000,
  /** Calls per address per minute, signed or not. */
  callsPerMinute: 120,
  /** New accounts per address per hour. */
  registrationsPerHour: 5,
  /** One-time keys kept per account. */
  oneTimeKeys: 20,
  /** Keys one friend may take from another per hour. */
  claimsPerHour: 5,
  /** Live messages an account may send per minute. */
  messagesPerMinute: 600,
} as const;

const DAY = 24 * 60 * 60;
const HOUR = 60 * 60;

export type Account = { id: string; username: string; publicKey: string; proofId: string };

/** A public key and the account key's signature over it. Opaque to the service. */
export type Signed = { key: string; signature: string };
export type OneTimeKey = Signed & { id: string };

export type Result<T = unknown> = { status: number; body: T };

const ok = (body: unknown = { ok: true }, status = 200): Result => ({ status, body });
const refuse = (status: number, error: string): Result => ({ status, body: { error } });

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS accounts (
     id TEXT PRIMARY KEY, username TEXT NOT NULL, public_key TEXT NOT NULL,
     proof_id TEXT NOT NULL, created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS accounts_username ON accounts (username)`,
  `CREATE TABLE IF NOT EXISTS requests (
     id TEXT PRIMARY KEY, sender TEXT NOT NULL, username TEXT NOT NULL,
     created_at INTEGER NOT NULL, UNIQUE (sender, username))`,
  `CREATE INDEX IF NOT EXISTS requests_username ON requests (username)`,
  `CREATE TABLE IF NOT EXISTS rejections (
     request_id TEXT NOT NULL, account TEXT NOT NULL, PRIMARY KEY (request_id, account))`,
  `CREATE TABLE IF NOT EXISTS friendships (
     requester TEXT NOT NULL, accepter TEXT NOT NULL, request_id TEXT NOT NULL,
     confirmed INTEGER NOT NULL, since INTEGER NOT NULL, PRIMARY KEY (requester, accepter))`,
  `CREATE INDEX IF NOT EXISTS friendships_accepter ON friendships (accepter)`,
  `CREATE TABLE IF NOT EXISTS blocks (
     owner TEXT NOT NULL, username TEXT NOT NULL, PRIMARY KEY (owner, username))`,
  `CREATE TABLE IF NOT EXISTS nonces (
     account TEXT NOT NULL, nonce TEXT NOT NULL, expires INTEGER NOT NULL,
     PRIMARY KEY (account, nonce))`,
  `CREATE TABLE IF NOT EXISTS counters (
     bucket TEXT PRIMARY KEY, used INTEGER NOT NULL, expires INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS identity_keys (
     account TEXT PRIMARY KEY, key TEXT NOT NULL, signature TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS one_time_keys (
     account TEXT NOT NULL, id TEXT NOT NULL, key TEXT NOT NULL, signature TEXT NOT NULL,
     PRIMARY KEY (account, id))`,
  `CREATE TABLE IF NOT EXISTS salts (
     hour INTEGER PRIMARY KEY, value TEXT NOT NULL)`,
];

/**
 * A request `me` is allowed to see: addressed to my name, from somebody else,
 * still alive, not turned down, not already a friendship, and with no block in
 * either direction. Accepting asks this same question, so what cannot be seen
 * cannot be accepted. Binds: my id, my name, the oldest age that counts, and my
 * id four more times, then my name.
 */
const VISIBLE_REQUEST = `
  r.sender != ?
  AND r.username = ?
  AND r.created_at > ?
  AND NOT EXISTS (SELECT 1 FROM rejections j WHERE j.request_id = r.id AND j.account = ?)
  AND NOT EXISTS (SELECT 1 FROM friendships f
    WHERE (f.requester = r.sender AND f.accepter = ?) OR (f.requester = ? AND f.accepter = r.sender))
  AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.owner = ? AND b.username = a.username)
  AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.owner = r.sender AND b.username = ?)`;

export class Store {
  constructor(private readonly sql: Sql) {
    for (const statement of SCHEMA) this.sql.exec(statement);
  }

  private rows(query: string, ...bindings: (string | number | null)[]): Row[] {
    return this.sql.exec(query, ...bindings).toArray();
  }

  private count(query: string, ...bindings: (string | number | null)[]): number {
    return Number(this.rows(query, ...bindings)[0]?.n ?? 0);
  }

  /** Drop what has run out. Cheap, and also run by the alarm when nobody calls. */
  sweep(now: number): void {
    const oldest = now - LIMITS.requestLife;
    this.rows(
      `DELETE FROM friendships WHERE confirmed = 0
         AND request_id IN (SELECT id FROM requests WHERE created_at <= ?)`,
      oldest,
    );
    this.rows(
      `DELETE FROM rejections WHERE request_id IN (SELECT id FROM requests WHERE created_at <= ?)`,
      oldest,
    );
    this.rows(`DELETE FROM requests WHERE created_at <= ?`, oldest);
    this.rows(`DELETE FROM nonces WHERE expires <= ?`, now);
    this.rows(`DELETE FROM counters WHERE expires <= ?`, now);
    this.rows(`DELETE FROM salts WHERE hour < ?`, Math.floor(now / HOUR));
  }

  /** Whether anything is left that will need sweeping. */
  hasExpiring(): boolean {
    return (
      this.count(
        `SELECT (SELECT COUNT(*) FROM requests) + (SELECT COUNT(*) FROM nonces)
              + (SELECT COUNT(*) FROM counters) + (SELECT COUNT(*) FROM salts) AS n`,
      ) > 0
    );
  }

  /**
   * The salt addresses are hashed with this hour. It is thrown away with the
   * hour, after which no stored hash can be matched to an address again.
   */
  salt(now: number): string {
    const hour = Math.floor(now / HOUR);
    this.rows(`INSERT OR IGNORE INTO salts (hour, value) VALUES (?, ?)`, hour, crypto.randomUUID());
    return String(this.rows(`SELECT value FROM salts WHERE hour = ?`, hour)[0]?.value);
  }

  /** Count one use against a window, and say whether it fits. */
  allow(name: string, limit: number, window: number, now: number): boolean {
    const slot = Math.floor(now / window);
    const bucket = `${name}:${slot}`;
    const used = Number(
      this.rows(`SELECT used FROM counters WHERE bucket = ?`, bucket)[0]?.used ?? 0,
    );
    if (used >= limit) return false;
    this.rows(
      `INSERT INTO counters (bucket, used, expires) VALUES (?, 1, ?)
         ON CONFLICT (bucket) DO UPDATE SET used = used + 1`,
      bucket,
      (slot + 1) * window,
    );
    return true;
  }

  /** Remember a nonce for as long as its request could still be replayed. */
  freshNonce(account: string, nonce: string, expires: number): boolean {
    const seen = this.count(
      `SELECT COUNT(*) AS n FROM nonces WHERE account = ? AND nonce = ?`,
      account,
      nonce,
    );
    if (seen > 0) return false;
    this.rows(
      `INSERT INTO nonces (account, nonce, expires) VALUES (?, ?, ?)`,
      account,
      nonce,
      expires,
    );
    return true;
  }

  account(id: string): Account | null {
    const row = this.rows(`SELECT * FROM accounts WHERE id = ?`, id)[0];
    if (!row) return null;
    return {
      id: String(row.id),
      username: String(row.username),
      publicKey: String(row.public_key),
      proofId: String(row.proof_id),
    };
  }

  register(account: Account, address: string, now: number): Result {
    const known = this.account(account.id);
    if (known) {
      // The proof binds the key to one name; a key that changes names would
      // carry its friends over to somebody they never accepted.
      if (known.username !== account.username) return refuse(409, "key_in_use");
      this.rows(`UPDATE accounts SET proof_id = ? WHERE id = ?`, account.proofId, account.id);
      return ok({ account: account.id });
    }
    if (!this.allow(`register:${address}`, LIMITS.registrationsPerHour, HOUR, now)) {
      return refuse(429, "rate_limited");
    }
    this.rows(
      `INSERT INTO accounts (id, username, public_key, proof_id, created_at) VALUES (?, ?, ?, ?, ?)`,
      account.id,
      account.username,
      account.publicKey,
      account.proofId,
      now,
    );
    return ok({ account: account.id }, 201);
  }

  private blocked(owner: string, username: string): boolean {
    return (
      this.count(
        `SELECT COUNT(*) AS n FROM blocks WHERE owner = ? AND username = ?`,
        owner,
        username,
      ) > 0
    );
  }

  private friendCount(account: string): number {
    return this.count(
      `SELECT COUNT(*) AS n FROM friendships WHERE requester = ? OR accepter = ?`,
      account,
      account,
    );
  }

  /**
   * Ask a username to be friends. The answer is the same whether that name has
   * an account, has blocked the sender, has already said no, or never existed.
   * Only what the sender already knows about themself can change it.
   */
  request(me: Account, username: string, now: number): Result {
    if (username === me.username) return refuse(400, "self");
    if (this.blocked(me.id, username)) return refuse(409, "blocked_by_you");
    if (!this.allow(`request:${me.id}`, LIMITS.requestsPerDay, DAY, now)) {
      return refuse(429, "rate_limited");
    }
    const pending = this.count(`SELECT COUNT(*) AS n FROM requests WHERE sender = ?`, me.id);
    if (pending >= LIMITS.pendingRequests) return refuse(409, "request_limit");
    // A repeat keeps the first one, and with it whoever already turned it down.
    this.rows(
      `INSERT OR IGNORE INTO requests (id, sender, username, created_at) VALUES (?, ?, ?, ?)`,
      crypto.randomUUID(),
      me.id,
      username,
      now,
    );
    return ok({ ok: true }, 202);
  }

  cancel(me: Account, username: string): Result {
    this.dropRequest(me.id, username);
    return ok();
  }

  private incoming(me: Account, now: number, only?: string): Row[] {
    return this.rows(
      `SELECT r.id AS request_id, a.id, a.username, a.public_key, a.proof_id, r.created_at
         FROM requests r JOIN accounts a ON a.id = r.sender
         WHERE ${VISIBLE_REQUEST} ${only ? "AND r.id = ?" : ""}
         ORDER BY r.created_at LIMIT 200`,
      me.id,
      me.username,
      now - LIMITS.requestLife,
      me.id,
      me.id,
      me.id,
      me.id,
      me.username,
      ...(only ? [only] : []),
    );
  }

  accept(me: Account, requestId: string, now: number): Result {
    const found = this.incoming(me, now, requestId)[0];
    if (!found) return refuse(404, "not_found");
    if (this.friendCount(me.id) >= LIMITS.friends) return refuse(409, "friend_limit");
    this.rows(
      `INSERT INTO friendships (requester, accepter, request_id, confirmed, since)
         VALUES (?, ?, ?, 0, ?)`,
      String(found.id),
      me.id,
      requestId,
      now,
    );
    return ok();
  }

  reject(me: Account, requestId: string, now: number): Result {
    if (!this.incoming(me, now, requestId)[0]) return refuse(404, "not_found");
    this.rows(
      `INSERT OR IGNORE INTO rejections (request_id, account) VALUES (?, ?)`,
      requestId,
      me.id,
    );
    return ok();
  }

  /** The requester has verified who accepted. Only they can say so. */
  confirm(me: Account, peer: string): Result {
    const found = this.rows(
      `SELECT request_id FROM friendships WHERE requester = ? AND accepter = ? AND confirmed = 0`,
      me.id,
      peer,
    )[0];
    const other = this.account(peer);
    if (!found || !other) return refuse(404, "not_found");
    this.rows(
      `UPDATE friendships SET confirmed = 1 WHERE requester = ? AND accepter = ?`,
      me.id,
      peer,
    );
    // Anybody else who claimed the name and accepted goes with the request.
    this.dropRequest(me.id, other.username);
    // They may have asked each other.
    this.dropRequest(peer, me.username);
    return ok();
  }

  /**
   * A request and everything hanging from it. An unconfirmed accept left
   * behind would have no request to expire with, and would stay for good.
   */
  private dropRequest(sender: string, username: string): void {
    this.rows(
      `DELETE FROM friendships WHERE confirmed = 0 AND request_id IN
         (SELECT id FROM requests WHERE sender = ? AND username = ?)`,
      sender,
      username,
    );
    this.rows(
      `DELETE FROM rejections WHERE request_id IN
         (SELECT id FROM requests WHERE sender = ? AND username = ?)`,
      sender,
      username,
    );
    this.rows(`DELETE FROM requests WHERE sender = ? AND username = ?`, sender, username);
  }

  /**
   * End a friendship, settled or not. Refusing one that was never confirmed
   * also turns that account away from the request, so it cannot accept again.
   */
  remove(me: Account, peer: string): Result {
    this.rows(
      `INSERT OR IGNORE INTO rejections (request_id, account)
         SELECT request_id, accepter FROM friendships
         WHERE requester = ? AND accepter = ? AND confirmed = 0`,
      me.id,
      peer,
    );
    this.rows(
      `DELETE FROM friendships
         WHERE (requester = ? AND accepter = ?) OR (requester = ? AND accepter = ?)`,
      me.id,
      peer,
      peer,
      me.id,
    );
    return ok();
  }

  block(me: Account, username: string): Result {
    if (username === me.username) return refuse(400, "self");
    const held = this.count(`SELECT COUNT(*) AS n FROM blocks WHERE owner = ?`, me.id);
    if (!this.blocked(me.id, username) && held >= LIMITS.blocks) return refuse(409, "block_limit");
    this.rows(`INSERT OR IGNORE INTO blocks (owner, username) VALUES (?, ?)`, me.id, username);
    this.rows(
      `DELETE FROM friendships
         WHERE (requester = ? AND accepter IN (SELECT id FROM accounts WHERE username = ?))
            OR (accepter = ? AND requester IN (SELECT id FROM accounts WHERE username = ?))`,
      me.id,
      username,
      me.id,
      username,
    );
    // Only my own request goes. Theirs stays in their list, hidden from mine:
    // one that vanished would tell them they had been blocked.
    this.dropRequest(me.id, username);
    return ok();
  }

  unblock(me: Account, username: string): Result {
    this.rows(`DELETE FROM blocks WHERE owner = ? AND username = ?`, me.id, username);
    return ok();
  }

  /** The accounts this one is settled friends with. */
  friendsOf(account: string): string[] {
    return this.rows(
      `SELECT CASE WHEN requester = ? THEN accepter ELSE requester END AS peer
         FROM friendships WHERE confirmed = 1 AND (requester = ? OR accepter = ?)`,
      account,
      account,
      account,
    ).map((row) => String(row.peer));
  }

  /** The question every live message asks again: a block or a removal ends it. */
  areFriends(a: string, b: string): boolean {
    return (
      this.count(
        `SELECT COUNT(*) AS n FROM friendships WHERE confirmed = 1
           AND ((requester = ? AND accepter = ?) OR (requester = ? AND accepter = ?))`,
        a,
        b,
        b,
        a,
      ) > 0
    );
  }

  /**
   * The keys friends open an encrypted session with. A different identity key
   * means the app started over, so its old one-time keys go with it.
   */
  publishKeys(me: Account, identity: Signed, oneTime: OneTimeKey[]): Result {
    const held = this.rows(`SELECT key FROM identity_keys WHERE account = ?`, me.id)[0];
    if (held && held.key !== identity.key) {
      this.rows(`DELETE FROM one_time_keys WHERE account = ?`, me.id);
    }
    this.rows(
      `INSERT INTO identity_keys (account, key, signature) VALUES (?, ?, ?)
         ON CONFLICT (account) DO UPDATE SET key = excluded.key, signature = excluded.signature`,
      me.id,
      identity.key,
      identity.signature,
    );
    for (const one of oneTime) {
      if (this.oneTimeKeyCount(me.id) >= LIMITS.oneTimeKeys) break;
      this.rows(
        `INSERT OR IGNORE INTO one_time_keys (account, id, key, signature) VALUES (?, ?, ?, ?)`,
        me.id,
        one.id,
        one.key,
        one.signature,
      );
    }
    return ok({ oneTimeKeys: this.oneTimeKeyCount(me.id) });
  }

  private oneTimeKeyCount(account: string): number {
    return this.count(`SELECT COUNT(*) AS n FROM one_time_keys WHERE account = ?`, account);
  }

  /** Hand a friend one key, once. Strangers get the same answer as an empty shelf. */
  claimKey(me: Account, peer: string, now: number): Result {
    if (!this.areFriends(me.id, peer)) return refuse(404, "not_found");
    if (!this.allow(`claim:${me.id}:${peer}`, LIMITS.claimsPerHour, HOUR, now)) {
      return refuse(429, "rate_limited");
    }
    const identity = this.rows(`SELECT * FROM identity_keys WHERE account = ?`, peer)[0];
    const one = this.rows(`SELECT * FROM one_time_keys WHERE account = ? LIMIT 1`, peer)[0];
    if (!identity || !one) return refuse(404, "not_found");
    this.rows(`DELETE FROM one_time_keys WHERE account = ? AND id = ?`, peer, String(one.id));
    return ok({
      identity: { key: String(identity.key), signature: String(identity.signature) },
      oneTime: { key: String(one.key), signature: String(one.signature) },
    });
  }

  state(me: Account, now: number) {
    const person = (row: Row) => ({
      account: String(row.id),
      username: String(row.username),
      publicKey: String(row.public_key),
      proofId: String(row.proof_id),
    });
    const friends = this.rows(
      `SELECT a.id, a.username, a.public_key, a.proof_id, f.confirmed, f.since, f.requester
         FROM friendships f
         JOIN accounts a ON a.id = CASE WHEN f.requester = ? THEN f.accepter ELSE f.requester END
         WHERE f.requester = ? OR f.accepter = ?
         ORDER BY f.since, a.id`,
      me.id,
      me.id,
      me.id,
    );
    return {
      account: me.id,
      oneTimeKeys: this.oneTimeKeyCount(me.id),
      incoming: this.incoming(me, now).map((row) => ({
        id: String(row.request_id),
        from: person(row),
        createdAt: Number(row.created_at),
      })),
      outgoing: this.rows(
        `SELECT username, created_at FROM requests
           WHERE sender = ? AND created_at > ? ORDER BY created_at`,
        me.id,
        now - LIMITS.requestLife,
      ).map((row) => ({ username: String(row.username), createdAt: Number(row.created_at) })),
      friends: friends.map((row) => ({
        ...person(row),
        since: Number(row.since),
        // `confirm`: mine to verify. `waiting`: theirs.
        status: row.confirmed ? "friends" : row.requester === me.id ? "confirm" : "waiting",
      })),
      blocked: this.rows(
        `SELECT username FROM blocks WHERE owner = ? ORDER BY username`,
        me.id,
      ).map((row) => String(row.username)),
    };
  }

  /** Everything held about this account. */
  exportData(me: Account, now: number) {
    const created = this.rows(`SELECT created_at FROM accounts WHERE id = ?`, me.id)[0];
    return {
      username: me.username,
      publicKey: me.publicKey,
      proofId: me.proofId,
      createdAt: Number(created?.created_at ?? 0),
      ...this.state(me, now),
    };
  }

  /**
   * Remove the account and everything it made. Requests other people sent to
   * the username are theirs and stay. Nonces stay too, for their few minutes:
   * without them a captured registration could be replayed to bring this back.
   */
  deleteAccount(me: Account): Result {
    this.rows(
      `DELETE FROM rejections WHERE account = ?
         OR request_id IN (SELECT id FROM requests WHERE sender = ?)`,
      me.id,
      me.id,
    );
    this.rows(`DELETE FROM requests WHERE sender = ?`, me.id);
    this.rows(`DELETE FROM friendships WHERE requester = ? OR accepter = ?`, me.id, me.id);
    this.rows(`DELETE FROM blocks WHERE owner = ?`, me.id);
    this.rows(`DELETE FROM identity_keys WHERE account = ?`, me.id);
    this.rows(`DELETE FROM one_time_keys WHERE account = ?`, me.id);
    // A range and not `LIKE`: Cloudflare refuses patterns over 50 bytes, and an
    // account id alone is 64. `;` is the character after `:`.
    this.rows(
      `DELETE FROM counters WHERE bucket >= ? AND bucket < ?`,
      `request:${me.id}:`,
      `request:${me.id};`,
    );
    for (const prefix of ["claim", "live"]) {
      this.rows(
        `DELETE FROM counters WHERE bucket >= ? AND bucket < ?`,
        `${prefix}:${me.id}:`,
        `${prefix}:${me.id};`,
      );
    }
    this.rows(`DELETE FROM accounts WHERE id = ?`, me.id);
    return ok();
  }
}
