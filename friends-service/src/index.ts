/**
 * The Star Music friends service.
 *
 * **A separate Worker from `relay/`**, on purpose: the relay turns what it
 * receives into public GitHub issues, and nothing from a friendship may ever
 * travel that way.
 *
 * It introduces people who accept each other. It never talks to Spotify, never
 * holds a token and does no analytics. It does see account ids, usernames,
 * public keys, who asked, befriended or blocked whom, addresses, times and
 * sizes (`docs/friends.md`).
 *
 * One Durable Object holds the whole directory and the live sockets, so every
 * permission check reads the same, current data. Splitting delivery off is a
 * question for after the beta has measured it.
 *
 * Sockets hibernate: an idle connection costs nothing and wakes the object only
 * when something arrives.
 */

import { connected, disconnected, type Hub, receive, type Socket } from "./live";
import { admitLive, handle, LIVE } from "./service";
import { type Sql, Store } from "./store";

/** The parts of the Durable Object runtime used here, declared to need no dependency. */
type Storage = {
  sql: Sql;
  getAlarm(): Promise<number | null>;
  setAlarm(time: number): Promise<void>;
};

type ServerSocket = Socket & {
  serializeAttachment(value: string): void;
  deserializeAttachment(): unknown;
};

type Context = {
  storage: Storage;
  acceptWebSocket(socket: ServerSocket, tags: string[]): void;
  getWebSockets(tag: string): ServerSocket[];
};

declare const WebSocketPair: new () => { 0: unknown; 1: ServerSocket };

type Namespace = {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(request: Request): Promise<Response> };
};

export type Env = { DIRECTORY: Namespace };

const SWEEP_EVERY = 60 * 60 * 1000;

const now = () => Math.floor(Date.now() / 1000);

export class Directory {
  private readonly store: Store;

  private readonly hub: Hub;

  constructor(private readonly ctx: Context) {
    this.store = new Store(ctx.storage.sql);
    this.hub = { sockets: (account) => ctx.getWebSockets(account) };
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const response =
      `${request.method} ${url.pathname}` === LIVE
        ? await this.open(request)
        : await handle(this.store, request, now(), this.hub);
    await this.schedule();
    return response;
  }

  private async open(request: Request): Promise<Response> {
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
      return new Response(null, { status: 426 });
    }
    const admitted = await admitLive(this.store, request, now());
    if (admitted instanceof Response) return admitted;
    // One app per account: a new connection replaces the one left behind.
    for (const old of this.ctx.getWebSockets(admitted)) old.close(1000);
    const pair = new WebSocketPair();
    pair[1].serializeAttachment(admitted);
    this.ctx.acceptWebSocket(pair[1], [admitted]);
    connected(this.store, this.hub, admitted);
    return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
  }

  webSocketMessage(socket: ServerSocket, message: unknown): void {
    if (typeof message !== "string") return;
    receive(this.store, this.hub, String(socket.deserializeAttachment()), message, now());
  }

  webSocketClose(socket: ServerSocket): void {
    this.closed(socket);
  }

  webSocketError(socket: ServerSocket): void {
    this.closed(socket);
  }

  private closed(socket: ServerSocket): void {
    const account = String(socket.deserializeAttachment());
    if (this.ctx.getWebSockets(account).some((other) => other !== socket)) return;
    disconnected(this.store, this.hub, account);
  }

  /** Expiry is a promise, so it cannot wait for somebody to call. */
  async alarm(): Promise<void> {
    this.store.sweep(now());
    await this.schedule();
  }

  private async schedule(): Promise<void> {
    if (!this.store.hasExpiring()) return;
    if ((await this.ctx.storage.getAlarm()) === null) {
      await this.ctx.storage.setAlarm(Date.now() + SWEEP_EVERY);
    }
  }
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return env.DIRECTORY.get(env.DIRECTORY.idFromName("directory")).fetch(request);
  },
};
