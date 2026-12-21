/** Shared bounds for desktop panels. Persistence lives in uiPreferences. */
export const PANEL_MIN = 240;
export const PANEL_MAX = 480;

/** "left" is the library, "right" the queue. */
export type PanelSide = "left" | "right";

/**
 * Set while that panel's edge is being dragged, and only then, on the boxes that
 * carry `data-panel-live` with its side.
 */
export const panelLiveVar = (side: PanelSide) => `--panel-live-${side}`;

/**
 * A CSS length that follows the panel's edge: the saved width, or the one under
 * the pointer during a drag. `extra` is the gutter added to it.
 *
 * **The drag is CSS and not state.** Every box that depends on a width reads it
 * through here, so moving the edge restyles them without rendering `App` once
 * per pointer event.
 *
 * **A box that uses this also needs `data-panel-live`.** The variable does not
 * inherit (index.css): set on the root it restyled the whole window on every
 * move, which was most of the lag of a drag.
 */
export function panelWidth(side: PanelSide, width: number, extra = 0) {
  const live = `var(${panelLiveVar(side)}, ${width}px)`;
  return extra ? `calc(${live} + ${extra}px)` : live;
}
