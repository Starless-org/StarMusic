//! La llave de Amigos en el Administrador de credenciales de Windows, una por
//! cuenta. El acceso al almacén es el mismo que ya usa la clave de Soloist.

use super::identity::Identity;
use crate::soloist::key;

fn target(account: &str) -> String {
    format!("Star Music/friends/{account}")
}

pub fn read(account: &str) -> Option<Identity> {
    key::read_at(&target(account)).and_then(|secret| Identity::from_secret(&secret))
}

pub fn write(account: &str, identity: &Identity) -> Result<(), String> {
    key::write_at(&target(account), &identity.secret())
        .map_err(|_| "friends_key_store_failed".to_string())
}

pub fn delete(account: &str) {
    key::delete_at(&target(account));
}
