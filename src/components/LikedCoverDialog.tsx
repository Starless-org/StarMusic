import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useBack } from "../lib/back";
import type { StringKey } from "../lib/i18n";
import { SPRING } from "../lib/motion";
import { LikedCoverChoices } from "./LikedCoverChoices";

/** The chooser over the playlist, opened by pressing the cover itself. */
export function LikedCoverDialog({
  t,
  open,
  onClose,
}: {
  t: Record<StringKey, string>;
  open: boolean;
  onClose: () => void;
}) {
  useBack(open, onClose);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 px-6"
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t.likedCover}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={SPRING}
            className="glass-overlay flex w-full max-w-[340px] flex-col gap-4 rounded-[18px] p-5"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[15px] font-semibold tracking-tight">{t.likedCover}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.close}
                className="grid size-8 place-items-center rounded-pill text-ink-muted transition-colors hover:bg-white/10 hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>
            <LikedCoverChoices t={t} />
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
