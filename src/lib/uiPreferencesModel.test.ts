import { expect, test } from "bun:test";
import {
  normaliseUiPreferences,
  UI_PREFERENCES_KEY,
  UiPreferenceStore,
} from "./uiPreferencesModel";

function memory(initial: Record<string, string> = {}) {
  const entries = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => {
      entries.set(key, value);
    },
  };
}
test("language, transport modes and both panels survive a store restart", async () => {
  const disk = memory();
  let native: ReturnType<typeof normaliseUiPreferences> | null = null;
  const backend = {
    read: async () => native,
    write: async (value: NonNullable<typeof native>) => {
      native = value;
    },
  };
  const first = new UiPreferenceStore(disk, backend);
  await first.start();
  first.set("language", "en");
  first.set("shuffle", true);
  first.set("repeat", "all");
  first.set("libraryWidth", 360);
  first.set("queueWidth", 400);
  first.set("libraryOpen", false);
  first.set("libraryCollapsed", false);
  first.set("queueOpen", false);
  await first.settled();
  const second = new UiPreferenceStore(memory(), backend);
  await second.start();
  expect(second.value).toEqual(first.value);
  expect(second.value.language).toBe("en");
  expect(second.value.queueWidth).toBe(400);
});
test("a delayed native read cannot reset edits made during startup", async () => {
  let resolve!: (value: ReturnType<typeof normaliseUiPreferences>) => void;
  const read = new Promise<ReturnType<typeof normaliseUiPreferences>>((done) => {
    resolve = done;
  });
  const writes: unknown[] = [];
  const store = new UiPreferenceStore(memory(), {
    read: () => read,
    write: async (value) => {
      writes.push(value);
    },
  });
  const loading = store.start();
  store.set("language", "en");
  expect(writes).toHaveLength(0);
  resolve(normaliseUiPreferences({ repeat: "one", queueWidth: 450 }));
  await loading;
  await store.settled();
  expect(store.value.language).toBe("en");
  expect(store.value.repeat).toBe("one");
  expect(store.value.queueWidth).toBe(450);
  expect(writes).toEqual([store.value]);
});
test("immediate local cache recovers a choice if the app closes before IPC saves it", async () => {
  const disk = memory();
  const first = new UiPreferenceStore(disk);
  first.set("shuffle", true);
  first.set("libraryWidth", 380);
  const saved: unknown[] = [];
  const reopened = new UiPreferenceStore(disk, {
    read: async () => normaliseUiPreferences({}),
    write: async (value) => {
      saved.push(value);
    },
  });
  await reopened.settled();
  expect(reopened.value.shuffle).toBe(true);
  expect(reopened.value.libraryWidth).toBe(380);
  expect(saved).toEqual([reopened.value]);
});
test("old panel-width preferences migrate into the shared store", async () => {
  const store = new UiPreferenceStore(
    memory({ "star-music:panel-widths": JSON.stringify({ library: 340, queue: 410 }) }),
    { read: async () => null, write: async () => {} },
  );
  await store.settled();
  expect(store.value.libraryWidth).toBe(340);
  expect(store.value.queueWidth).toBe(410);
});
test("native storage wins over an older cache", async () => {
  const store = new UiPreferenceStore(
    memory({ [UI_PREFERENCES_KEY]: JSON.stringify({ updatedAt: 2, language: "es" }) }),
    {
      read: async () => normaliseUiPreferences({ updatedAt: 3, language: "en" }),
      write: async () => {},
    },
  );
  await store.start();
  expect(store.value.language).toBe("en");
});
test("malformed caches and out-of-range values do not prevent startup", () => {
  expect(new UiPreferenceStore(memory({ [UI_PREFERENCES_KEY]: "broken" })).value.language).toBe(
    "es",
  );
  expect(
    normaliseUiPreferences({
      libraryWidth: Infinity,
      queueWidth: 999,
      language: "unknown",
      shuffle: "false",
    }),
  ).toMatchObject({ libraryWidth: 240, queueWidth: 480, language: "es", shuffle: false });
});
test("failed writes are visible and a later successful save recovers", async () => {
  let fail = true;
  const store = new UiPreferenceStore(memory(), {
    read: async () => normaliseUiPreferences({}),
    write: async () => {
      if (fail) throw Error("disk full");
    },
  });
  await store.start();
  store.set("repeat", "one");
  await store.settled();
  expect(store.error).toBe("preferences_save_failed");
  fail = false;
  store.set("repeat", "all");
  await store.settled();
  expect(store.error).toBeNull();
});
test("native saves are ordered and finish with the latest choice", async () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const saved: number[] = [];
  const store = new UiPreferenceStore(memory(), {
    read: async () => normaliseUiPreferences({}),
    write: async (value) => {
      if (!saved.length) await gate;
      saved.push(value.libraryWidth);
    },
  });
  await store.start();
  store.set("libraryWidth", 300);
  store.set("libraryWidth", 420);
  release();
  await store.settled();
  expect(saved).toEqual([300, 420]);
});

test("closing during startup preserves untouched native preferences as well as the latest edit", async () => {
  const disk = memory();
  const first = new UiPreferenceStore(disk, {
    read: () => new Promise(() => {}),
    write: async () => {},
  });
  void first.start();
  first.set("shuffle", true);
  const second = new UiPreferenceStore(disk, {
    read: async () => normaliseUiPreferences({ language: "en", repeat: "one", libraryWidth: 440 }),
    write: async () => {},
  });
  await second.settled();
  expect(second.value).toMatchObject({
    language: "en",
    repeat: "one",
    libraryWidth: 440,
    shuffle: true,
  });
});
