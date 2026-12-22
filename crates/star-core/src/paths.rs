//! Where Star Music keeps its files, asked in one place.
//!
//! **On a desktop the answer is `dirs`, and it does not move.** The credentials
//! live in `%APPDATA%\Star Music` and everything that must survive a sign-out in
//! `%LOCALAPPDATA%\Star Music` (see `AGENTS.md`), and a person who updates keeps
//! both where they were.
//!
//! **On Android `dirs` has no answer.** It falls through to the Linux rules,
//! which want `$HOME`, and an app's process has none: the credentials had
//! nowhere to go and the login could not finish. The app's own sandbox comes
//! from Tauri, which needs a running app to ask — so `setup` hands it here
//! before anything else reads a path. See `docs/android.md`.

use std::path::PathBuf;

/// The folder the app's files hang from, under both bases. One name, asked
/// from one place: it used to be written out in six files, and a rename that
/// misses one of them splits the app's files across two folders.
pub const APP_DIR: &str = "Star Music";

#[cfg(any(target_os = "android", target_os = "ios"))]
use std::sync::OnceLock;

#[cfg(any(target_os = "android", target_os = "ios"))]
struct Roots {
    local: PathBuf,
    temp: PathBuf,
}

#[cfg(any(target_os = "android", target_os = "ios"))]
static ROOTS: OnceLock<Roots> = OnceLock::new();

/// Keep the sandbox the app found. Called first thing in `setup`: the log, the
/// crash marker and the session restore all ask for a path.
#[cfg(any(target_os = "android", target_os = "ios"))]
pub fn init(local: PathBuf, temp: PathBuf) {
    let _ = ROOTS.set(Roots { local, temp });
}

/// The base the credential directory hangs from. **Never the same folder as
/// [`data_local_dir`]**: signing out removes the credential directory whole.
pub fn data_dir() -> Option<PathBuf> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    return dirs::data_dir();
    #[cfg(any(target_os = "android", target_os = "ios"))]
    return ROOTS.get().map(|roots| roots.local.join("credentials"));
}

/// The base for what belongs to the person at this machine: settings, the log,
/// the history, the crash marker, the background.
pub fn data_local_dir() -> Option<PathBuf> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    return dirs::data_local_dir();
    #[cfg(any(target_os = "android", target_os = "ios"))]
    return ROOTS.get().map(|roots| roots.local.clone());
}

/// Where librespot writes each track while it downloads.
///
/// **On Android `std::env::temp_dir()` is `/data/local/tmp`**, which an app
/// cannot write: every track failed to load and came back as unavailable —
/// with a live session, so the app blamed the song.
pub fn temp_dir() -> PathBuf {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    return std::env::temp_dir();
    #[cfg(any(target_os = "android", target_os = "ios"))]
    return ROOTS
        .get()
        .map(|roots| roots.temp.clone())
        .unwrap_or_else(std::env::temp_dir);
}
