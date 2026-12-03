import { useRef, useState } from "react";
import { PANEL_MIN } from "../lib/panelWidths";

export function PanelResizeHandle({
  side,
  width,
  max,
  label,
  bottom,
  onChange,
}: {
  side: "left" | "right";
  width: number;
  max: number;
  label: string;
  bottom: number;
  onChange: (width: number) => void;
}) {
  const start = useRef({ x: 0, width });
  const active = useRef(false);
  const [guide, setGuide] = useState<number | null>(null);
  const clamp = (value: number) => Math.max(PANEL_MIN, Math.min(max, value));
  const cancel = () => {
    active.current = false;
    setGuide(null);
  };
  // Only this guide follows the pointer. Glass and song columns resize once,
  // when the user releases the pointer, instead of on every movement.
  return (
    <hr
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={PANEL_MIN}
      aria-valuemax={max}
      aria-valuenow={guide ?? width}
      tabIndex={0}
      className={`pointer-events-auto absolute top-[124px] z-40 m-0 h-auto w-2 touch-none cursor-col-resize rounded-pill border-0 focus-visible:bg-white/20 focus-visible:outline-none ${guide === null ? "hover:bg-white/20" : "bg-accent/70"}`}
      style={{ [side]: (guide ?? width) + 16, bottom: bottom + 20 }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        start.current = { x: event.clientX, width };
        active.current = true;
        setGuide(width);
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (!active.current) return;
        setGuide(
          clamp(
            start.current.width + (event.clientX - start.current.x) * (side === "left" ? 1 : -1),
          ),
        );
      }}
      onPointerUp={(event) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
        if (active.current)
          onChange(
            clamp(
              start.current.width + (event.clientX - start.current.x) * (side === "left" ? 1 : -1),
            ),
          );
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
