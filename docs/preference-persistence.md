# Preference persistence audit

Scope: the personal integration build, including pending PRs #187–#197.

| Preference | Storage and restore path | Result |
|---|---|---|
| Language | UI cache + native settings, read on startup | Previously reset to Spanish; now persisted |
| Shuffle and repeat | UI cache + native settings | Previously reset; now persisted without autoplay |
| Library and queue widths | UI cache + native settings | Migrates the previous localStorage widths; no delayed default write |
| Library expanded/collapsed and panel visibility | UI cache + native settings | Previously reset; now persisted on desktop |
| Volume, crossfade, quality and normalisation | settings.rs commands + player startup | Existing persistence retained; shared file updates now serialised and atomic |
| Theme, accent, glass opacity, effects, background dim/blur | spotify.ts wrappers + settings.rs startup restore | Existing persistence retained; safe shared-file updates |
| Background image | Local sibling file, temporary write + rename | Existing persistence retained |
| Library sort/view and track sort/view | Backend settings and frontend startup hooks | Existing persistence retained |
| EQ enable state, bands and named profiles | equalizer.json + native store | Existing locked, atomic writes retained |
| Pinned/archived playlists and pin order | Per-account local organisation file | Existing locked, atomic writes retained |
| Home layout | Per-account local layout file | Existing locked, atomic writes retained |
| History enabled | settings.json | Existing persistence retained |
| Integration permissions | Versioned native grants in settings.json | Preserved during unrelated setting writes; account-scoped grants still revoke on sign-out |
| Close-to-tray / start with Windows | settings.json / Windows Run entry | Existing persistence retained |
| Window size, position/monitor and maximized state | Native window.json, restored before session startup | Desktop only; disconnected displays fall back to a reachable work area; minimized state is never restored |

Credentials and active account data keep their existing sign-out behavior.
Search text, dialogs, the selected page, the phone's full-player queue view and
active playback are session state, not restored preferences. Restoring shuffle
does not restore or start a previous queue.

## Failure cases covered

- A late startup read preserves changes made before it resolves.
- Closing immediately after a choice retains a synchronous local cache.
- The freshest cache is reconciled with native storage on next startup.
- Saving native UI preferences does not depend on the webview's URL/origin.
- Writes are ordered; failed native saves produce a translated visible error.
- Concurrent settings updates preserve each other's fields.
- Readers see complete JSON files during concurrent writes.
- Customisation reset retains listening modes and layout choices.

Automated tests use isolated memory stores and temporary files, never the
person's actual settings. Native visual/restart checks remain a separate step.

## Windows launch context matters

Run restart checks from the user's desktop/Explorer context, including the
actual shortcut. A launch inherited from a packaged development tool can redirect
AppData: this investigation found the same apparent settings path resolving to
`Packages/OpenAI.Codex_2p2nqsd0c76g0/LocalCache/Local/Star Music/settings.json`
for tool-launched processes, while Explorer read the ordinary
`Local/Star Music/settings.json`. The executable hashes were identical.

Reading the apparent path in a terminal and restarting another child of that
terminal therefore does not validate the desktop shortcut. Compare the physical
file path (`GetFinalPathNameByHandle`) in both contexts if behavior differs.
Use Explorer's desktop shell dispatch for an automated launch in the user's
context. Never change the production storage location to a tool-specific path.

For the manual check: change language, shuffle/repeat, panel widths and window
placement in the desktop-launched app; quit from the tray; reopen the shortcut;
check the visible state. Include a maximized window on a secondary screen.
