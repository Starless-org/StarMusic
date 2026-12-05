import { useCallback, useEffect, useState } from "react";
import type { Track } from "./spotify";

/**
 * The songs that were searched for **and** played, newest first.
 *
 * A query that ends in nothing is not remembered: what is worth finding again is
 * the song, and only playing it says it was the one. It is kept on this machine,
 * per account, so signing in with another one does not show someone else's.
 */
export const SEARCH_HISTORY_LIMIT = 10;

/** Playing a remembered song again moves it to the top instead of repeating it. */
export function remember(history: Track[], track: Track): Track[] {
  return [track, ...history.filter((item) => item.id !== track.id)].slice(0, SEARCH_HISTORY_LIMIT);
}

/** What is on disk is not trusted: an unreadable history is an empty one. */
export function readHistory(raw: string | null): Track[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is Track =>
          typeof item?.id === "string" &&
          typeof item?.name === "string" &&
          Array.isArray(item?.artists),
      )
      .slice(0, SEARCH_HISTORY_LIMIT);
  } catch {
    return [];
  }
}

const keyFor = (account: string) => `star-music:searches:${account}`;

export function useSearchHistory(account: string | null) {
  const [history, setHistory] = useState<Track[]>([]);

  useEffect(() => {
    setHistory(account ? readHistory(window.localStorage.getItem(keyFor(account))) : []);
  }, [account]);

  const rememberSearch = useCallback(
    (track: Track) => {
      if (!account) return;
      // Read from disk and not from state: two plays in the same tick would
      // otherwise both start from the list as it was before either.
      const next = remember(readHistory(window.localStorage.getItem(keyFor(account))), track);
      window.localStorage.setItem(keyFor(account), JSON.stringify(next));
      setHistory(next);
    },
    [account],
  );

  return [history, rememberSearch] as const;
}
