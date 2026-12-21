import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { PANEL_MIN, type PanelSide, panelLiveVar, panelWidth } from "../lib/panelWidths";

export function PanelResizeHandle({
  side,
  width,
  max,
  label,
  bottom,
  onChange,
}: {
  side: PanelSide;
  width: number;
  max: number;
  label: string;
  bottom: number;
  onChange: (width: number) => void;
}) {
  const start = useRef({ x: 0, width });
  const active = useRef(false);
  const followers = useRef<HTMLElement[]>([]);
  const [dragged, setDragged] = useState<number | null>(null);
  const clamp = (value: number) => Math.max(PANEL_MIN, Math.min(max, value));
  const widthAt = (x: number) =>
    clamp(start.current.width + (x - start.current.x) * (side === "left" ? 1 : -1));
  // `data-resizing` turns off the panels' own transitions (index.css): they
  // would leave each box easing towards where the pointer already was.
  const show = (next: number) => {
    for (const node of followers.current) node.style.setProperty(panelLiveVar(side), `${next}px`);
    setDragged(next);
  };
  const release = () => {
    active.current = false;
    delete document.documentElement.dataset.resizing;
    for (const node of followers.current) node.style.removeProperty(panelLiveVar(side));
    followers.current = [];
  };
  const cancel = () => {
    release();
    setDragged(null);
  };
  // The handle can leave mid-drag (the queue closed with a key), and the live
  // width must not outlive it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only on unmount.
  useEffect(() => release, []);
  return (
    <hr
      aria-orientation="vertical"
      data-panel-live={side}
      aria-label={label}
      aria-valuemin={PANEL_MIN}
      aria-valuemax={max}
      aria-valuenow={dragged ?? width}
      tabIndex={0}
      className={`pointer-events-auto absolute top-[124px] z-40 m-0 h-auto w-2 touch-none cursor-col-resize rounded-pill border-0 focus-visible:bg-white/20 focus-visible:outline-none ${dragged === null ? "hover:bg-white/20" : "bg-accent/70"}`}
      style={{ [side]: panelWidth(side, width, 16), bottom: bottom + 20 }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        start.current = { x: event.clientX, width };
        active.current = true;
        document.documentElement.dataset.resizing = "";
        followers.current = [
          ...document.querySelectorAll<HTMLElement>(`[data-panel-live~="${side}"]`),
        ];
        show(width);
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (active.current) show(widthAt(event.clientX));
      }}
      onPointerUp={(event) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
        // Saved once, on release, and rendered before the live width is taken
        // away: the other way round shows one frame at the old width.
        if (active.current) flushSync(() => onChange(widthAt(event.clientX)));
        cancel();
        event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onKeyDown={(event) => {
        if (event.key === "Escape" && active.current) {
          event.preventDefault();
          event.stopPropagation();
          cancel();
          return;
        }
        if (active.current || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
          return;
        event.preventDefault();
        onChange(
          clamp(
            event.key === "Home"
              ? PANEL_MIN
              : event.key === "End"
                ? max
                : width + (event.key === "ArrowRight" ? 16 : -16) * (side === "left" ? 1 : -1),
          ),
        );
      }}
    />
  );
}
