import { useState } from "react";
import type { StringKey } from "../lib/i18n";
import { featuredArtist, theirsFirst } from "../lib/searchRanking";
import type { Album, Artist, SearchEntry, SearchResults, Track } from "../lib/spotify";
import { cardImage, MediaCard } from "./MediaCard";
import { NumberedTrackList } from "./NumberedTrackList";
import { TrackMenu } from "./TrackMenu";

type SearchScreenProps = {
  t: Record<StringKey, string>;
  results: SearchResults;
  /** What was asked, to tell a search for an artist from a search for songs. */
  query: string;
  nowPlayingId: string | null;
  loadingId: string | null;
  failedId: string | null;
  /**
   * Plays one song and starts its radio.
   *
   * **The other results do not become the queue.** The user chose one song, and
   * a song from the search starts the radio of that song —the rest of the
   * answers are not a list the user asked to hear.
   */
  onPlay: (track: Track) => void;
  onOpenArtist: (artist: Artist) => void;
  onOpenAlbum: (album: Album) => void;
  onOpenPlaylist: (playlist: SearchEntry) => void;
  /** The row's extras, forwarded to the list. See `TrackMenu`. */
  onAddToQueue: (track: Track) => void;
  /** The row's extras, forwarded to the list. See `TrackMenu`. */
  onNewPlaylist: (track: Track) => void;
  /** The row's extras, forwarded to the list. See `TrackMenu`. */
  onAddToJam?: (track: Track) => void;
};

type Section = "artists" | "albums" | "playlists";
type Filter = "all" | "tracks" | Section;

/** How much of each section "All" shows before its filter is the place to look. */
const TOP_SONGS = 10;
const TOP_CARDS = 6;

/**
 * Search results, with one pill per kind of thing that answered.
 *
 * A pill with nothing behind it is not drawn: a filter that can only lead to an
 * empty screen is a button that promises something.
 */
export function SearchScreen({
  t,
  results,
  query,
  nowPlayingId,
  loadingId,
  failedId,
  onPlay,
  onOpenArtist,
  onOpenAlbum,
  onOpenPlaylist,
  onAddToQueue,
  onNewPlaylist,
  onAddToJam,
}: SearchScreenProps) {
  const [chosen, setChosen] = useState<Filter>("all");

  const featured = featuredArtist(query, results);
  const artists = { key: "artists" as const, label: t.filterArtists };
  const albums = { key: "albums" as const, label: t.filterAlbums };
  const playlists = { key: "playlists" as const, label: t.filterPlaylists };
  const sections: { key: Section; label: string }[] = [artists, albums, playlists];
  /**
   * The order under the songs in "All". Looking for an artist, their records
   * come next; looking for a word, playlists do and artists go last, since
   * hardly anybody is searching for whoever happens to be called that.
   */
  const below = featured ? [albums, playlists, artists] : [playlists, albums, artists];
  const pills: { key: Filter; label: string }[] = [
    { key: "all", label: t.filterAll },
    ...(results.tracks.length > 0 ? [{ key: "tracks" as const, label: t.tabSongs }] : []),
    ...sections.filter(({ key }) => results[key].length > 0),
  ];
  const filter = pills.some((pill) => pill.key === chosen) ? chosen : "all";

  if (pills.length === 1) {
    return (
      <p className="surface-card rounded-card border border-white/8 px-5 py-6 text-center text-[13px] text-ink-faint">
        {t.searchNoResults}
      </p>
    );
  }

  // The service's order, never alphabetical: the best match is the first row.
  const ranked = featured ? theirsFirst(results.tracks, featured) : results.tracks;
  const songs = filter === "tracks" ? ranked : ranked.slice(0, TOP_SONGS);

  const card = (key: Section, entry: SearchEntry) => (
    <MediaCard
      key={entry.id}
      title={entry.name}
      subtitle={key === "artists" ? t.artistKind : entry.detail}
      imageUrl={cardImage(entry.images)}
      round={key === "artists"}
      playLabel={t.play}
      onOpen={() => {
        if (key === "artists") onOpenArtist({ id: entry.id, name: entry.name });
        else if (key === "albums") {
          onOpenAlbum({ id: entry.id, name: entry.name, images: entry.images });
        } else onOpenPlaylist(entry);
      }}
    />
  );

  return (
    <div className="pb-4">
      <fieldset aria-label={t.searchFilters} className="mb-5 flex flex-wrap gap-2">
        {pills.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setChosen(key)}
            className={`h-9 rounded-pill px-4 text-[13px] font-semibold transition-colors duration-200 ${
              filter === key
                ? "bg-accent text-on-accent"
                : "surface-chip text-ink-muted hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </fieldset>

      {filter === "all" && featured && (
        <button
          type="button"
          onClick={() => onOpenArtist({ id: featured.id, name: featured.name })}
          className="surface-card mb-7 flex w-full max-w-[420px] items-center gap-4 rounded-card border border-white/8 p-4 text-left transition-colors duration-200 hover:bg-white/10"
        >
          <span className="size-20 shrink-0 overflow-hidden rounded-full bg-white/8">
            {cardImage(featured.images) && (
              <img
                src={cardImage(featured.images) ?? ""}
                alt=""
                className="size-full object-cover"
              />
            )}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[22px] font-semibold tracking-tight">
              {featured.name}
            </span>
            <span className="block text-[13px] text-ink-muted">{t.artistKind}</span>
          </span>
        </button>
      )}

      {(filter === "all" || filter === "tracks") && songs.length > 0 && (
        <section className="mb-7">
          {filter === "all" && (
            <h2 className="mb-3 px-1 text-[17px] font-semibold tracking-tight">{t.tabSongs}</h2>
          )}
          {/* The radio is the queue: what plays next is what the service says is
              similar, and it is not this list of answers. */}
          <NumberedTrackList
            tracks={songs}
            t={t}
            nowPlayingId={nowPlayingId}
            loadingId={loadingId}
            failedId={failedId}
            onPlay={onPlay}
            onOpenArtist={onOpenArtist}
            trackMenu={(track) => (
              <TrackMenu
                t={t}
                track={track}
                onOpenArtist={onOpenArtist}
                onAddToQueue={onAddToQueue}
                onNewPlaylist={onNewPlaylist}
                onAddToJam={onAddToJam}
              />
            )}
            empty={t.searchNoResults}
          />
        </section>
      )}

      {(filter === "all" ? below : sections.filter(({ key }) => key === filter))
        // The featured artist already has their card above the songs.
        .map(({ key, label }) => ({
          key,
          label,
          entries:
            filter === "all"
              ? results[key].filter((entry) => entry.id !== featured?.id).slice(0, TOP_CARDS)
              : results[key],
        }))
        .filter(({ entries }) => entries.length > 0)
        .map(({ key, label, entries }) => (
          <section key={key} className="mb-7">
            {filter === "all" && (
              <h2 className="mb-3 px-1 text-[17px] font-semibold tracking-tight">{label}</h2>
            )}
            <div className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-4">
              {entries.map((entry) => card(key, entry))}
            </div>
          </section>
        ))}
    </div>
  );
}
