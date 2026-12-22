//! Every string the native app shows, in both languages side by side.

#[derive(Clone, Copy)]
pub struct Text {
    pub library: &'static str,
    pub liked: &'static str,
    pub loading: &'static str,
    pub empty: &'static str,
    pub nothing_playing: &'static str,
    pub play: &'static str,
    pub pause: &'static str,
    pub previous: &'static str,
    pub next: &'static str,
    pub volume: &'static str,
    pub play_now: &'static str,
    pub play_next: &'static str,
    pub queue: &'static str,
    pub signed_out: &'static str,
    pub failed: &'static str,
}

const ES: Text = Text {
    library: "Tu biblioteca",
    liked: "Canciones que te gustan",
    loading: "Cargando…",
    empty: "No hay canciones aquí",
    nothing_playing: "Nada sonando",
    play: "Reproducir",
    pause: "Pausar",
    previous: "Anterior",
    next: "Siguiente",
    volume: "Volumen",
    play_now: "Reproducir ahora",
    play_next: "Poner a continuación",
    queue: "A continuación",
    signed_out: "No hay sesión guardada. Entra primero en Star Music y vuelve a abrir esta app.",
    failed: "No se pudo completar",
};

const EN: Text = Text {
    library: "Your library",
    liked: "Liked songs",
    loading: "Loading…",
    empty: "No songs here",
    nothing_playing: "Nothing playing",
    play: "Play",
    pause: "Pause",
    previous: "Previous",
    next: "Next",
    volume: "Volume",
    play_now: "Play now",
    play_next: "Play next",
    queue: "Up next",
    signed_out: "No saved session. Sign in with Star Music first, then open this app again.",
    failed: "That did not work",
};

/// `locale` as the system gives it (`es-CL`, `en-US`). Spanish only for Spanish.
pub fn of(locale: &str) -> Text {
    if locale.to_ascii_lowercase().starts_with("es") { ES } else { EN }
}
