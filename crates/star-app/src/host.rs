//! The core's `Host` for the native window: an event is a reason to draw again,
//! and the frame reads the state itself.

use std::sync::Arc;

use eframe::egui;
use serde::Serialize;
use star_core::host::Host;
use star_core::keycheck::KeyCheckState;
use star_core::playback::PlaybackState;
use star_core::session::SessionState;
use star_core::soloist::SoloistState;

#[derive(Default)]
pub struct State {
    pub playback: PlaybackState,
    pub session: SessionState,
    pub keys: KeyCheckState,
    pub soloist: SoloistState,
}

#[derive(Clone)]
pub struct Native {
    pub state: Arc<State>,
    ctx: egui::Context,
}

impl Native {
    pub fn new(ctx: egui::Context) -> Self {
        Self { state: Arc::default(), ctx }
    }

    pub fn repaint(&self) {
        self.ctx.request_repaint();
    }
}

impl Host for Native {
    fn emit<T: Serialize + Clone>(&self, event: &str, _payload: T) {
        // The beat arrives thirty times a second and nothing here draws it.
        if event != "player://beat" {
            self.repaint();
        }
    }

    fn playback(&self) -> Option<&PlaybackState> {
        Some(&self.state.playback)
    }

    fn session(&self) -> Option<&SessionState> {
        Some(&self.state.session)
    }

    fn key_check(&self) -> Option<&KeyCheckState> {
        Some(&self.state.keys)
    }

    fn soloist(&self) -> Option<&SoloistState> {
        Some(&self.state.soloist)
    }
}
