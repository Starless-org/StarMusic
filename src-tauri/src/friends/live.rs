//! La conexión mientras dos amigos escuchan: un socket, un hilo y nada guardado.
//!
//! **Nada corre sin permiso.** El hilo lo pregunta en cada vuelta, y además
//! quien revoca, cierra sesión o borra la cuenta llama a [`stop`]. Al cerrarse
//! el socket el servicio avisa a los amigos, así que la estrella se apaga del
//! otro lado en el acto.
//!
//! **No hay trabajo al arrancar.** El hilo empieza cuando se abre Amigos o
//! cuando suena la primera canción con permiso.

use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use serde_json::{Value, json};
use tauri::{AppHandle, Emitter};

use super::client::{self, Quiet, Socket};
use super::crypto::{BATCH, Crypto};
use super::engine::{Engine, Song};
use super::identity::Identity;
use crate::consent::{self, Integration};

const TURN: Duration = Duration::from_millis(200);
const PING: Duration = Duration::from_secs(30);
const SILENCE: Duration = Duration::from_secs(90);
const KEYS: Duration = Duration::from_secs(10 * 60);
const REFRESH: Duration = Duration::from_secs(30);
const SLOWEST: u64 = 60;
const EVENT: &str = "friends://live";

/// Lo que la pantalla puede saber: si hay conexión y quién suena.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
pub struct Snapshot {
    pub connected: bool,
    pub songs: BTreeMap<String, Song>,
}

#[derive(Default)]
struct Shared {
    peers: BTreeMap<String, String>,
    hidden: bool,
    snapshot: Snapshot,
}

struct Link {
    account: String,
    shared: Arc<Mutex<Shared>>,
    stop: Arc<AtomicBool>,
}

static LINK: Mutex<Option<Link>> = Mutex::new(None);
/// Lo que suena aquí. Se anota siempre y no sale sin un enlace abierto.
static MINE: Mutex<Option<Song>> = Mutex::new(None);

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or_default()
}

/// Lo mismo que muestra la tarjeta de medios de Windows, también con Soloist.
/// En pausa no suena nada; cargar es un paso intermedio y no dice nada.
pub fn playing(app: &AppHandle, now: Option<&crate::media_keys::NowPlaying>) {
    if now.is_some_and(|now| now.loading) {
        return;
    }
    let song = now
        .filter(|now| now.playing)
        .and_then(|now| Song::new(&now.title, &now.artist));
    let started = {
        let mut mine = lock(&MINE);
        let started = song.is_some() && *mine != song;
        *mine = song;
        started
    };
    if started && !running() && consent::granted(Integration::Friends) {
        super::wake(app.clone());
    }
}

fn running() -> bool {
    lock(&LINK)
        .as_ref()
        .is_some_and(|link| !link.stop.load(Ordering::SeqCst))
}

/// Dejar la conexión como dicen los amigos comprobados: abrirla si no está.
pub fn ensure(
    app: &AppHandle,
    secret: &str,
    folder: Option<PathBuf>,
    peers: BTreeMap<String, String>,
    hidden: bool,
) {
    let Some(identity) = Identity::from_secret(secret) else {
        return;
    };
    let account = identity.account();
    let mut link = lock(&LINK);
    if let Some(current) = link.as_ref()
        && current.account == account
        && !current.stop.load(Ordering::SeqCst)
    {
        let mut shared = lock(&current.shared);
        shared.peers = peers;
        shared.hidden = hidden;
        return;
    }
    if let Some(old) = link.take() {
        old.stop.store(true, Ordering::SeqCst);
    }
    let shared = Arc::new(Mutex::new(Shared {
        peers,
        hidden,
        snapshot: Snapshot::default(),
    }));
    let stop = Arc::new(AtomicBool::new(false));
    let worker = Worker {
        app: app.clone(),
        crypto: Crypto::open(&identity, folder.map(|dir| dir.join("crypto.json"))),
        engine: Engine::new(account.clone()),
        identity,
        shared: shared.clone(),
        stop: stop.clone(),
        refreshed: None,
    };
    let spawned = std::thread::Builder::new()
        .name("friends-live".to_string())
        .spawn(move || worker.run());
    match spawned {
        Ok(_) => {
            *link = Some(Link {
                account,
                shared,
                stop,
            });
        }
        Err(e) => log::warn!("amigos: no se pudo abrir la conexión: {e}"),
    }
}

/// Ocultarse no espera a la red: el hilo manda «nada» en la vuelta siguiente.
pub fn set_hidden(hidden: bool) {
    if let Some(link) = lock(&LINK).as_ref() {
        lock(&link.shared).hidden = hidden;
    }
}

pub fn stop() {
    if let Some(link) = lock(&LINK).take() {
        link.stop.store(true, Ordering::SeqCst);
    }
}

pub fn snapshot() -> Snapshot {
    lock(&LINK)
        .as_ref()
        .map(|link| lock(&link.shared).snapshot.clone())
        .unwrap_or_default()
}

struct Worker {
    app: AppHandle,
    identity: Identity,
    crypto: Crypto,
    engine: Engine,
    shared: Arc<Mutex<Shared>>,
    stop: Arc<AtomicBool>,
    refreshed: Option<Instant>,
}

impl Worker {
    fn wanted(&self) -> bool {
        !self.stop.load(Ordering::SeqCst) && consent::granted(Integration::Friends)
    }

    fn run(mut self) {
        let mut wait = 1;
        while self.wanted() {
            match client::open_live(&self.identity) {
                Ok(socket) => {
                    log::info!("amigos: conectado");
                    let started = Instant::now();
                    self.serve(socket);
                    log::info!("amigos: sin conexión");
                    if started.elapsed() > Duration::from_secs(60) {
                        wait = 1;
                    }
                }
                Err(code) => log::debug!("amigos: no se pudo conectar ({code})"),
            }
            self.engine.disconnected();
            self.publish(false);
            // Con variación: muchas apps no vuelven en el mismo instante.
            let pause = Duration::from_millis(wait * 1000 + rand::random::<u64>() % 1000);
            let until = Instant::now() + pause;
            while self.wanted() && Instant::now() < until {
                std::thread::sleep(TURN);
            }
            wait = (wait * 2).min(SLOWEST);
        }
        self.engine.disconnected();
        self.publish(false);
        // Salió por el permiso: el enlace queda dado por muerto y se puede abrir
        // otro.
        self.stop.store(true, Ordering::SeqCst);
    }

    fn serve(&mut self, mut socket: Socket) {
        let mut pinged = Instant::now();
        let mut heard = Instant::now();
        let mut keys: Option<Instant> = None;
        while self.wanted() && heard.elapsed() < SILENCE {
            if keys.is_none_or(|at| at.elapsed() >= KEYS) {
                keys = Some(Instant::now());
                self.top_up();
            }
            let (peers, hidden) = {
                let shared = lock(&self.shared);
                (shared.peers.clone(), shared.hidden)
            };
            self.engine.set_peers(&mut self.crypto, &peers);
            for (peer, account_key) in self.engine.to_open(&self.crypto, now_ms()) {
                let claimed = client::send(
                    &self.identity,
                    "POST",
                    "/v1/keys/claim",
                    Some(json!({ "account": peer })),
                );
                if let Ok(claimed) = claimed
                    && self.crypto.start(&peer, &account_key, &claimed).is_none()
                {
                    log::warn!("amigos: llaves de un amigo sin firma válida");
                }
            }
            let mine = if hidden { None } else { lock(&MINE).clone() };
            let frames =
                self.engine
                    .outgoing(&self.identity, &mut self.crypto, mine.as_ref(), now_ms());
            if frames
                .iter()
                .any(|frame| client::frame(&mut socket, frame).is_err())
            {
                break;
            }
            if pinged.elapsed() >= PING {
                pinged = Instant::now();
                if client::ping(&mut socket).is_err() {
                    break;
                }
            }
            match client::read(&mut socket) {
                Ok(Some(message)) => {
                    heard = Instant::now();
                    if !self.take(&mut socket, &message) {
                        break;
                    }
                }
                Ok(None) => {}
                Err(Quiet::Alive) => heard = Instant::now(),
                Err(Quiet::Closed) => break,
            }
            self.publish(true);
        }
        let _ = socket.close(None);
        let _ = socket.flush();
    }

    fn take(&mut self, socket: &mut Socket, message: &Value) -> bool {
        let (replies, stranger) = self.engine.incoming(&mut self.crypto, message, now_ms());
        // Alguien que el servicio da por amigo y esta app no comprobó todavía.
        if stranger && self.refreshed.is_none_or(|at| at.elapsed() >= REFRESH) {
            self.refreshed = Some(Instant::now());
            super::wake(self.app.clone());
        }
        replies
            .iter()
            .all(|reply| client::frame(socket, reply).is_ok())
    }

    /// La llave de identidad y las de un solo uso que falten en el servicio.
    fn top_up(&mut self) {
        let Ok(state) = client::send(&self.identity, "GET", "/v1/state", None) else {
            return;
        };
        let held = state["oneTimeKeys"].as_u64().unwrap_or_default() as usize;
        let bundle = self
            .crypto
            .bundle(&self.identity, BATCH.saturating_sub(held));
        if client::send(&self.identity, "POST", "/v1/keys", Some(bundle)).is_ok() {
            self.crypto.published();
        }
    }

    fn publish(&mut self, connected: bool) {
        // Un hilo reemplazado o detenido no pinta nada nuevo: sólo apaga.
        let snapshot = if self.stop.load(Ordering::SeqCst) {
            Snapshot::default()
        } else {
            Snapshot {
                connected,
                songs: self.engine.songs(),
            }
        };
        {
            let mut shared = lock(&self.shared);
            if shared.snapshot == snapshot {
                return;
            }
            shared.snapshot = snapshot.clone();
        }
        // Y no apaga lo que otro hilo ya está mostrando.
        let replaced = self.stop.load(Ordering::SeqCst) && lock(&LINK).is_some();
        if !replaced {
            let _ = self.app.emit(EVENT, snapshot);
        }
    }
}
