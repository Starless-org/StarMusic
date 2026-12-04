/**
 * Friends, as the webview sees it (`src-tauri/src/friends/`). Phases 2 and 3,
 * in development builds only.
 *
 * **Ready to draw, and nothing secret.** The key, the permission, the network
 * and the check of who somebody is all live in Rust; a name that arrives here
 * has already passed that check.
 */

import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

export type Song = { title: string; artist: string };

/** What is known right now: whether there is a connection, and who plays what. */
export type FriendsLive = { connected: boolean; songs: Record<string, Song> };

export const QUIET: FriendsLive = { connected: false, songs: {} };

export type Friend = {
  account: string;
  username: string;
  /** Still waiting for the other person to confirm. */
  waiting: boolean;
  /** Their place in the sky, given once (`lib/constellation.ts`). */
  seat: number;
  pinned: boolean;
};

export type FriendsView = {
  enabled: boolean;
  setUp: boolean;
  username: string;
  incoming: { id: string; username: string }[];
  /** Requests and friendships whose proof has not passed. No names on purpose. */
  unverified: number;
  outgoing: string[];
  friends: Friend[];
  blocked: string[];
  export: string | null;
  /** You see your friends and they see nothing of yours. */
  hidden: boolean;
  live: FriendsLive;
};

export type FriendsAction =
  | { kind: "overview" | "set_up" | "export" | "delete_account" }
  | { kind: "add"; who: string }
  | { kind: "cancel" | "block" | "unblock"; username: string }
  | { kind: "accept" | "reject"; id: string }
  | { kind: "remove"; account: string }
  | { kind: "pin"; account: string; on: boolean }
  | { kind: "hide"; on: boolean };

export function friends(action: FriendsAction): Promise<FriendsView> {
  return invoke<FriendsView>("friends_action", { action });
}

export function onFriendsLive(handler: (live: FriendsLive) => void): Promise<UnlistenFn> {
  return listen<FriendsLive>("friends://live", (event) => handler(event.payload));
}
