//! The core's `Host`, answered with Tauri.

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};

use star_core::host::Host;
use star_core::keycheck::KeyCheckState;
use star_core::playback::PlaybackState;
use star_core::session::SessionState;
use star_core::soloist::SoloistState;

#[derive(Clone)]
pub struct App(pub AppHandle);

/// `&host(&app)` at every call into the core.
pub fn host(app: &AppHandle) -> App {
    App(app.clone())
}

impl Host for App {
    fn emit<T: Serialize + Clone>(&self, event: &str, payload: T) {
        let _ = self.0.emit(event, payload);
    }

    fn playback(&self) -> Option<&PlaybackState> {
        self.0.try_state::<PlaybackState>().map(|state| state.inner())
    }

    fn session(&self) -> Option<&SessionState> {
        self.0.try_state::<SessionState>().map(|state| state.inner())
    }

    fn key_check(&self) -> Option<&KeyCheckState> {
        self.0.try_state::<KeyCheckState>().map(|state| state.inner())
    }

    fn soloist(&self) -> Option<&SoloistState> {
        self.0.try_state::<SoloistState>().map(|state| state.inner())
    }
}
