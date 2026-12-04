import { motion } from "motion/react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { CENTRE, CROWD, figure, near, type Spot, scatter, seeded } from "../lib/constellation";
import type { Friend, Song } from "../lib/friends";
import type { StringKey } from "../lib/i18n";
import { SPRING_SHEET } from "../lib/motion";

/** Fixed dust: nothing twinkles, because nothing in the app loops. */
const DUST = (() => {
  const random = seeded(41);
  return Array.from({ length: 170 }, (_, i) => {
    const big = i % 23 === 0;
    return {
      id: i,
      x: `${random() * 100}%`,
      y: `${random() * 100}%`,
      r: big ? 1.4 : 0.4 + random() * 0.6,
      opacity: big ? 0.45 : 0.08 + random() * 0.24,
    };
  });
})();

const at = (spot: Spot) => ({ left: `${spot.x}%`, top: `${spot.y}%` });

function Light() {
  return (
    <>
      <span className="star-halo" />
      <span className="star-rays" />
      <span className="star-core" />
    </>
  );
}

/**
 * The sky: you in the middle, the pinned close and joined by dotted lines, the
 * rest scattered. **A star shines while its friend plays something**; a quiet one
 * gives no reason, so hiding looks the same as not listening.
 *
 * With nobody in it, `children` sits under your star: the empty sky is where the
 * first step is taken.
 */
export function FriendsSky({
  t,
  friends,
  songs = {},
  hidden,
  card,
  children,
}: {
  t: Record<StringKey, string>;
  friends: Friend[];
  /** What each one plays right now, by account. */
  songs?: Record<string, Song>;
  /** Your own star goes dim. */
  hidden?: boolean;
  /** What opens from a star. */
  card?: (friend: Friend, close: () => void) => ReactNode;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const pinned = friends.filter((friend) => friend.pinned);
  const seats = friends.reduce((most, friend) => Math.max(most, friend.seat + 1), 0);
  const far = useMemo(() => scatter(seats), [seats]);
  const spot = (friend: Friend) =>
    friend.pinned ? near(pinned.indexOf(friend), pinned.length) : (far[friend.seat] ?? CENTRE);
  // A star travels only when the pins change, not every time the window resizes.
  const shape = pinned.map((friend) => friend.account).join();
  const chosen = friends.find((friend) => friend.account === open);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const empty = friends.length === 0;
  const me = empty ? { x: CENTRE.x, y: 24 } : CENTRE;

  return (
    <div className="relative min-h-[300px] flex-1">
      <svg aria-hidden className="pointer-events-none absolute inset-0 size-full fill-ink">
        {DUST.map((dot) => (
          <circle key={dot.id} cx={dot.x} cy={dot.y} r={dot.r} opacity={dot.opacity} />
        ))}
        {figure(pinned.map(spot)).map(([from, to]) => (
          <line
            key={`${from.x},${from.y},${to.x},${to.y}`}
            className="star-line"
            x1={`${from.x}%`}
            y1={`${from.y}%`}
            x2={`${to.x}%`}
            y2={`${to.y}%`}
          />
        ))}
      </svg>

      {friends.map((friend) => {
        const song = friend.waiting ? undefined : songs[friend.account];
        const crowded = friends.length > CROWD;
        const faint = crowded && !friend.pinned && !song;
        return (
          <motion.div
            key={friend.account}
            layout="position"
            layoutDependency={shape}
            transition={SPRING_SHEET}
            className={`absolute -mt-[22px] -ml-[22px] ${open === friend.account ? "z-10" : "hover:z-10"}`}
            style={at(spot(friend))}
          >
            <button
              type="button"
              className="star"
              data-pinned={friend.pinned || undefined}
              data-faint={faint || undefined}
              data-listening={song ? true : undefined}
              aria-expanded={open === friend.account}
              aria-label={[
                friend.username,
                friend.pinned ? t.friendsPinned : null,
                song
                  ? `${t.friendsListening} ${song.title}. ${song.artist}`
                  : friend.waiting
                    ? t.friendsWaiting
                    : t.friendsNoActivity,
              ]
                .filter(Boolean)
                .join(". ")}
              onClick={() => setOpen(open === friend.account ? null : friend.account)}
            >
              <Light />
              <span className="star-name">
                {friend.username}
                {song && (friend.pinned || !crowded) && (
                  <span className="star-song">{song.title}</span>
                )}
              </span>
            </button>
          </motion.div>
        );
      })}

      <div
        role="img"
        aria-label={hidden ? `${t.friendsYou}. ${t.friendsHidden}` : t.friendsYou}
        data-hidden={hidden || undefined}
        className="star star-me absolute"
        style={at(me)}
      >
        <Light />
        <span className="star-name">
          {t.friendsYou}
          {hidden && <span className="star-song">{t.friendsHidden}</span>}
        </span>
      </div>

      {chosen && card && (
        <div
          role="dialog"
          aria-label={chosen.username}
          className="surface-menu absolute z-20 w-[270px] rounded-[16px] p-3.5"
          style={cardPlace(spot(chosen))}
        >
          {card(chosen, () => setOpen(null))}
        </div>
      )}

      {empty && children && (
        <div className="absolute inset-x-0 bottom-0 flex justify-center">{children}</div>
      )}
    </div>
  );
}

/** Beside the star, on the side with room, and never past the top or bottom. */
function cardPlace(spot: Spot) {
  return {
    ...(spot.x > 55
      ? { right: `calc(${100 - spot.x}% + 34px)` }
      : { left: `calc(${spot.x}% + 34px)` }),
    ...(spot.y > 50
      ? { bottom: `${Math.max(0, 100 - spot.y - 8)}%` }
      : { top: `${Math.max(0, spot.y - 8)}%` }),
  };
}
