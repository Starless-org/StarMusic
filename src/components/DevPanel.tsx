import { invoke } from "@tauri-apps/api/core";
import { Bug, Gauge, RotateCcw, Sparkles, TriangleAlert } from "lucide-react";
import { useState } from "react";
import type { StringKey } from "../lib/i18n";
import { clearSimulatedUpdate, simulateUpdate } from "../lib/updater";

const PROFILES = [
  ["normal", "devResourcesNormal"],
  ["low", "devResourcesLow"],
  ["very_low", "devResourcesVeryLow"],
] as const;
type Profile = (typeof PROFILES)[number][0];

// Kept outside the component, which unmounts with Settings, and in the session so
// a reload of the page still shows the limit the process is running under.
const PROFILE_KEY = "star-music:dev-resources";
const savedProfile = () =>
  PROFILES.find(([id]) => id === sessionStorage.getItem(PROFILE_KEY))?.[0] ?? "normal";

type DevPanelProps = {
  t: Record<StringKey, string>;
};

/**
 * Buttons for looking at states that are otherwise hard to reach.
 *
 * **The gate is `import.meta.env.DEV`, and that is the whole design.** The
 * obvious gate — "only on `develop`" — does not hold: `develop` merges into
 * `main` and gets released, so a branch-gated panel is a panel in a shipped
 * build, waiting for the one release where nobody was looking. Vite replaces
 * `import.meta.env.DEV` with `false` at build time, the mount below becomes
 * `false && …`, and the component is dropped from the bundle. Nobody has to
 * remember not to ship this; the compiler ships it for them.
 *
 * So the honest way to describe this is not "a dev tool" but "the dev build's
 * only extra surface" — and that is also why everything here is about *showing*
 * something, never about changing real state. Simulating an update produces a
 * version with no download behind it, on purpose: a button that installs a
 * fiction is a broken updater with extra steps. The resource profiles change how
 * fast the process runs and nothing it holds; they end when the app closes.
 */
export function DevPanel({ t }: DevPanelProps) {
  const [crashPlanted, setCrashPlanted] = useState(false);
  const [crashError, setCrashError] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile>(savedProfile);
  const [profileError, setProfileError] = useState<string | null>(null);
  if (!import.meta.env.DEV) return null;

  const choose = async (next: Profile) => {
    setProfileError(null);
    try {
      await invoke("set_resource_profile", { profile: next });
      sessionStorage.setItem(PROFILE_KEY, next);
      setProfile(next);
    } catch (e) {
      setProfileError(String(e));
    }
  };

  return (
    <div className="mt-5 rounded-card border border-dashed border-white/14 bg-white/2 p-4">
      <p className="flex items-center gap-2 text-[11px] font-semibold tracking-wide uppercase text-ink-faint">
        <Bug className="size-3.5" strokeWidth={2} />
        {t.devOnly}
      </p>
      <p className="mt-1.5 text-[12px] leading-relaxed text-ink-faint">{t.devOnlyHint}</p>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => simulateUpdate("0.9.9")}
          className="flex items-center gap-2 rounded-pill border border-white/14 bg-white/6 px-3.5 py-2 text-[12.5px] font-medium transition-colors duration-200 hover:bg-white/10"
        >
          <Sparkles className="size-3.5" strokeWidth={2} />
          {t.devSimulateUpdate}
        </button>

        <button
          type="button"
          onClick={clearSimulatedUpdate}
          className="flex items-center gap-2 rounded-pill border border-white/14 bg-white/6 px-3.5 py-2 text-[12.5px] font-medium transition-colors duration-200 hover:bg-white/10"
        >
          <RotateCcw className="size-3.5" strokeWidth={2} />
          {t.devClearUpdate}
        </button>

        {/* The crash is planted, not performed: the dialog belongs to the next
            launch, exactly as it would after a real one. Saying so is the whole
            point — a button that looked like it crashed the app on click would be
            testing something that never happens. */}
        <button
          type="button"
          onClick={async () => {
            setCrashError(null);
            try {
              await invoke("simulate_crash");
              setCrashPlanted(true);
            } catch (e) {
              setCrashPlanted(false);
              setCrashError(String(e));
            }
          }}
          className="flex items-center gap-2 rounded-pill border border-white/14 bg-white/6 px-3.5 py-2 text-[12.5px] font-medium transition-colors duration-200 hover:bg-white/10"
        >
          <TriangleAlert className="size-3.5" strokeWidth={2} />
          {t.devSimulateCrash}
        </button>
      </div>

      {crashPlanted && <p className="mt-2.5 text-[12px] text-ink-faint">{t.devCrashPlanted}</p>}
      {crashError && <p className="mt-2.5 text-[12px] text-warn-ink">{crashError}</p>}

      <p className="mt-4 flex items-center gap-2 text-[12.5px] font-medium">
        <Gauge className="size-3.5" strokeWidth={2} />
        {t.devResources}
      </p>
      <p className="mt-1 text-[12px] leading-relaxed text-ink-faint">{t.devResourcesHint}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {PROFILES.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={profile === id}
            onClick={() => void choose(id)}
            className={`rounded-pill border px-3.5 py-2 text-[12.5px] font-medium transition-colors duration-200 ${
              profile === id
                ? "border-white/40 bg-white/16"
                : "border-white/14 bg-white/6 hover:bg-white/10"
            }`}
          >
            {t[label]}
          </button>
        ))}
      </div>
      {profileError && <p className="mt-2.5 text-[12px] text-warn-ink">{profileError}</p>}
    </div>
  );
}
