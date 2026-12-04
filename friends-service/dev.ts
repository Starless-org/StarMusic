/**
 * The service on this machine, for working on the app: `bun run friends:dev`.
 *
 * The same code the Worker runs, over Bun's SQLite in memory: everything is gone
 * when it stops. It listens on loopback only.
 */

import { Database } from "bun:sqlite";
import { connected, disconnected, type Hub, receive, type Socket } from "./src/live";
import { admitLive, handle } from "./src/service";
import { type Row, Store } from "./src/store";

const db = new Database(":memory:");
const store = new Store({
  exec(query, ...bindings) {
    const rows = db.query(query).all(...bindings) as Row[];
    return { toArray: () => rows };
  },
});

const open = new Map<string, Socket>();
const hub: Hub = {
  sockets(account) {
    const socket = open.get(account);
    return socket ? [socket] : [];
  },
};

const now = () => Math.floor(Date.now() / 1000);

const server = Bun.serve<{ account: string }, never>({
  hostname: "127.0.0.1",
  port: Number(process.env.PORT ?? 8787),
  async fetch(request, server) {
    if (new URL(request.url).pathname !== "/v1/live") return handle(store, request, now(), hub);
    const admitted = await admitLive(store, request, now());
    if (admitted instanceof Response) return admitted;
    return server.upgrade(request, { data: { account: admitted } })
      ? undefined
      : new Response(null, { status: 426 });
  },
  websocket: {
    open(socket) {
      const { account } = socket.data;
      const old = open.get(account);
      open.set(account, socket);
      old?.close(1000);
      connected(store, hub, account);
    },
    message(socket, message) {
      if (typeof message === "string") receive(store, hub, socket.data.account, message, now());
    },
    close(socket) {
      const { account } = socket.data;
      if (open.get(account) !== socket) return;
      open.delete(account);
      disconnected(store, hub, account);
    },
  },
});

console.log(`friends service on http://127.0.0.1:${server.port}`);
