import { ArrowLeft } from "lucide-react";
import { motion } from "motion/react";
import type { StringKey } from "../lib/i18n";
import { SPRING } from "../lib/motion";
import {
  coverImage,
  explain,
  type SearchEntry,
  type Track,
  usePlaylistTracks,
} from "../lib/spotify";
import { NumberedTrackList } from "./NumberedTrackList";

type FoundPlaylistScreenProps = {
  t: Record<StringKey, string>;
  playlist: SearchEntry;
  nowPlayingId?: string | null;
  loadingId?: string | null;
  failedId?: string | null;
  onPlay: (tracks: Track[], track: Track) => void;
  onBack: () => void;
};

/**
 * A playlist found in a search that is not in the account's library.
 *
 * Its own page and not `PlaylistScreen`: that one is for the library's lists and
 * carries editing, removing and per-list preferences, none of which apply to a
 * list the account only looked at.
 */
export function FoundPlaylistScreen({
  t,
  playlist,
  nowPlayingId,
  loadingId,
  failedId,
  onPlay,
  onBack,
}: FoundPlaylistScreenProps) {
  const query = usePlaylistTracks(playlist.id);
  const tracks = query.data ?? [];
  const cover = coverImage(playlist.images)?.url ?? null;

  return (
    // The rise only, for the same reason as the album's page.
    <motion.div initial={{ y: 10 }} animate={{ y: 0 }} transition={SPRING} className="pb-4">
      <button
        type="button"
        onClick={onBack}
        className="mb-5 inline-flex items-center gap-2 rounded-pill px-1 py-1 text-[13px] font-medium text-ink-muted transition-colors duration-200 hover:text-ink"
      >
        <ArrowLeft className="size-4" strokeWidth={2} />
        {t.back}
      </button>

      <header className="mb-6 flex flex-col items-start gap-5 sm:flex-row sm:items-end sm:gap-7">
        <span className="relative block size-[148px] shrink-0 overflow-hidden rounded-[14px] bg-white/8 shadow-lg lg:size-[184px]">
          {cover ? <img src={cover} alt="" className="size-full object-cover" /> : null}
        </span>

        <div className="min-w-0">
          <p className="mb-2 text-[13px] font-medium text-ink-muted">{t.playlistKind}</p>
          <h1 className="line-clamp-2 text-[30px] leading-[1.12] font-semibold tracking-tight sm:text-[38px] lg:text-[44px]">
            {playlist.name}
          </h1>
          {playlist.detail && (
            <p className="mt-2 truncate text-[13px] text-ink-muted">{playlist.detail}</p>
          )}
        </div>
      </header>

      <NumberedTrackList
        tracks={tracks}
        t={t}
        nowPlayingId={nowPlayingId}
        loadingId={loadingId}
        failedId={failedId}
        onPlay={(track) => onPlay(tracks, track)}
        loading={query.isLoading}
        error={query.error ? explain(query.error) : null}
        empty={t.foundPlaylistEmpty}
      />
    </motion.div>
  );
}
