//! Amigos (`docs/plans/friends.md`), fases 2 y 3. **Sólo en builds de desarrollo**
//! hasta la fase 7: no hay servicio desplegado y faltan protecciones.
//!
//! Rust es dueño de la llave, del permiso y de la red. El webview pide una acción
//! y recibe una [`View`] lista para dibujar: nombres que ya pasaron la prueba, y
//! nunca una llave.
//!
//! **Antes de aceptar o de confirmar, esta app lee la prueba con su propia
//! sesión.** Lo que no pasa la prueba no se muestra con el nombre de nadie.

mod client;
mod crypto;
mod engine;
mod identity;
pub mod live;
mod vault;

use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};

use librespot_core::Session;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use tauri::{AppHandle, Manager};

use crate::consent::{self, Integration};
use identity::Identity;

/// Lo que el webview puede pedir.
#[derive(Debug, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Action {
    Overview,
    /// Crear la llave y la prueba, y registrar la cuenta.
    SetUp,
    Add { who: String },
    Cancel { username: String },
    Accept { id: String },
    Reject { id: String },
    Remove { account: String },
    Block { username: String },
    Unblock { username: String },
    /// Fijar o soltar a un amigo. Es de este equipo: no sale nada.
    Pin { account: String, on: bool },
    /// Dejar de mostrar lo que suena, sin dejar de ver a los demás.
    Hide { on: bool },
    Export,
    DeleteAccount,
}

#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct View {
    enabled: bool,
    set_up: bool,
    /// El propio, para armar el enlace que se comparte.
    username: String,
    incoming: Vec<Request>,
    /// Solicitudes y amistades que todavía no pasaron la prueba.
    unverified: usize,
    outgoing: Vec<String>,
    friends: Vec<Friend>,
    blocked: Vec<String>,
    export: Option<String>,
    hidden: bool,
    /// Lo que se sabe en vivo: si hay conexión y quién suena.
    live: live::Snapshot,
}

#[derive(Debug, Serialize)]
pub struct Request {
    id: String,
    username: String,
}

#[derive(Debug, Serialize)]
pub struct Friend {
    account: String,
    username: String,
    /// `true` mientras falta que la otra persona confirme.
    waiting: bool,
    /// Su lugar en el cielo. Se asigna una vez: la estrella no se muda.
    seat: u32,
    pinned: bool,
}

/// Una cuenta tal como la cuenta el servicio: nada de esto está comprobado.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Peer {
    account: String,
    username: String,
    public_key: String,
    proof_id: String,
}

#[derive(Debug, Deserialize)]
struct Incoming {
    id: String,
    from: Peer,
}

#[derive(Debug, Deserialize)]
struct Relation {
    #[serde(flatten)]
    peer: Peer,
    status: String,
}

#[derive(Debug, Deserialize)]
struct Outgoing {
    username: String,
}

#[derive(Debug, Deserialize)]
struct Remote {
    incoming: Vec<Incoming>,
    outgoing: Vec<Outgoing>,
    friends: Vec<Relation>,
    blocked: Vec<String>,
}

/// Lo que esta máquina recuerda de una cuenta. Nada secreto: la llave está en el
/// Administrador de credenciales.
#[derive(Debug, Default, Serialize, Deserialize)]
struct Local {
    proof_id: Option<String>,
    registered: bool,
    /// Las llaves ya comprobadas: id de cuenta → llave pública y usuario.
    pinned: BTreeMap<String, (String, String)>,
    /// El lugar de cada amigo en el cielo.
    #[serde(default)]
    seats: BTreeMap<String, u32>,
    /// Los fijados, en el orden en que forman la constelación. No es `pinned`:
    /// aquello son llaves, esto es una preferencia de la persona.
    #[serde(default)]
    close: Vec<String>,
    #[serde(default)]
    hidden: bool,
}

/// Cuántos amigos pueden formar la constelación.
const CLOSE_LIMIT: usize = 6;

impl Local {
    /// El lugar que ya tenía, o el primero libre.
    fn seat(&mut self, account: &str) -> u32 {
        if let Some(seat) = self.seats.get(account) {
            return *seat;
        }
        let seat = (0..)
            .find(|seat| !self.seats.values().any(|taken| taken == seat))
            .unwrap_or(0);
        self.seats.insert(account.to_string(), seat);
        seat
    }

    fn pin(&mut self, account: &str, on: bool) -> Result<(), String> {
        let already = self.close.iter().any(|held| held == account);
        if !on {
            self.close.retain(|held| held != account);
        } else if !already {
            if self.close.len() >= CLOSE_LIMIT {
                return Err("friends_pin_limit".to_string());
            }
            self.close.push(account.to_string());
        }
        Ok(())
    }

    /// Quien dejó de ser amigo libera su lugar y sale de la constelación.
    fn forget_strangers(&mut self, friends: &[String]) {
        self.seats.retain(|account, _| friends.contains(account));
        self.close.retain(|account| friends.contains(account));
    }
}

/// Una carpeta por cuenta: dos en la misma máquina no se mezclan.
fn account_key(username: &str) -> String {
    identity::sha256_hex(username.as_bytes())
}

fn folder(username: &str) -> Result<PathBuf, String> {
    crate::paths::data_local_dir()
        .map(|dir| {
            dir.join("Star Music")
                .join("friends")
                .join(account_key(username))
        })
        .ok_or_else(|| "friends_storage_failed".to_string())
}

fn load(username: &str) -> Local {
    folder(username)
        .ok()
        .and_then(|dir| std::fs::read(dir.join("state.json")).ok())
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

fn save(username: &str, local: &Local) -> Result<(), String> {
    let dir = folder(username)?;
    let write = || -> std::io::Result<()> {
        std::fs::create_dir_all(&dir)?;
        std::fs::write(dir.join("state.json"), serde_json::to_vec(local)?)
    };
    write().map_err(|e| {
        log::error!("amigos: no se pudo guardar el estado: {e}");
        "friends_storage_failed".to_string()
    })
}

#[derive(Debug, PartialEq)]
enum Verdict {
    Verified,
    /// Spotify contestó y la prueba no coincide.
    Rejected,
    /// No se pudo leer. No es una mentira de nadie: se vuelve a intentar.
    Unknown,
}

fn verify(session: &Session, local: &mut Local, peer: &Peer) -> Verdict {
    let key = (peer.public_key.clone(), peer.username.clone());
    if local.pinned.get(&peer.account) == Some(&key) {
        return Verdict::Verified;
    }
    match crate::spclient::playlist_owner_and_name(session, &peer.proof_id) {
        Ok((owner, name)) => {
            if identity::proves(&peer.account, &peer.username, &peer.public_key, &owner, &name) {
                local.pinned.insert(peer.account.clone(), key);
                Verdict::Verified
            } else {
                Verdict::Rejected
            }
        }
        Err(_) => Verdict::Unknown,
    }
}

fn remote(identity: &Identity) -> Result<Remote, String> {
    let value = client::send(identity, "GET", "/v1/state", None)?;
    serde_json::from_value(value).map_err(|_| "friends_refused".to_string())
}

fn post(identity: &Identity, path: &str, body: Value) -> Result<(), String> {
    client::send(identity, "POST", path, Some(body)).map(|_| ())
}

/// La llave, la prueba y el registro. Repetirlo no crea nada de más.
fn set_up(session: &Session, username: &str, local: &mut Local) -> Result<Identity, String> {
    let name = account_key(username);
    let identity = match vault::read(&name) {
        Some(identity) => identity,
        None => {
            let identity = Identity::generate();
            vault::write(&name, &identity)?;
            // Llave nueva: la prueba y lo comprobado eran de la anterior.
            *local = Local::default();
            identity
        }
    };
    let proof_id = match &local.proof_id {
        Some(id) => id.clone(),
        None => {
            // El permiso otra vez: esto escribe en la cuenta de la persona.
            if !consent::granted(Integration::Friends) {
                return Err("friends_off".to_string());
            }
            let title = identity::proof_name(username, &identity.public_key());
            let id = crate::spclient::create_playlist(session, &title)?;
            // Se anota antes de seguir: un reintento no deja otra playlist.
            local.proof_id = Some(id.clone());
            save(username, local)?;
            id
        }
    };
    crate::spclient::set_playlist_visibility(session, &proof_id, true)?;
    post(
        &identity,
        "/v1/register",
        json!({ "username": username, "proofId": proof_id }),
    )?;
    local.registered = true;
    save(username, local)?;
    Ok(identity)
}

fn overview(
    app: &AppHandle,
    session: &Session,
    username: &str,
    identity: &Identity,
    local: &mut Local,
) -> Result<View, String> {
    let state = remote(identity)?;
    let mut view = View {
        enabled: true,
        set_up: true,
        username: username.to_string(),
        outgoing: state.outgoing.into_iter().map(|o| o.username).collect(),
        blocked: state.blocked,
        ..View::default()
    };
    for request in state.incoming {
        if verify(session, local, &request.from) == Verdict::Verified {
            view.incoming.push(Request {
                id: request.id,
                username: request.from.username,
            });
        } else {
            view.unverified += 1;
        }
    }
    // Sobre lo que dice el servicio y no sobre lo comprobado: un amigo que hoy
    // no se pudo verificar conserva su lugar.
    let known: Vec<String> = state.friends.iter().map(|r| r.peer.account.clone()).collect();
    local.forget_strangers(&known);
    let mut listening = BTreeMap::new();
    for relation in state.friends {
        let peer = relation.peer;
        match verify(session, local, &peer) {
            Verdict::Verified => {
                if relation.status == "confirm" {
                    post(identity, "/v1/friends/confirm", json!({ "account": peer.account }))?;
                    view.outgoing.retain(|name| name != &peer.username);
                }
                // Sólo con la amistad cerrada y la llave comprobada.
                if relation.status != "waiting" {
                    listening.insert(peer.account.clone(), peer.public_key.clone());
                }
                view.friends.push(Friend {
                    waiting: relation.status == "waiting",
                    seat: local.seat(&peer.account),
                    pinned: local.close.contains(&peer.account),
                    account: peer.account,
                    username: peer.username,
                });
            }
            // Alguien aceptó con un nombre que no es suyo.
            Verdict::Rejected if relation.status == "confirm" => {
                post(identity, "/v1/friends/remove", json!({ "account": peer.account }))?;
            }
            _ => view.unverified += 1,
        }
    }
    save(username, local)?;
    live::ensure(
        app,
        &identity.secret(),
        folder(username).ok(),
        listening,
        local.hidden,
    );
    view.hidden = local.hidden;
    view.live = live::snapshot();
    Ok(view)
}

/// Una acción a la vez: dos en paralelo se pisarían el archivo de estado.
static TURN: Mutex<()> = Mutex::new(());

/// Bloqueante: habla con Spotify y con el servicio.
pub fn run(app: &AppHandle, session: &Session, action: Action) -> Result<View, String> {
    let _turn = TURN.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    let username = session.username();
    if !consent::granted(Integration::Friends) {
        return match action {
            Action::Overview => Ok(View {
                username,
                ..View::default()
            }),
            _ => Err("friends_off".to_string()),
        };
    }
    let mut local = load(&username);
    if matches!(action, Action::SetUp) {
        let identity = set_up(session, &username, &mut local)?;
        return overview(app, session, &username, &identity, &mut local);
    }
    let key = account_key(&username);
    let Some(identity) = vault::read(&key).filter(|_| local.registered) else {
        return match action {
            Action::Overview => Ok(View {
                enabled: true,
                username,
                ..View::default()
            }),
            _ => Err("friends_not_set_up".to_string()),
        };
    };

    match action {
        Action::Overview | Action::SetUp => {}
        Action::Add { who } => {
            let name = identity::parse_username(&who).ok_or("friends_bad_username")?;
            post(&identity, "/v1/requests", json!({ "username": name }))?;
        }
        Action::Cancel { username: name } => {
            post(&identity, "/v1/requests/cancel", json!({ "username": name }))?;
        }
        Action::Accept { id } => {
            let request = remote(&identity)?
                .incoming
                .into_iter()
                .find(|request| request.id == id)
                .ok_or("friends_not_found")?;
            // Se comprueba aquí, no se confía en lo que la pantalla mostró.
            if verify(session, &mut local, &request.from) != Verdict::Verified {
                return Err("friends_unverified".to_string());
            }
            post(&identity, "/v1/requests/accept", json!({ "id": id }))?;
        }
        Action::Reject { id } => post(&identity, "/v1/requests/reject", json!({ "id": id }))?,
        Action::Remove { account } => {
            post(&identity, "/v1/friends/remove", json!({ "account": account }))?;
            local.pinned.remove(&account);
        }
        Action::Block { username: name } => {
            post(&identity, "/v1/blocks", json!({ "username": name }))?;
            local.pinned.retain(|_, (_, user)| user != &name);
        }
        Action::Unblock { username: name } => {
            post(&identity, "/v1/blocks/remove", json!({ "username": name }))?;
        }
        Action::Pin { account, on } => local.pin(&account, on)?,
        Action::Hide { on } => {
            local.hidden = on;
            // Antes que cualquier pedido: ocultarse no espera a la red.
            live::set_hidden(on);
            save(&username, &local)?;
        }
        Action::Export => {
            let data = client::send(&identity, "GET", "/v1/export", None)?;
            let mut view = overview(app, session, &username, &identity, &mut local)?;
            view.export = serde_json::to_string_pretty(&data).ok();
            return Ok(view);
        }
        Action::DeleteAccount => {
            post(&identity, "/v1/account/delete", json!({}))?;
            live::stop();
            vault::delete(&key);
            if let Ok(dir) = folder(&username) {
                let _ = std::fs::remove_dir_all(dir);
            }
            consent::revoke(Integration::Friends);
            return Ok(View {
                username,
                ..View::default()
            });
        }
    }
    save(&username, &local)?;
    overview(app, session, &username, &identity, &mut local)
}

static WAKING: AtomicBool = AtomicBool::new(false);

/// Volver a mirar quiénes son los amigos, aparte y sin pantalla: así se abre la
/// conexión al empezar a sonar música, y se comprueba a quien llega.
pub fn wake(app: AppHandle) {
    if WAKING.swap(true, Ordering::SeqCst) {
        return;
    }
    let spawned = std::thread::Builder::new()
        .name("friends-wake".to_string())
        .spawn(move || {
            if let Ok(session) = app.state::<crate::SessionState>().ready()
                && let Err(code) = run(&app, &session, Action::Overview)
            {
                log::debug!("amigos: no se pudo mirar la lista ({code})");
            }
            WAKING.store(false, Ordering::SeqCst);
        });
    if spawned.is_err() {
        WAKING.store(false, Ordering::SeqCst);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn two_accounts_on_one_machine_do_not_share_a_folder_or_a_key() {
        assert_ne!(account_key("ana"), account_key("leo"));
    }

    #[test]
    fn a_star_keeps_its_seat_and_a_new_one_takes_the_free_one() {
        let mut local = Local::default();
        assert_eq!((local.seat("a"), local.seat("b"), local.seat("c")), (0, 1, 2));
        local.forget_strangers(&["a".to_string(), "c".to_string()]);
        assert_eq!(local.seat("c"), 2);
        assert_eq!(local.seat("d"), 1);
    }

    #[test]
    fn the_constellation_holds_six_and_forgets_who_left() {
        let mut local = Local::default();
        for name in ["a", "b", "c", "d", "e", "f"] {
            local.pin(name, true).expect("hay lugar");
        }
        local.pin("a", true).expect("repetir no ocupa otro lugar");
        assert_eq!(local.pin("g", true), Err("friends_pin_limit".to_string()));
        local.pin("a", false).expect("soltar");
        local.forget_strangers(&["b".to_string()]);
        assert_eq!(local.close, vec!["b".to_string()]);
    }

    #[test]
    fn the_service_state_is_read() {
        let state: Remote = serde_json::from_value(json!({
            "account": "x",
            "incoming": [{"id": "r", "createdAt": 1, "from":
                {"account": "a", "username": "leo", "publicKey": "k", "proofId": "p"}}],
            "outgoing": [{"username": "eva", "createdAt": 1}],
            "friends": [{"account": "b", "username": "mia", "publicKey": "k", "proofId": "p",
                "since": 1, "status": "waiting"}],
            "blocked": ["bob"]
        }))
        .expect("estado");
        assert_eq!(state.incoming[0].from.username, "leo");
        assert_eq!(state.friends[0].peer.username, "mia");
        assert_eq!(state.friends[0].status, "waiting");
    }
}
