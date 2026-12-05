import { describe, expect, test } from "bun:test";
import { featuredArtist, theirsFirst } from "./searchRanking";
import type { SearchResults, Track } from "./spotify";

const song = (id: string, artist: string) =>
  ({ id, name: id, artists: [{ id: artist, name: artist }] }) as unknown as Track;
const artist = (id: string, name: string) => ({ id, name, images: [], detail: null });
const results = (tracks: Track[], artists = [artist("bb", "Bad Bunny")]): SearchResults => ({
  tracks,
  artists,
  albums: [],
  playlists: [],
});

describe("search ranking", () => {
  const theirs = [song("1", "bb"), song("2", "otro"), song("3", "bb"), song("4", "bb")];

  test("an artist whose songs fill the answer is the one searched for", () => {
    expect(featuredArtist("bad bunny", results(theirs))?.id).toBe("bb");
    expect(featuredArtist("BAD BUN", results(theirs))?.id).toBe("bb");
  });

  test("a word that is also a stage name stays a search for songs", () => {
    const words = [song("1", "a"), song("2", "b"), song("3", "h"), song("4", "c")];
    expect(featuredArtist("hola", results(words, [artist("h", "Hola")]))).toBeNull();
  });

  test("an artist the query does not name is not featured", () => {
    expect(featuredArtist("verano", results(theirs))).toBeNull();
  });

  test("their songs come first without being reshuffled", () => {
    const ordered = theirsFirst(theirs, artist("bb", "Bad Bunny"));
    expect(ordered.map((track) => track.id)).toEqual(["1", "3", "4", "2"]);
  });
});
