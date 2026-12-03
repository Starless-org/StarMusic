import { isTauri } from "@tauri-apps/api/core";
import { type SetStateAction, useCallback, useEffect, useSyncExternalStore } from "react";
import { readUiPreferences, saveUiPreferences } from "./spotify";
import { UiPreferenceStore, type UiPreferences } from "./uiPreferencesModel";

const store = new UiPreferenceStore(
  {
    getItem: (key) => window.localStorage.getItem(key),
    setItem: (key, value) => window.localStorage.setItem(key, value),
  },
  isTauri()
    ? {
        read: readUiPreferences,
        write: saveUiPreferences,
      }
    : undefined,
);

export function useUiPreference<K extends keyof UiPreferences>(key: K) {
  const value = useSyncExternalStore(store.subscribe, () => store.value[key]);
  useEffect(() => {
    void store.start();
  }, []);
  const set = useCallback(
    (action: SetStateAction<UiPreferences[K]>) => {
      store.set(key, typeof action === "function" ? action(store.value[key]) : action);
    },
    [key],
  );
  return [value, set] as const;
}
export function useUiPreferenceError() {
  return useSyncExternalStore(store.subscribe, () => store.error);
}
