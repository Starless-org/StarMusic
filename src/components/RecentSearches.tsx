import { History } from "lucide-react";
import type { StringKey } from "../lib/i18n";
import { type Track, trackArtists } from "../lib/spotify";

type RecentSearchesProps = {
  t: Record<StringKey, string>;
  tracks: Track[];
  onPlay: (track: Track) => void;
};

/**
 * The phone's search tab before anything is typed. The desktop shows the same
 * list inside `SearchMenu`.
 *
 * No numbers: the order is only "newest first", and a clock beside each row says
 * what the list is without ranking it.
 */
export function RecentSearches({ t, tracks, onPlay }: RecentSearchesProps) {
  if (tracks.length === 0) return null;
  return (
    <section aria-label={t.searchRecent}>
      <h2 className="mb-2 px-1 text-[15px] font-semibold">{t.searchRecent}</h2>
      <div className="surface-card overflow-hidden rounded-card border border-white/8 py-1.5">
        {tracks.map((track) => (
          <button
            key={track.id}
            type="button"
            onClick={() => onPlay(track)}
            className="flex min-h-14 w-full items-center gap-3 px-4 text-left active:bg-white/10"
          >
            <History className="size-[18px] shrink-0 text-ink-muted" strokeWidth={2} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-medium">{track.name}</span>
              <span className="block truncate text-[12.5px] text-ink-muted">
                {trackArtists(track)}
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
