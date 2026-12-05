import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { StringKey } from "../lib/i18n";
import { SPRING } from "../lib/motion";
import { explain, keys, type Playlist, removePlaylist } from "../lib/spotify";

type RemovePlaylistDialogProps = {
  t: Record<StringKey, string>;
  open: boolean;
  playlist: Playlist;
  /** Your own is deleted; somebody else's is unfollowed. Only the words change. */
  mine: boolean;
  onClose: () => void;
  /** Runs once the playlist is out of the library, so the screen can leave it. */
  onRemoved: (id: string) => void;
};

/**
 * The question before a playlist leaves the library.
 *
 * **It asks because there is no way back from here**, and the row that opens it
 * sits in the same menu as the ones used every day. It names the playlist: a
 * right-click on a rail of thirty is easy to land one row off.
 *
 * Centred with layout and through a portal, for the reasons `NewPlaylistDialog`
 * gives.
 */
export function RemovePlaylistDialog({
  t,
  open,
  playlist,
  mine,
  onClose,
  onRemoved,
}: RemovePlaylistDialogProps) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!open) return;
    setBusy(false);
    setFailure(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onClose]);

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      await removePlaylist(playlist.id);
    } catch (error) {
      setFailure(explain(error));
      setBusy(false);
      return;
    }
    onClose();
    onRemoved(playlist.id);
    // Out of the list now and read again after: a tile that stays for the
    // length of a refetch reads as a delete that did not happen.
    queryClient.setQueryData<Playlist[]>(keys.playlists, (list) =>
      list?.filter((candidate) => candidate.id !== playlist.id),
    );
    void queryClient.invalidateQueries({ queryKey: keys.playlists });
  };

  const title = (mine ? t.deletePlaylistTitle : t.unfollowPlaylistTitle).replace(
    "{name}",
    playlist.name,
  );

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 px-6"
          onPointerDown={(event) => {
            if (event.target === event.currentTarget && !busy) onClose();
          }}
        >
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={SPRING}
            className="glass-overlay flex w-full max-w-[380px] flex-col gap-4 rounded-[18px] p-5"
          >
            <div className="flex items-start gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-white/8 text-warn-ink">
                <Trash2 className="size-4" strokeWidth={2.2} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="break-words text-[15px] font-semibold tracking-tight">{title}</h2>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
                  {mine ? t.deletePlaylistBody : t.unfollowPlaylistBody}
                </p>
              </div>
            </div>

            {failure !== null && (
              <p role="alert" className="text-[12px] text-warn-ink">
                {failure}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              {/* Focus starts on the way out: Enter on a dialog that just
                  appeared must not be the thing that deletes. */}
              <button
                type="button"
                // biome-ignore lint/a11y/noAutofocus: the safe answer of a destructive dialog.
                autoFocus
                onClick={onClose}
                disabled={busy}
                className="rounded-pill px-3.5 py-2 text-[12.5px] font-medium text-ink-muted transition-colors duration-200 hover:bg-white/8 hover:text-ink disabled:opacity-35"
              >
                {t.playlistDetailsCancel}
              </button>
              <button
                type="button"
                onClick={() => void confirm()}
                disabled={busy}
                className="rounded-pill bg-accent px-4 py-2 text-[12.5px] font-semibold text-on-accent transition-opacity duration-200 disabled:opacity-35"
              >
                {busy
                  ? t.removingPlaylist
                  : mine
                    ? t.deletePlaylistConfirm
                    : t.unfollowPlaylistConfirm}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
