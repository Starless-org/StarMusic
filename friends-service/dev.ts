/**
 * The service on this machine, for working on the app: `bun run friends:dev`.
 *
 * The same code the Worker runs, over Bun's SQLite in memory: everything is gone
 * when it stops. It listens on loopback only.
 */

import { Database } from "bun:sqlite";
import { handle } from "./src/service";
import { type Row, Store } from "./src/store";

const db = new Database(":memory:");
const store = new Store({
  exec(query, ...bindings) {
    const rows = db.query(query).all(...bindings) as Row[];
    return { toArray: () => rows };
  },
});

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 8787,
  fetch: (request) => handle(store, request, Math.floor(Date.now() / 1000)),
});

console.log(`friends service on http://127.0.0.1:${server.port}`);
