import { expect, test } from "bun:test";
import { samePlayback } from "./playbackPosition";
import type { PlaybackStatus } from "./spotify";

const status: PlaybackStatus = {
  available: true,
  trackId: "a",
  playing: true,
  loading: false,
  positionMs: 1000,
  durationMs: 200000,
  volume: 100,
  finished: false,
  error: null,
};

test("a tick of the position is not a new state", () => {
  expect(samePlayback(status, { ...status, positionMs: 1500 })).toBe(true);
});

test("anything else is", () => {
  expect(samePlayback(null, status)).toBe(false);
  expect(samePlayback(status, { ...status, playing: false })).toBe(false);
  expect(samePlayback(status, { ...status, finished: true })).toBe(false);
});
