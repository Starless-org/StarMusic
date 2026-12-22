//! What the window asks of the core. Everything that waits runs off the UI
//! thread and comes back as a message.

use std::sync::mpsc::Sender;

use star_core::host::Host;
use star_core::models::{Playlist, Track};
use star_core::{auth, playback, runtime, spclient};

use crate::host::Native;

/// Which list the middle of the window shows.
#[derive(Clone, PartialEq)]
pub enum Source {
    Liked,
    Playlist(String),
}

pub enum Message {
    SignedOut,
    Playlists(Vec<Playlist>),
    Tracks(Source, Vec<Track>),
    Failed(String),
}

/// Restore the saved session, as the Tauri app does at launch, and read the
/// library.
pub fn start(host: &Native, tx: Sender<Message>) {
    let host = host.clone();
    runtime::spawn_blocking(move || {
        let session = auth::open_cache().ok().and_then(|cache| auth::cached_session(&cache));
        let Some(session) = session else {
            let _ = tx.send(Message::SignedOut);
            host.repaint();
            return;
        };
        playback::warm_audio_device(&host, session.clone());
        if let Ok(mut slot) = host.state.session.0.lock() {
            *slot = Some(session);
        }
        match host.state.session.ready().and_then(|s| spclient::playlists(&s)) {
            Ok(list) => drop(tx.send(Message::Playlists(list))),
            Err(code) => drop(tx.send(Message::Failed(code))),
        }
        host.repaint();
    });
}

pub fn load(host: &Native, tx: Sender<Message>, source: Source) {
    let host = host.clone();
    runtime::spawn_blocking(move || {
        let tracks = host.state.session.ready().and_then(|session| match &source {
            Source::Liked => spclient::liked_tracks(&session),
            Source::Playlist(id) => spclient::playlist_tracks(&session, id),
        });
        let _ = tx.send(match tracks {
            Ok(tracks) => Message::Tracks(source, tracks),
            Err(code) => Message::Failed(code),
        });
        host.repaint();
    });
}

/// The same path as the `play_track` command of the Tauri app.
pub fn play(host: &Native, tx: Sender<Message>, track_id: String, duration_ms: u32) {
    let host = host.clone();
    runtime::spawn_blocking(move || {
        let done = host.state.session.ready().and_then(|session| {
            if session.is_invalid() {
                return playback::reconnect_and_play(&host, &track_id, duration_ms);
            }
            playback::ensure_player(&host, &session);
            playback::play(&host.state.playback, &track_id, 0, duration_ms)
        });
        if let Err(code) = done {
            let _ = tx.send(Message::Failed(code));
        }
        host.repaint();
    });
}

pub fn toggle(host: &Native) {
    let host_owned = host.clone();
    runtime::spawn_blocking(move || {
        if let Some(state) = host_owned.playback()
            && let Err(code) = playback::toggle(&host_owned, state)
        {
            log::warn!("no se pudo pausar o seguir: {code}");
        }
    });
}
