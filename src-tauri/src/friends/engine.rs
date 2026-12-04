//! Lo que se manda y lo que se cree de lo que llega, sin red: entra lo que dijo
//! el servicio, salen tramas. [`super::live`] pone el socket.
//!
//! **Cada amigo conectado tiene que ver lo mismo que se oye**, y eso se decide
//! comparando con lo último que se le mandó. Así una canción nueva, un
//! «ocultarme» y un amigo que recién llega son el mismo caso.

use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use super::crypto::{self, Crypto, Signed};
use super::identity::Identity;

/// Cada cuánto se repite lo que no cambió.
const REPEAT_MS: u64 = 4 * 60 * 1000;
/// Cuánto se cree en una noticia sin que se repita.
const STALE_MS: u64 = 10 * 60 * 1000;
/// Entre dos intentos de abrir o rehacer una sesión con la misma persona.
const RETRY_MS: u64 = 60 * 1000;
const TEXT_MAX: usize = 120;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Song {
    pub title: String,
    pub artist: String,
}

impl Song {
    /// Recortada: lo que llega de fuera no decide cuánto ocupa.
    pub fn new(title: &str, artist: &str) -> Option<Self> {
        let cut = |text: &str| text.trim().chars().take(TEXT_MAX).collect::<String>();
        let title = cut(title);
        (!title.is_empty()).then(|| Self {
            title,
            artist: cut(artist),
        })
    }
}

#[derive(Debug, Serialize, Deserialize)]
struct Note {
    at: u64,
    song: Option<Song>,
}

struct Heard {
    song: Song,
    at: u64,
}

#[derive(Default)]
pub struct Engine {
    me: String,
    /// Amigos comprobados: cuenta → llave pública de la cuenta.
    peers: BTreeMap<String, String>,
    online: BTreeSet<String>,
    sent: BTreeMap<String, (Option<Song>, u64)>,
    heard: BTreeMap<String, Heard>,
    /// La hora de la última noticia creída de cada uno: una vieja no vuelve.
    seen: BTreeMap<String, u64>,
    tried: BTreeMap<String, u64>,
}

impl Engine {
    pub fn new(me: String) -> Self {
        Self {
            me,
            ..Self::default()
        }
    }

    /// Quien salió de la lista pierde en el acto lo que se sabía de él.
    pub fn set_peers(&mut self, crypto: &mut Crypto, peers: &BTreeMap<String, String>) {
        let gone: Vec<String> = self
            .peers
            .keys()
            .filter(|peer| !peers.contains_key(*peer))
            .cloned()
            .collect();
        for peer in gone {
            self.leave(&peer);
            crypto.forget(&peer);
        }
        self.peers = peers.clone();
    }

    fn leave(&mut self, peer: &str) {
        self.online.remove(peer);
        self.sent.remove(peer);
        self.heard.remove(peer);
    }

    /// Se cayó la conexión: nadie está y nada brilla.
    pub fn disconnected(&mut self) {
        self.online.clear();
        self.sent.clear();
        self.heard.clear();
        self.tried.clear();
    }

    pub fn songs(&self) -> BTreeMap<String, Song> {
        self.heard
            .iter()
            .map(|(peer, heard)| (peer.clone(), heard.song.clone()))
            .collect()
    }

    fn due(&mut self, peer: &str, now: u64) -> bool {
        match self.tried.get(peer) {
            Some(last) if now.saturating_sub(*last) < RETRY_MS => false,
            _ => {
                self.tried.insert(peer.to_string(), now);
                true
            }
        }
    }

    /// Los amigos conectados con los que toca pedir una llave y abrir sesión,
    /// con la llave pública de su cuenta.
    pub fn to_open(&mut self, crypto: &Crypto, now: u64) -> Vec<(String, String)> {
        let waiting: Vec<(String, String)> = self
            .online
            .iter()
            .filter(|peer| crypto::opens(&self.me, peer) && !crypto.has_session(peer))
            .filter_map(|peer| Some((peer.clone(), self.peers.get(peer)?.clone())))
            .collect();
        waiting
            .into_iter()
            .filter(|(peer, _)| self.due(peer, now))
            .collect()
    }

    /// Las tramas que faltan para que todos vean `mine`. Oculto, quien llama
    /// pasa `None`, lo mismo que con la música en pausa: el otro no puede
    /// distinguirlo.
    pub fn outgoing(
        &mut self,
        identity: &Identity,
        crypto: &mut Crypto,
        mine: Option<&Song>,
        now: u64,
    ) -> Vec<Value> {
        self.heard
            .retain(|_, heard| now.saturating_sub(heard.at) < STALE_MS);
        let mut frames = Vec::new();
        for peer in self.online.clone() {
            let current = self.sent.get(&peer).is_some_and(|(song, at)| {
                song.as_ref() == mine && now.saturating_sub(*at) < REPEAT_MS
            });
            if current || !crypto.has_session(&peer) {
                continue;
            }
            let note = Note {
                at: now,
                song: mine.cloned(),
            };
            let Ok(plain) = serde_json::to_string(&note) else {
                continue;
            };
            if let Some(frame) = crypto.encrypt(identity, &peer, &plain) {
                self.sent.insert(peer, (mine.cloned(), now));
                frames.push(frame);
            }
        }
        frames
    }

    /// Lo que dijo el servicio. Devuelve lo que haya que contestar, y si habló de
    /// alguien que esta app todavía no comprobó.
    pub fn incoming(
        &mut self,
        crypto: &mut Crypto,
        message: &Value,
        now: u64,
    ) -> (Vec<Value>, bool) {
        let kind = message["type"].as_str().unwrap_or_default();
        let name = if matches!(kind, "online" | "offline") {
            "account"
        } else {
            "from"
        };
        let Some(peer) = message[name].as_str().map(str::to_string) else {
            return (Vec::new(), false);
        };
        let Some(account_key) = self.peers.get(&peer).cloned() else {
            return (Vec::new(), kind == "online");
        };
        match kind {
            "online" => {
                // Una conexión nueva no recuerda nada de lo que se le mandó.
                self.sent.remove(&peer);
                self.tried.remove(&peer);
                self.online.insert(peer);
            }
            "offline" => self.leave(&peer),
            "reset" => {
                crypto.forget(&peer);
                self.sent.remove(&peer);
            }
            "message" => {
                self.online.insert(peer.clone());
                let introduced: Option<Signed> =
                    serde_json::from_value(message["identity"].clone()).ok();
                let had = crypto.has_session(&peer);
                let plain = crypto.decrypt(
                    &peer,
                    &account_key,
                    message["kind"].as_u64().unwrap_or(u64::MAX),
                    message["data"].as_str().unwrap_or_default(),
                    introduced.as_ref(),
                );
                let Some(plain) = plain else {
                    // La sesión de un lado ya no sirve: se pide empezar otra.
                    if !self.due(&peer, now) {
                        return (Vec::new(), false);
                    }
                    if crypto::opens(&self.me, &peer) {
                        crypto.forget(&peer);
                        self.tried.remove(&peer);
                    }
                    return (vec![json!({ "type": "reset", "to": peer })], false);
                };
                // Recién ahora se le puede contestar: que sepa lo de aquí.
                if !had {
                    self.sent.remove(&peer);
                }
                self.believe(&peer, &plain, now);
            }
            _ => {}
        }
        (Vec::new(), false)
    }

    fn believe(&mut self, peer: &str, plain: &str, now: u64) {
        let Ok(note) = serde_json::from_str::<Note>(plain) else {
            return;
        };
        if note.at.abs_diff(now) > STALE_MS || self.seen.get(peer).is_some_and(|at| note.at < *at) {
            return;
        }
        self.seen.insert(peer.to_string(), note.at);
        match note
            .song
            .and_then(|song| Song::new(&song.title, &song.artist))
        {
            Some(song) => {
                self.heard.insert(peer.to_string(), Heard { song, at: now });
            }
            None => {
                self.heard.remove(peer);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const NOW: u64 = 1_800_000_000_000;

    struct App {
        identity: Identity,
        crypto: Crypto,
        engine: Engine,
    }

    impl App {
        fn new() -> Self {
            let identity = Identity::generate();
            let crypto = Crypto::open(&identity, None);
            let engine = Engine::new(identity.account());
            Self {
                identity,
                crypto,
                engine,
            }
        }

        fn id(&self) -> String {
            self.identity.account()
        }

        fn out(&mut self, song: Option<&Song>, now: u64) -> Vec<Value> {
            self.engine
                .outgoing(&self.identity, &mut self.crypto, song, now)
        }

        fn hears(&mut self, message: Value, now: u64) -> Vec<Value> {
            self.engine.incoming(&mut self.crypto, &message, now).0
        }

        fn knows(&mut self, other: &App) {
            let peers = BTreeMap::from([(other.id(), other.identity.public_key())]);
            self.engine.set_peers(&mut self.crypto, &peers);
        }
    }

    /// Dos apps que se aceptaron y se conectan; la primera es la que abre.
    fn pair() -> (App, App) {
        let (mut a, mut b) = (App::new(), App::new());
        if !crypto::opens(&a.id(), &b.id()) {
            std::mem::swap(&mut a, &mut b);
        }
        a.knows(&b);
        b.knows(&a);
        let (ida, idb) = (a.id(), b.id());
        a.hears(json!({"type": "online", "account": idb}), NOW);
        b.hears(json!({"type": "online", "account": ida}), NOW);
        (a, b)
    }

    /// El servicio, en una línea: cambia el destinatario por el remitente.
    fn deliver(to: &mut App, from: &str, frames: &[Value], now: u64) -> Vec<Value> {
        frames
            .iter()
            .flat_map(|frame| {
                let mut message = frame.clone();
                message["from"] = json!(from);
                if message["type"] == "send" {
                    message["type"] = json!("message");
                }
                to.hears(message, now)
            })
            .collect()
    }

    fn open(a: &mut App, b: &mut App, now: u64) {
        let bundle = b.crypto.bundle(&b.identity, 1);
        b.crypto.published();
        let claimed = json!({"identity": bundle["identity"], "oneTime": bundle["oneTime"][0]});
        for (peer, key) in a.engine.to_open(&a.crypto, now) {
            a.crypto
                .start(&peer, &key, &claimed)
                .expect("llaves firmadas");
        }
    }

    fn song(title: &str) -> Song {
        Song::new(title, "Alguien").expect("título")
    }

    /// `a` dice lo que suena y `b` lo recibe.
    fn play(a: &mut App, b: &mut App, title: Option<&str>, now: u64) -> Vec<Value> {
        let title = title.map(song);
        let frames = a.out(title.as_ref(), now);
        let from = a.id();
        deliver(b, &from, &frames, now);
        frames
    }

    #[test]
    fn two_friends_see_what_the_other_plays_and_nothing_readable_travels() {
        let (mut a, mut b) = pair();
        assert!(b.engine.to_open(&b.crypto, NOW).is_empty());
        open(&mut a, &mut b, NOW);
        let frames = play(&mut a, &mut b, Some("Marea baja"), NOW);
        assert!(!frames[0].to_string().contains("Marea"));
        assert_eq!(b.engine.songs()[&a.id()], song("Marea baja"));
        play(&mut b, &mut a, Some("Ruta 5"), NOW);
        assert_eq!(a.engine.songs()[&b.id()], song("Ruta 5"));
        // Nada nuevo, nada sale.
        assert!(a.out(Some(&song("Marea baja")), NOW + 1).is_empty());
    }

    #[test]
    fn hiding_puts_the_star_out_at_once() {
        let (mut a, mut b) = pair();
        open(&mut a, &mut b, NOW);
        play(&mut a, &mut b, Some("Marea baja"), NOW);
        play(&mut a, &mut b, None, NOW + 1);
        assert!(b.engine.songs().is_empty());
    }

    #[test]
    fn a_removed_friend_gets_nothing_and_keeps_nothing() {
        let (mut a, mut b) = pair();
        open(&mut a, &mut b, NOW);
        play(&mut a, &mut b, Some("Marea baja"), NOW);
        b.engine.set_peers(&mut b.crypto, &BTreeMap::new());
        assert!(b.engine.songs().is_empty());
        assert!(b.out(Some(&song("Ruta 5")), NOW).is_empty());
        assert!(!b.crypto.has_session(&a.id()));
    }

    #[test]
    fn a_message_sent_again_changes_nothing() {
        let (mut a, mut b) = pair();
        open(&mut a, &mut b, NOW);
        let first = play(&mut a, &mut b, Some("Marea baja"), NOW);
        play(&mut a, &mut b, None, NOW + 1);
        deliver(&mut b, &a.id(), &first, NOW + 2);
        assert!(b.engine.songs().is_empty());
    }

    #[test]
    fn news_nobody_repeats_goes_out() {
        let (mut a, mut b) = pair();
        open(&mut a, &mut b, NOW);
        play(&mut a, &mut b, Some("Marea baja"), NOW);
        b.out(None, NOW + STALE_MS);
        assert!(b.engine.songs().is_empty());
    }

    #[test]
    fn a_side_that_lost_its_sessions_gets_a_new_one() {
        let (mut a, mut b) = pair();
        open(&mut a, &mut b, NOW);
        play(&mut a, &mut b, Some("Marea baja"), NOW);
        play(&mut b, &mut a, None, NOW);
        b.crypto = Crypto::open(&b.identity, None);
        let frames = a.out(Some(&song("Ruta 5")), NOW + 1);
        let reset = deliver(&mut b, &a.id(), &frames, NOW + 1);
        deliver(&mut a, &b.id(), &reset, NOW + 2);
        let later = NOW + RETRY_MS * 2;
        open(&mut a, &mut b, later);
        play(&mut a, &mut b, Some("Ruta 5"), later);
        assert_eq!(b.engine.songs()[&a.id()], song("Ruta 5"));
    }

    #[test]
    fn keys_the_account_did_not_sign_are_refused() {
        let (mut a, mut b) = pair();
        let mut other = App::new();
        let forged = other.crypto.bundle(&other.identity, 1);
        let claimed = json!({"identity": forged["identity"], "oneTime": forged["oneTime"][0]});
        let key = b.identity.public_key();
        assert!(a.crypto.start(&b.id(), &key, &claimed).is_none());
        let own = b.crypto.bundle(&b.identity, 1);
        let swapped = json!({"identity": own["identity"], "oneTime": forged["oneTime"][0]});
        assert!(a.crypto.start(&b.id(), &key, &swapped).is_none());
    }

    #[test]
    fn sessions_survive_a_restart_and_only_their_account_opens_them() {
        let dir = std::env::temp_dir().join(format!("sm-friends-{}", rand::random::<u64>()));
        let path = dir.join("crypto.json");
        let (mut a, mut b) = pair();
        a.crypto = Crypto::open(&a.identity, Some(path.clone()));
        open(&mut a, &mut b, NOW);
        let again = Crypto::open(&a.identity, Some(path.clone()));
        assert!(again.has_session(&b.id()));
        assert!(!Crypto::open(&b.identity, Some(path)).has_session(&b.id()));
        let _ = std::fs::remove_dir_all(dir);
    }
}
