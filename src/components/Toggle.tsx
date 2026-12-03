import { Check } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { SPRING } from "../lib/motion";

/**
 * The switch of Settings, on its own so a panel that Settings draws (the
 * equalizer) can use it without importing Settings back.
 *
 * Uncontrolled unless `checked` is passed: the audio and account rows are still
 * placeholders.
 */
export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked?: boolean;
  onChange?: (on: boolean) => void;
  label?: string;
  disabled?: boolean;
} = {}) {
  const [own, setOwn] = useState(false);
  const on = checked ?? own;
  return (
    <motion.button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => {
        setOwn(!on);
        onChange?.(!on);
      }}
      whileTap={disabled ? undefined : { scale: 0.94 }}
      transition={SPRING}
      className={`relative h-6 w-11 rounded-pill transition-colors duration-200 disabled:opacity-40 ${
        on ? "bg-accent" : "bg-white/14"
      }`}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 520, damping: 34 }}
        className={`absolute top-1 size-4 rounded-pill bg-[#fff] shadow-sm ${on ? "right-1" : "left-1"}`}
      />
      {on && (
        <Check className="pointer-events-none absolute top-1/2 left-1.5 size-3 -translate-y-1/2 text-on-accent" />
      )}
    </motion.button>
  );
}
