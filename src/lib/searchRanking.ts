import type { SearchEntry, SearchResults, Track } from "./spotify";

/** How far down the song answers the evidence for an artist is looked for. */
const EVIDENCE_ROWS = 10;
/** How many of those rows have to be theirs. */
const EVIDENCE_NEEDED = 3;

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const isBy = (track: Track, artist: SearchEntry) =>
  track.artists.some((candidate) => candidate.id === artist.id);

/**
 * The artist the person was looking for, if they were looking for one.
 *
 * The name alone does not say it: nearly every word is somebody's stage name, so
 * "hola" would put an unknown "Hola" over the songs. What tells the two apart is
 * the songs that came back — searching an artist returns mostly their own, and
 * searching a word returns songs by many people. Both have to agree.
 */
export function featuredArtist(query: string, results: SearchResults): SearchEntry | null {
  const wanted = fold(query);
  if (wanted.length < 3) return null;
  const top = results.tracks.slice(0, EVIDENCE_ROWS);
  return (
    results.artists
      .slice(0, 3)
      .find(
        (artist) =>
          fold(artist.name).startsWith(wanted) &&
          top.filter((track) => isBy(track, artist)).length >= EVIDENCE_NEEDED,
      ) ?? null
  );
}

/** The artist's songs first, both halves keeping the service's order. */
export function theirsFirst(tracks: Track[], artist: SearchEntry): Track[] {
  return [
    ...tracks.filter((track) => isBy(track, artist)),
    ...tracks.filter((track) => !isBy(track, artist)),
  ];
}
