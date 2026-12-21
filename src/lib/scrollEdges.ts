import { useSyncExternalStore } from "react";

/**
 * Whether the content has more above and more below, apart from `App`'s state.
 *
 * **Crossing the top of a list rendered the whole app.** The two booleans were
 * `App` state, so scrolling a playlist away from its first row and back redrew every
 * screen, row and bar: with the CPU throttled six times, a hitch at each edge. Only
 * the fade that draws them listens now; the mask on `<main>` is written straight
 * onto the element by whoever measures.
 */
let edges = { above: false, below: false };
const listeners = new Set<() => void>();

export function setScrollEdges(above: boolean, below: boolean) {
  if (edges.above === above && edges.below === below) return;
  edges = { above, below };
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function useScrollEdges() {
  return useSyncExternalStore(subscribe, () => edges);
}
