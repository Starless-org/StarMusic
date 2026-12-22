//! What the core needs from whoever draws the app: somewhere to send events and
//! the state that lives as long as the app does. `src-tauri` answers with an
//! `AppHandle`; the native app will answer with its own.

use serde::Serialize;

use crate::keycheck::KeyCheckState;
use crate::playback::PlaybackState;
use crate::session::SessionState;
use crate::soloist::SoloistState;

pub trait Host: Clone + Send + Sync + 'static {
    /// Tell the interface. Never fails: an interface that is gone is not news.
    fn emit<T: Serialize + Clone>(&self, event: &str, payload: T);
    fn playback(&self) -> Option<&PlaybackState>;
    fn session(&self) -> Option<&SessionState>;
    fn key_check(&self) -> Option<&KeyCheckState>;
    fn soloist(&self) -> Option<&SoloistState>;
}
