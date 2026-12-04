import { useId } from "react";
import { type Effects, useEffectsSettings, useLikedCover } from "../lib/spotify";

export type LikedDesign = Effects["liked"];

/**
 * Liked Songs' face: the person's own picture, or one of the app's marks for it.
 *
 * **They are logos, not illustrations.** One heart, flat, in the accent: the
 * glass heart with a glow and a ring that came before read as a picture of a
 * button. The solid one ships; the person picks any other from the artwork on
 * the playlist's screen or from Settings.
 *
 * **Every colour is a token, read live**, so a colour picked in Settings
 * repaints the mark with everything else.
 *
 * Spotify sends no cover for Liked Songs, so what is chosen here lives on this
 * machine and changes nothing on the account.
 */
export function LikedCover({
  className = "",
  compact = false,
}: {
  className?: string;
  /** For the small sizes (64px and under). */
  compact?: boolean;
}) {
  const custom = useLikedCover();
  const { liked } = useEffectsSettings();

  if (custom) {
    return <img src={custom} alt="" className={`block size-full object-cover ${className}`} />;
  }

  return <LikedMark design={liked} compact={compact} className={className} />;
}

/** One design, whatever is chosen: the chooser draws all of them. */
export function LikedMark({
  design,
  compact = false,
  className = "",
}: {
  design: LikedDesign;
  compact?: boolean;
  className?: string;
}) {
  // Keeps the clip, the mask and the gradient of two copies on screen from
  // resolving to each other.
  const id = useId().replace(/:/g, "");

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      className={`block size-full ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      <rect
        width="100"
        height="100"
        fill={design === "solid" ? "var(--color-accent)" : "var(--color-night)"}
      />
      {design === "solid" && <Heart scale={0.9} fill="var(--color-on-accent)" />}
      {design === "ring" && (
        <>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--color-ink)" />
            <stop offset="1" stopColor="var(--color-ink)" stopOpacity="0.12" />
          </linearGradient>
          <circle cx="50" cy="50" r="35" fill="none" stroke={`url(#${id})`} strokeWidth="5" />
          <Heart scale={0.66} fill="var(--color-accent)" />
        </>
      )}
      {design === "wave" && (
        <>
          <mask id={id}>
            <rect width="100" height="100" fill="#fff" />
            <path
              d="M10 50C22 28 38 28 50 50S78 72 90 50"
              fill="none"
              stroke="#000"
              strokeWidth="7"
              strokeLinecap="round"
            />
          </mask>
          <g mask={`url(#${id})`}>
            <Heart fill="var(--color-accent)" />
          </g>
        </>
      )}
      {design === "outline" && <Outline scale={0.86} width={8} />}
      {design === "echoes" && (
        <>
          <Outline scale={1.12} width={3.4} opacity={0.22} />
          <Outline scale={0.8} width={3.6} opacity={0.5} />
          <Heart scale={0.48} fill="var(--color-accent)" />
        </>
      )}
      {design === "stripes" && (
        <>
          <clipPath id={id}>
            <path d={HEART} />
          </clipPath>
          <g clipPath={`url(#${id})`} fill="var(--color-accent)">
            {/* Fewer, thicker bands when small: the thin ones close up into a blur. */}
            {(compact ? COMPACT_STRIPES : STRIPES).map(([y, height, opacity]) => (
              <rect key={y} y={y} width="100" height={height} opacity={opacity} />
            ))}
          </g>
        </>
      )}
    </svg>
  );
}

const HEART =
  "M50 79C50 79 19 62 19 40.5C19 29.5 27 21.5 37 21.5C43 21.5 47.5 24.7 50 29.8C52.5 24.7 57 21.5 63 21.5C73 21.5 81 29.5 81 40.5C81 62 50 79 50 79Z";

const about = (scale: number) => `translate(50 50) scale(${scale}) translate(-50 -50)`;

function Heart({ scale = 1, fill }: { scale?: number; fill: string }) {
  return <path d={HEART} fill={fill} transform={about(scale)} />;
}

/** The width is in the plate's units: divided so scaling the path leaves it as asked. */
function Outline({ scale, width, opacity }: { scale: number; width: number; opacity?: number }) {
  return (
    <path
      d={HEART}
      fill="none"
      stroke="var(--color-accent)"
      strokeOpacity={opacity}
      strokeWidth={width / scale}
      strokeLinejoin="round"
      transform={about(scale)}
    />
  );
}

/** Each band is its top, its height and its opacity. */
const STRIPES = [
  [18, 22, 1],
  [43, 9, 0.82],
  [55, 7, 0.62],
  [65, 5.5, 0.45],
  [73.5, 8, 0.3],
] as const;

const COMPACT_STRIPES = [
  [18, 26, 1],
  [48, 12, 0.75],
  [65, 16, 0.45],
] as const;
