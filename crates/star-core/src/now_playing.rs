//! What is playing, as the interface reports it. The media card, the tray and
//! Discord all read this one shape.

use serde::Deserialize;

/// What the card shows. `None` from the frontend means nothing is loaded.
#[derive(Debug, Clone, Deserialize)]
pub struct NowPlaying {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub artwork: Option<String>,
    pub playing: bool,
    /// Loading is an intermediate state during a seek, not a new Discord
    /// activity. Older frontend payloads omit it and keep their old behaviour.
    #[serde(default)]
    pub loading: bool,
    /// Where the song is, as heard, and how long it lasts as shown. The
    /// webview has sent both all along for the phone's lock screen; Windows'
    /// card does not use them, Discord's progress bar does (`discord.rs`).
    /// Numbers from JavaScript, so `f64`; zero when absent, which is "no bar".
    #[serde(default, rename = "positionMs")]
    pub position_ms: f64,
    #[serde(default, rename = "durationMs")]
    pub duration_ms: f64,
}
