//! El cifrado de lo que se escucha: Olm, con `vodozemac`. Nada propio
//! (`docs/friends.md`, sección 4).
//!
//! **Cada llave que Olm publica va firmada con la llave de la cuenta**, la que
//! la app del amigo ya comprobó en Spotify. El servicio las reparte y no puede
//! cambiarlas sin que se note.
//!
//! **Abre la sesión uno solo**, el de id de cuenta menor ([`opens`]). Si los dos
//! la abrieran a la vez, cada uno tendría una distinta.

use std::collections::BTreeMap;
use std::path::PathBuf;

use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD as B64;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use vodozemac::Curve25519PublicKey;
use vodozemac::olm::{Account, AccountPickle, OlmMessage, Session, SessionConfig, SessionPickle};

use super::identity::{self, Identity};

const SIGNED: &str = "star-music-friends-olm/1";
const PICKLE: &str = "star-music-friends-pickle/1";

/// Cuántas llaves de un solo uso se dejan en el servicio. Más no caben en un
/// pedido.
pub const BATCH: usize = 8;

pub fn opens(mine: &str, theirs: &str) -> bool {
    mine < theirs
}

/// Una llave de Olm y la firma de la cuenta sobre ella.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Signed {
    pub key: String,
    pub signature: String,
}

fn text(kind: &str, key: &str) -> String {
    format!("{SIGNED}\n{kind}\n{key}")
}

fn sign(identity: &Identity, kind: &str, key: Curve25519PublicKey) -> Signed {
    let key = B64.encode(key.as_bytes());
    let signature = identity.sign_text(&text(kind, &key));
    Signed { key, signature }
}

/// La llave, sólo si la cuenta que se comprobó la firmó para ese uso.
fn checked(account_key: &str, kind: &str, signed: &Signed) -> Option<Curve25519PublicKey> {
    if !identity::verify_text(account_key, &text(kind, &signed.key), &signed.signature) {
        return None;
    }
    let bytes: [u8; 32] = B64.decode(&signed.key).ok()?.try_into().ok()?;
    Some(Curve25519PublicKey::from_bytes(bytes))
}

/// Lo que se guarda: cifrado con una llave que sale de la de la cuenta, que está
/// en el Administrador de credenciales.
#[derive(Serialize, Deserialize)]
struct Stored {
    account: String,
    sessions: BTreeMap<String, String>,
}

pub struct Crypto {
    account: Account,
    sessions: BTreeMap<String, Session>,
    key: [u8; 32],
    path: Option<PathBuf>,
}

impl Crypto {
    /// Lo guardado, o uno nuevo si no hay o ya no se puede abrir: los amigos
    /// rehacen la sesión solos.
    pub fn open(identity: &Identity, path: Option<PathBuf>) -> Self {
        let key: [u8; 32] =
            Sha256::digest(format!("{PICKLE}\n{}", identity.secret()).as_bytes()).into();
        let stored: Option<Stored> = path
            .as_ref()
            .and_then(|path| std::fs::read(path).ok())
            .and_then(|bytes| serde_json::from_slice(&bytes).ok());
        let loaded = stored.and_then(|stored| {
            let pickle = AccountPickle::from_encrypted(&stored.account, &key).ok()?;
            let sessions = stored
                .sessions
                .into_iter()
                .filter_map(|(peer, text)| {
                    let pickle = SessionPickle::from_encrypted(&text, &key).ok()?;
                    Some((peer, Session::from_pickle(pickle)))
                })
                .collect();
            Some((Account::from_pickle(pickle), sessions))
        });
        let (account, sessions) = loaded.unwrap_or_else(|| (Account::new(), BTreeMap::new()));
        Self {
            account,
            sessions,
            key,
            path,
        }
    }

    fn save(&self) {
        let Some(path) = &self.path else {
            return;
        };
        let stored = Stored {
            account: self.account.pickle().encrypt(&self.key),
            sessions: self
                .sessions
                .iter()
                .map(|(peer, session)| (peer.clone(), session.pickle().encrypt(&self.key)))
                .collect(),
        };
        let write = || -> std::io::Result<()> {
            if let Some(dir) = path.parent() {
                std::fs::create_dir_all(dir)?;
            }
            std::fs::write(path, serde_json::to_vec(&stored)?)
        };
        if let Err(e) = write() {
            log::warn!("amigos: no se pudo guardar la sesión cifrada: {e}");
        }
    }

    /// El cuerpo de `POST /v1/keys`, con `count` llaves de un solo uso nuevas.
    /// Cuando el servicio contesta que sí, [`Crypto::published`].
    pub fn bundle(&mut self, identity: &Identity, count: usize) -> Value {
        let count = count.min(BATCH);
        let waiting = self.account.one_time_keys().len();
        self.account
            .generate_one_time_keys(count.saturating_sub(waiting));
        let one_time: Vec<Value> = self
            .account
            .one_time_keys()
            .into_iter()
            .take(count)
            .map(|(id, key)| {
                let signed = sign(identity, "one-time", key);
                json!({ "id": id.to_base64(), "key": signed.key, "signature": signed.signature })
            })
            .collect();
        // Se guarda antes de publicar: una llave en el servicio sin su mitad
        // privada aquí no abre nada.
        self.save();
        let own = sign(identity, "identity", self.account.curve25519_key());
        json!({ "identity": own, "oneTime": one_time })
    }

    pub fn published(&mut self) {
        self.account.mark_keys_as_published();
        self.save();
    }

    pub fn has_session(&self, peer: &str) -> bool {
        self.sessions.contains_key(peer)
    }

    /// Abrir una sesión con lo que contestó `POST /v1/keys/claim`.
    pub fn start(&mut self, peer: &str, account_key: &str, claimed: &Value) -> Option<()> {
        let part = |name: &str| serde_json::from_value::<Signed>(claimed[name].clone()).ok();
        let theirs = checked(account_key, "identity", &part("identity")?)?;
        let one_time = checked(account_key, "one-time", &part("oneTime")?)?;
        let session = self
            .account
            .create_outbound_session(SessionConfig::version_1(), theirs, one_time)
            .ok()?;
        self.sessions.insert(peer.to_string(), session);
        self.save();
        Some(())
    }

    /// El mensaje cifrado para `peer`, ya como trama.
    pub fn encrypt(&mut self, identity: &Identity, peer: &str, plain: &str) -> Option<Value> {
        let (kind, bytes) = self.sessions.get_mut(peer)?.encrypt(plain).ok()?.to_parts();
        self.save();
        let mut frame =
            json!({ "type": "send", "to": peer, "kind": kind, "data": B64.encode(bytes) });
        // Sólo los primeros de una sesión necesitan presentarse.
        if kind == 0 {
            frame["identity"] = json!(sign(identity, "identity", self.account.curve25519_key()));
        }
        Some(frame)
    }

    pub fn decrypt(
        &mut self,
        peer: &str,
        account_key: &str,
        kind: u64,
        data: &str,
        introduced: Option<&Signed>,
    ) -> Option<String> {
        let message = OlmMessage::from_parts(kind as usize, &B64.decode(data).ok()?).ok()?;
        let known = self.sessions.get_mut(peer);
        let plain = match &message {
            OlmMessage::Normal(_) => known?.decrypt(&message).ok()?,
            OlmMessage::PreKey(first) => {
                match known.filter(|session| session.session_id() == first.session_id()) {
                    Some(session) => session.decrypt(&message).ok()?,
                    None => {
                        let theirs = checked(account_key, "identity", introduced?)?;
                        let opened = self
                            .account
                            .create_inbound_session(SessionConfig::version_1(), theirs, first)
                            .ok()?;
                        self.sessions.insert(peer.to_string(), opened.session);
                        opened.plaintext
                    }
                }
            }
        };
        self.save();
        String::from_utf8(plain).ok()
    }

    pub fn forget(&mut self, peer: &str) {
        if self.sessions.remove(peer).is_some() {
            self.save();
        }
    }
}
