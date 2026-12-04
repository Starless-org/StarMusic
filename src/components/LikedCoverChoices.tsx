import { ImagePlus, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import type { StringKey } from "../lib/i18n";
import {
  chooseLikedDesign,
  EFFECTS,
  explain,
  pickLikedCover,
  useEffectsSettings,
  useLikedCover,
} from "../lib/spotify";
import { type LikedDesign, LikedMark } from "./LikedCover";

const NAMES = {
  solid: "likedDesignSolid",
  ring: "likedDesignRing",
  wave: "likedDesignWave",
  outline: "likedDesignOutline",
  echoes: "likedDesignEchoes",
  stripes: "likedDesignStripes",
} as const satisfies Record<LikedDesign, StringKey>;

/**
 * Everything Liked Songs can wear, in one row: the app's designs and the
 * person's own photo. The same block in the dialog over the playlist and in
 * Settings, so the two cannot offer different things.
 */
export function LikedCoverChoices({ t }: { t: Record<StringKey, string> }) {
  const photo = useLikedCover();
  const { liked } = useEffectsSettings();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const tile = (selected: boolean) =>
    `relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-[12px] border-2 transition-transform duration-150 hover:scale-105 ${
      selected ? "border-ink" : "border-white/14"
    }`;

  return (
    <span className="flex flex-col gap-2">
      <span className="flex flex-wrap gap-2">
        {EFFECTS.liked.map((design) => (
          <button
            key={design}
            type="button"
            aria-label={t[NAMES[design]]}
            title={t[NAMES[design]]}
            aria-pressed={!photo && liked === design}
            onClick={() => {
              setError(null);
              void chooseLikedDesign(design).catch((e) => setError(explain(e)));
            }}
            className={tile(!photo && liked === design)}
          >
            <LikedMark design={design} compact />
          </button>
        ))}
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            // Picking the same file twice is a choice too.
            e.target.value = "";
            if (!file) return;
            setError(null);
            setBusy(true);
            void pickLikedCover(file)
              .catch((reason) => setError(explain(reason)))
              .finally(() => setBusy(false));
          }}
        />
        <button
          type="button"
          disabled={busy}
          aria-label={t.likedCoverPhoto}
          title={t.likedCoverPhoto}
          aria-pressed={photo !== null}
          onClick={() => input.current?.click()}
          className={`${tile(photo !== null)} bg-white/6 disabled:opacity-50`}
        >
          {photo && <img src={photo} alt="" className="absolute inset-0 size-full object-cover" />}
          <span
            className={`relative grid size-8 place-items-center rounded-pill ${
              photo ? "bg-black/55 text-[#fff]" : "text-ink"
            }`}
          >
            {busy ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
          </span>
        </button>
      </span>
      {error && (
        <span role="alert" className="text-[12.5px] text-warn-ink">
          {error}
        </span>
      )}
    </span>
  );
}
