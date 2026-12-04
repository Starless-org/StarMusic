# Friends service

The Worker that introduces two people who accept each other and, while both are
connected, hands one the encrypted notes of the other. Phases 2 and 3 of
[`docs/plans/friends.md`](../docs/plans/friends.md). **Not deployed.** Only development
builds of the app talk to it, at the local one below. Deploying it is a decision
for the owner.

```powershell
bun run friends:test
```

The tests use real signatures and real SQL, with Bun's SQLite in place of the
Durable Object's. They have not run on Cloudflare's runtime.

```powershell
bun run friends:dev
```

The second runs it on `127.0.0.1:8787`, in memory. With it running,
`cargo test --lib friends -- --ignored the_app_and` checks that the app and the
service understand each other.

## Protocol

Version `/v1`. Every call is signed with the account's Ed25519 key; the exact
text is in [`src/protocol.ts`](src/protocol.ts).

| Header | What |
|---|---|
| `x-sm-account` | sha-256 of the raw public key, hex |
| `x-sm-key` | the public key, base64url. Only read by `register` |
| `x-sm-time` | unix seconds, within 5 minutes |
| `x-sm-nonce` | 16 random bytes, base64url, never reused |
| `x-sm-signature` | Ed25519, base64url |

| Call | Body | Does |
|---|---|---|
| `POST /v1/register` | `username`, `proofId` | Creates the account, or moves its proof |
| `GET /v1/state` | | Requests in and out, friends, blocked names |
| `POST /v1/requests` | `username` | Asks. Always `202`, whatever is behind the name |
| `POST /v1/requests/cancel` | `username` | Takes it back |
| `POST /v1/requests/accept` | `id` | After the app verified the sender |
| `POST /v1/requests/reject` | `id` | Turns it down for good |
| `POST /v1/friends/confirm` | `account` | The sender verified who accepted |
| `POST /v1/friends/remove` | `account` | Ends a friendship, or refuses an unverified accept |
| `POST /v1/blocks` | `username` | Blocks the name, so a new key does not escape |
| `POST /v1/blocks/remove` | `username` | Unblocks |
| `GET /v1/export` | | Everything held about the account |
| `POST /v1/account/delete` | | Removes it |
| `POST /v1/keys` | `identity`, `oneTime` (up to 10) | Publishes the signed encryption keys |
| `POST /v1/keys/claim` | `account` | One key of a friend, handed out once |
| `GET /v1/live` | WebSocket | The live connection, signed like any call |

Over the socket the app sends `send` (`to`, `kind`, `data`, and `identity` on the
first messages of a session) and `reset` (`to`). It receives `online`, `offline`,
`message` and `reset`. See [`src/live.ts`](src/live.ts). The friendship is checked
on every message, and a message nobody is there to get is dropped.

## What the app has to do

The service believes no username. Before accepting a request, and before
confirming an accept, the app reads the proof playlist with its own session and
checks that the account owns it and that it carries the fingerprint of the key.
Nothing is sent to a friend whose key has not passed that.

## What it holds, and for how long

| Data | Until |
|---|---|
| Account id, username, public key, proof playlist id | The account is deleted |
| Requests, including to names with no account | Confirmed, cancelled, or 30 days |
| Friendships and blocks | Removed |
| Public encryption keys, signed | Replaced, claimed, or the account is deleted |
| What a friend sends over the socket | Never stored |
| Nonces | A few minutes |
| Address, hashed with an hourly salt, in rate counters | One hour at most |

Nothing is logged. Cloudflare sees the address, and its recovery copies keep
deleted rows for up to 30 more days.

## Limits

In `LIMITS`, [`src/store.ts`](src/store.ts).

## Not handled yet

- **A new key on a new PC** registers as another account. Telling old friends
  about it, and retiring the old key, is not built.
- **Somebody can register other people's usernames.** The app rejects them, but
  each one that accepts costs the requester a read from Spotify. Registrations
  are limited per address, not per username, so the real owner is never shut out.
- **One Durable Object** holds everything, the sockets included. Enough to try it;
  before a beta, activity delivery needs a measurement and maybe its own objects.
