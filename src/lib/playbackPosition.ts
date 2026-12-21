import { useSyncExternalStore } from "react";
import type { PlaybackStatus } from "./spotify";

/**
 * Where the song is, apart from everything else the player says.
 *
 * **The position arrives twice a second and almost nothing needs it.** Kept in
 * `App`'s state with the rest of the status, every tick rendered the whole app:
 * with the CPU throttled six times that ran at 2 frames a second. Here, only
 * what draws the position renders on a tick.
 */
let position = 0;
const listeners = new Set<() => void>();

export function setPlaybackPosition(ms: number) {
  if (ms === position) return;
  position = ms;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function usePlaybackPosition() {
  return useSyncExternalStore(subscribe, () => position);
}

/** The status without its position: what `App` keeps. */
export type PlaybackState = Omit<PlaybackStatus, "positionMs">;

/** Whether `next` says anything new besides where the song is. */
export function samePlayback(previous: PlaybackState | null, next: PlaybackStatus): boolean {
  if (!previous) return false;
  return (Object.keys(next) as (keyof PlaybackStatus)[]).every(
    (key) => key === "positionMs" || previous[key] === next[key],
  );
}
