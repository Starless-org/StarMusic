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
 * One Durable Object holds the whole directory, so every permission check reads
 * the same, current data. Delivering activity (a later phase) goes in objects of
 * their own.
 */

import { handle } from "./service";
import { type Sql, Store } from "./store";

/** The parts of the Durable Object runtime used here, declared to need no dependency. */
type Storage = {
  sql: Sql;
  getAlarm(): Promise<number | null>;
  setAlarm(time: number): Promise<void>;
};

type Namespace = {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(request: Request): Promise<Response> };
};

export type Env = { DIRECTORY: Namespace };

const SWEEP_EVERY = 60 * 60 * 1000;

export class Directory {
  private readonly store: Store;

  constructor(private readonly ctx: { storage: Storage }) {
    this.store = new Store(ctx.storage.sql);
  }

  async fetch(request: Request): Promise<Response> {
    const response = await handle(this.store, request, Math.floor(Date.now() / 1000));
    await this.schedule();
    return response;
  }

  /** Expiry is a promise, so it cannot wait for somebody to call. */
  async alarm(): Promise<void> {
    this.store.sweep(Math.floor(Date.now() / 1000));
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
