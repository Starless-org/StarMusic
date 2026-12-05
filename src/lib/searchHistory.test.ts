import { describe, expect, test } from "bun:test";
import { readHistory, remember, SEARCH_HISTORY_LIMIT } from "./searchHistory";
import type { Track } from "./spotify";

const song = (id: string) => ({ id, name: id, artists: [] }) as unknown as Track;

describe("search history", () => {
  test("keeps the newest ten and drops the oldest", () => {
    let history: Track[] = [];
    for (let n = 1; n <= SEARCH_HISTORY_LIMIT + 1; n += 1)
      history = remember(history, song(`${n}`));
    expect(history).toHaveLength(SEARCH_HISTORY_LIMIT);
    expect(history[0]?.id).toBe("11");
    expect(history.at(-1)?.id).toBe("2");
  });

  test("a song played again moves to the top without repeating", () => {
    const history = remember([song("b"), song("a")], song("a"));
    expect(history.map((track) => track.id)).toEqual(["a", "b"]);
  });

  test("what cannot be read is an empty history", () => {
    expect(readHistory("{")).toEqual([]);
    expect(readHistory('{"id":"a"}')).toEqual([]);
    expect(readHistory('[null,{"id":1}]')).toEqual([]);
  });
});
