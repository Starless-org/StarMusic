export type UiPreferences = {
  updatedAt: number;
  language: "es" | "en";
  shuffle: boolean;
  repeat: "off" | "all" | "one";
  libraryWidth: number;
  queueWidth: number;
  libraryOpen: boolean;
  libraryCollapsed: boolean;
  queueOpen: boolean;
};
export const UI_PREFERENCES_KEY = "star-music:ui-preferences";
const width = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(480, Math.max(240, Math.round(value)))
    : 240;
export function normaliseUiPreferences(value: unknown): UiPreferences {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    updatedAt:
      typeof raw.updatedAt === "number" && Number.isSafeInteger(raw.updatedAt) && raw.updatedAt >= 0
        ? raw.updatedAt
        : 0,
    language: raw.language === "en" ? "en" : "es",
    shuffle: raw.shuffle === true,
    repeat: raw.repeat === "all" || raw.repeat === "one" ? raw.repeat : "off",
    libraryWidth: width(raw.libraryWidth),
    queueWidth: width(raw.queueWidth),
    libraryOpen: raw.libraryOpen !== false,
    libraryCollapsed: raw.libraryCollapsed !== false,
    queueOpen: raw.queueOpen !== false,
  };
}
type Storage = { getItem(key: string): string | null; setItem(key: string, value: string): void };
type Backend = {
  read(): Promise<UiPreferences | null>;
  write(value: UiPreferences): Promise<void>;
};
export class UiPreferenceStore {
  value: UiPreferences;
  error: string | null = null;
  private listeners = new Set<() => void>();
  private dirty = new Set<keyof UiPreferences>();
  private ready = false;
  private starting: Promise<void> | null = null;
  private writes = Promise.resolve();
  private revision = 0;
  private cachedAtStartup: UiPreferences;
  private partialCache = false;
  constructor(
    private storage: Storage,
    private backend?: Backend,
  ) {
    let raw: unknown = null;
    try {
      raw = JSON.parse(storage.getItem(UI_PREFERENCES_KEY) ?? "null");
      if (!raw) {
        const old = JSON.parse(storage.getItem("star-music:panel-widths") ?? "{}");
        raw = { libraryWidth: old?.library, queueWidth: old?.queue };
      }
    } catch {
      /* A broken cache must not stop native settings from loading. */
    }
    this.value = normaliseUiPreferences(raw);
    this.cachedAtStartup = this.value;
    if (raw && typeof raw === "object" && "pendingKeys" in raw && Array.isArray(raw.pendingKeys)) {
      this.partialCache = true;
      for (const key of raw.pendingKeys) {
        if (typeof key === "string" && Object.keys(this.value).includes(key))
          this.dirty.add(key as keyof UiPreferences);
      }
    }
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private emit() {
    for (const listener of this.listeners) listener();
  }
  private cache() {
    try {
      this.storage.setItem(
        UI_PREFERENCES_KEY,
        JSON.stringify({
          ...this.value,
          ...(!this.ready ? { pendingKeys: [...this.dirty] } : {}),
        }),
      );
      if (!this.backend) this.error = null;
    } catch {
      if (!this.backend) this.error = "preferences_save_failed";
    }
  }
  private persist() {
    const snapshot = this.value;
    const revision = this.revision;
    this.writes = this.writes
      .catch(() => {})
      .then(async () => {
        try {
          await this.backend?.write(snapshot);
          if (revision === this.revision && this.backend) this.error = null;
        } catch {
          if (revision === this.revision) this.error = "preferences_save_failed";
        }
        this.emit();
      });
  }
  start = (): Promise<void> => {
    if (this.starting) return this.starting;
    this.starting = (async () => {
      if (!this.backend) {
        this.ready = true;
        return;
      }
      try {
        const native = await this.backend.read();
        const edits = Object.fromEntries([...this.dirty].map((key) => [key, this.value[key]]));
        // A late read may restore disk state, never overwrite an edit made
        // while the session was starting. Defaults are not written first.
        const cacheIsNewer = native !== null && this.cachedAtStartup.updatedAt > native.updatedAt;
        this.value = normaliseUiPreferences({
          ...(cacheIsNewer && !this.partialCache ? this.cachedAtStartup : (native ?? this.value)),
          ...edits,
        });
        this.ready = true;
        this.cache();
        this.emit();
        if (native === null || cacheIsNewer || this.dirty.size) this.persist();
      } catch {
        this.error = "preferences_load_failed";
        this.emit();
      }
    })();
    return this.starting;
  };
  set<K extends keyof UiPreferences>(key: K, value: UiPreferences[K]) {
    this.value = normaliseUiPreferences({
      ...this.value,
      [key]: value,
      updatedAt: Math.max(Date.now(), this.value.updatedAt + 1),
    });
    this.dirty.add("updatedAt");
    this.dirty.add(key);
    this.revision++;
    this.cache();
    this.emit();
    if (this.ready) this.persist();
    else void this.start();
  }
  async settled() {
    await this.start();
    await this.writes;
  }
}
