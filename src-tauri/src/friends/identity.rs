//! Quién es una cuenta para Amigos: una llave, una huella y la prueba.
//!
//! **El servidor no cree en ningún usuario.** La cuenta es una llave Ed25519 que
//! no sale de esta máquina; el usuario que viaja con ella es una afirmación, y
//! sólo vale cuando la app de otra persona leyó con su sesión una playlist
//! pública de ese usuario cuyo nombre lleva la huella de la llave
//! (`docs/friends.md`, sección 2).

use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD as B64;
use ed25519_dalek::{Signature, Signer, SigningKey, VerifyingKey};
use sha2::{Digest, Sha256};

/// La primera línea de todo texto firmado. Igual en `friends-service/src/protocol.ts`.
const PROTOCOL: &str = "star-music-friends/1";
const PROOF: &str = "star-music-friends-proof/1";

pub fn encode(bytes: &[u8]) -> String {
    B64.encode(bytes)
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

pub fn sha256_hex(data: &[u8]) -> String {
    hex(&Sha256::digest(data))
}

pub struct Identity(SigningKey);

impl Identity {
    pub fn generate() -> Self {
        Self(SigningKey::from_bytes(&rand::random::<[u8; 32]>()))
    }

    pub fn from_secret(text: &str) -> Option<Self> {
        let seed: [u8; 32] = B64.decode(text).ok()?.try_into().ok()?;
        Some(Self(SigningKey::from_bytes(&seed)))
    }

    /// La semilla, para guardarla en el Administrador de credenciales. A ningún
    /// otro lado: ni al webview, ni al log, ni al servidor.
    pub fn secret(&self) -> String {
        encode(self.0.as_bytes())
    }

    pub fn public_key(&self) -> String {
        encode(self.0.verifying_key().as_bytes())
    }

    pub fn account(&self) -> String {
        sha256_hex(self.0.verifying_key().as_bytes())
    }

    pub fn sign_text(&self, text: &str) -> String {
        encode(&self.0.sign(text.as_bytes()).to_bytes())
    }

    pub fn sign(&self, method: &str, path: &str, time: i64, nonce: &str, body: &str) -> String {
        let text = [
            PROTOCOL,
            method,
            path,
            &time.to_string(),
            nonce,
            &sha256_hex(body.as_bytes()),
        ]
        .join("\n");
        self.sign_text(&text)
    }
}

/// ¿Firmó esa llave pública ese texto?
pub fn verify_text(public_key: &str, text: &str, signature: &str) -> bool {
    let check = || {
        let key: [u8; 32] = B64.decode(public_key).ok()?.try_into().ok()?;
        let signature = Signature::from_slice(&B64.decode(signature).ok()?).ok()?;
        let key = VerifyingKey::from_bytes(&key).ok()?;
        key.verify_strict(text.as_bytes(), &signature).ok()
    };
    check().is_some()
}

/// La huella que va en el nombre de la playlist: ata la llave **y** el usuario,
/// así que copiar la playlist no sirve ni para otra llave ni para otra cuenta.
pub fn fingerprint(username: &str, public_key: &str) -> String {
    let digest = Sha256::digest(format!("{PROOF}\n{username}\n{public_key}").as_bytes());
    encode(&digest)
}

pub fn proof_name(username: &str, public_key: &str) -> String {
    format!("Star Music friends {}", fingerprint(username, public_key))
}

/// ¿La playlist leída prueba que la llave es de ese usuario?
///
/// Tres cosas a la vez: el id de cuenta sale de la llave, Spotify dice que la
/// playlist es de ese usuario y el nombre lleva la huella de los dos.
pub fn proves(account: &str, username: &str, public_key: &str, owner: &str, name: &str) -> bool {
    let Ok(raw) = B64.decode(public_key) else {
        return false;
    };
    sha256_hex(&raw) == account
        && owner == username
        && name == proof_name(username, public_key)
}

fn valid_username(text: &str) -> bool {
    !text.is_empty()
        && text.len() <= 64
        && text
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || "._-".contains(c))
}

/// Lo que la persona pega para agregar a alguien: el enlace del perfil, la URI o
/// el usuario. Las cuentas nuevas tienen un usuario que nadie escribe de memoria.
pub fn parse_username(input: &str) -> Option<String> {
    let text = input.trim();
    let candidate = if let Some(rest) = text.strip_prefix("spotify:user:") {
        rest
    } else if text.contains('/') {
        let rest = text
            .strip_prefix("https://")
            .unwrap_or(text)
            .strip_prefix("open.spotify.com/")?;
        // El enlace puede traer el idioma delante (`intl-es/user/…`).
        let rest = match rest.strip_prefix("intl-") {
            Some(localised) => localised.split_once('/')?.1,
            None => rest,
        };
        rest.strip_prefix("user/")?
            .split(['?', '/', '#'])
            .next()?
    } else {
        text
    };
    valid_username(candidate).then(|| candidate.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// El mismo vector está en `friends-service/src/vector.test.ts`: si una punta
    /// cambia el texto firmado, una de las dos pruebas se cae.
    #[test]
    fn the_signature_is_the_one_the_service_expects() {
        let identity = Identity::from_secret(&encode(&[7; 32])).expect("semilla");
        assert_eq!(identity.public_key(), "6kpsY-KcUgq-9VB7Ey7F-ZVHdq6-vnuSQh7qaRRG0iw");
        assert_eq!(identity.account(), "fe812c12f3ab4ce6ac5db69ac352f906cb1b11ef43fb33e252ef7ff552263889");
        assert_eq!(
            identity.sign(
                "POST",
                "/v1/blocks",
                1_800_000_000,
                "AAAAAAAAAAAAAAAAAAAAAA",
                r#"{"username":"leo"}"#
            ),
            "aVylmbo3Em33OEJ9GqFIU-033ywfmxUHdmAzg81sVpgE4bHGwJy2oWjBR2u3505tUaCroyIAH2Fqd3S2EgPnBw"
        );
    }

    #[test]
    fn a_proof_holds_only_for_its_own_key_and_owner() {
        let ana = Identity::generate();
        let eve = Identity::generate();
        let name = proof_name("ana", &ana.public_key());
        let holds = |account: &str, user: &str, key: &str, owner: &str| {
            proves(account, user, key, owner, &name)
        };
        assert!(holds(&ana.account(), "ana", &ana.public_key(), "ana"));
        // Copiada al perfil de otra cuenta: el dueño ya no coincide.
        assert!(!holds(&ana.account(), "ana", &ana.public_key(), "eve"));
        // Otra llave que reclama el mismo usuario con la playlist ajena.
        assert!(!holds(&eve.account(), "ana", &eve.public_key(), "ana"));
        // Un id de cuenta que no sale de la llave.
        assert!(!holds(&eve.account(), "ana", &ana.public_key(), "ana"));
    }

    #[test]
    fn a_profile_link_gives_the_username() {
        for input in [
            "ana_1",
            "  spotify:user:ana_1 ",
            "https://open.spotify.com/user/ana_1?si=abc",
            "open.spotify.com/intl-es/user/ana_1",
        ] {
            assert_eq!(parse_username(input).as_deref(), Some("ana_1"), "{input}");
        }
        for input in [
            "",
            "ana banana",
            "https://example.com/user/ana",
            "https://open.spotify.com/playlist/ana",
        ] {
            assert_eq!(parse_username(input), None, "{input}");
        }
    }
}
