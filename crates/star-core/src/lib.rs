//! The part of Star Music that has no interface: no Tauri, no webview. The app
//! of today (`src-tauri`) and the native one (`docs/plans/native-ui.md`) sit on
//! top of it.

pub mod auth;
pub mod beat;
pub mod consent;
pub mod crossfade;
pub mod discord;
pub mod equalizer;
pub mod history;
pub mod home_layout;
pub mod library_organisation;
pub mod logging;
pub mod models;
pub mod now_playing;
pub mod paths;
pub mod report;
pub mod settings;
pub mod spclient;
pub mod version;
pub mod voice;
