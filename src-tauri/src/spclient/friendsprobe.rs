//! La sonda de Amigos (Fase 0 de `docs/plans/friends.md`).
//!
//! Pregunta tres cosas: qué contesta el perfil de Spotify con esta sesión, si
//! la actividad de amigos responde sin cookies del navegador, y si una playlist
//! pública sirve para probar que una cuenta es de quien dice ser.
//!
//! **El log nunca lleva nombres, usuarios ni actividad.** Sólo la forma de cada
//! respuesta —claves, tipos y cuántos elementos— y conteos. Lo que otra persona
//! escucha no es nuestro para dejarlo en un archivo.
//!
//! | Ambiente | Qué hace |
//! | --- | --- |
//! | `STAR_MUSIC_SP_FRIENDS=1` | lee: perfil, seguidores, seguidos y actividad |
//! | `STAR_MUSIC_SP_FRIENDS_OTHER=<usuario>` | además lee esa cuenta (una de prueba propia) |
//! | `STAR_MUSIC_SP_FRIENDS_CODE=<código>` | busca la prueba con ese código en esa otra cuenta |
//! | `STAR_MUSIC_SP_FRIENDS_PROOF=1` | **escribe**: crea una playlist pública de prueba |

use librespot_core::Session;
use serde_json::Value;

use super::{call, create_playlist, set_playlist_visibility};

fn flag(name: &str) -> bool {
    std::env::var(name).is_ok_and(|v| !v.is_empty() && v != "0")
}

fn text(name: &str) -> Option<String> {
    std::env::var(name).ok().filter(|v| !v.trim().is_empty())
}

pub fn friends_requested() -> bool {
    flag("STAR_MUSIC_SP_FRIENDS")
}

pub fn run_friends_probe(app: tauri::AppHandle) {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(session) = crate::selftest::wait_for_session(&app) else {
            log::error!("SP_FRIENDS: la sesión no llegó a conectar");
            return;
        };
        log::info!("=== DIAGNOSTIC: sonda de amigos ===");

        let own = session.username();
        log::info!("SP_FRIENDS: el usuario propio tiene {}", username_form(&own));
        read_account(&session, "propia", &own);

        if let Some(other) = text("STAR_MUSIC_SP_FRIENDS_OTHER") {
            let other = other.trim().to_owned();
            log::info!("SP_FRIENDS: el otro usuario tiene {}", username_form(&other));
            let profile = read_account(&session, "otra", &other);
            if let (Some(code), Some(profile)) = (text("STAR_MUSIC_SP_FRIENDS_CODE"), profile) {
                report_proof("otra", &profile, &other, code.trim());
            }
        }

        // La actividad de amigos. Con el token de la sesión: la receta conocida
        // pide la cookie `sp_dc` del navegador, y esa no se va a usar.
        ask(&session, "actividad", "/presence-view/v1/buddylist");

        if flag("STAR_MUSIC_SP_FRIENDS_PROOF") {
            write_proof(&session, &own);
        }

        log::info!("=== DIAGNOSTIC: fin de la sonda de amigos ===");
    });
}

/// Las cuentas nuevas no eligen su usuario: reciben una cadena al azar. Importa
/// para saber si "agregar por usuario" es algo que una persona pueda escribir.
fn username_form(username: &str) -> String {
    format!(
        "{} caracteres, sólo letras y números: {}",
        username.chars().count(),
        username.chars().all(|c| c.is_ascii_alphanumeric())
    )
}

fn read_account(session: &Session, who: &str, username: &str) -> Option<Value> {
    // El usuario va en la ruta; uno con barras o signos cambiaría el pedido.
    if !username
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || "._-".contains(c))
    {
        log::error!("SP_FRIENDS: el usuario ({who}) trae caracteres que no van en una ruta");
        return None;
    }
    let base = format!("/user-profile-view/v3/profile/{username}");
    let profile = ask(
        session,
        &format!("perfil {who}"),
        &format!("{base}?playlist_limit=50&artist_limit=1"),
    );
    ask(session, &format!("seguidores {who}"), &format!("{base}/followers"));
    ask(session, &format!("seguidos {who}"), &format!("{base}/following"));
    profile
}

/// Un `GET` que muestra el status también cuando no es 2xx, y nunca la ruta:
/// lleva el usuario adentro.
fn ask(session: &Session, what: &str, path: &str) -> Option<Value> {
    let owned = session.clone();
    let route = path.to_owned();
    let outcome = call(session, async move {
        let base = owned.spclient().base_url().await.map_err(|e| e.to_string())?;
        let token = owned.login5().auth_token().await.map_err(|e| e.to_string())?;
        let client_token = owned.spclient().client_token().await.unwrap_or_default();
        let separator = if route.contains('?') { '&' } else { '?' };
        let url = format!("{base}{route}{separator}market=from_token");
        let response = reqwest::Client::new()
            .get(url)
            .header(
                reqwest::header::AUTHORIZATION,
                format!("{} {}", token.token_type, token.access_token),
            )
            .header("client-token", client_token)
            .header(reqwest::header::ACCEPT, "application/json")
            .send()
            .await
            .map_err(|e| e.without_url().to_string())?;
        let status = response.status().as_u16();
        let body = response
            .bytes()
            .await
            .map_err(|e| e.without_url().to_string())?;
        Ok((status, body.to_vec()))
    });

    match outcome {
        Ok((status, body)) => match serde_json::from_slice::<Value>(&body) {
            Ok(json) => {
                log::info!("SP_FRIENDS: {what}: {status} · {}", shape(&json, 0));
                (200..300).contains(&status).then_some(json)
            }
            Err(_) => {
                log::info!(
                    "SP_FRIENDS: {what}: {status} · {} bytes que no son JSON",
                    body.len()
                );
                None
            }
        },
        Err(e) => {
            log::error!("SP_FRIENDS: {what}: no hubo respuesta: {e}");
            None
        }
    }
}

/// Claves y tipos, sin un solo valor.
fn shape(value: &Value, depth: usize) -> String {
    match value {
        Value::Null => "null".into(),
        Value::Bool(_) => "bool".into(),
        Value::Number(_) => "número".into(),
        Value::String(_) => "texto".into(),
        Value::Array(items) => match items.first() {
            Some(first) if depth < 3 => format!("[{} × {}]", items.len(), shape(first, depth + 1)),
            _ => format!("[{}]", items.len()),
        },
        Value::Object(map) if depth < 3 => {
            let fields: Vec<String> = map
                .iter()
                .map(|(key, v)| format!("{}: {}", safe_key(key), shape(v, depth + 1)))
                .collect();
            format!("{{{}}}", fields.join(", "))
        }
        Value::Object(map) => format!("{{{} claves}}", map.len()),
    }
}

/// Un objeto indexado por usuario pondría un nombre en el lugar de una clave.
fn safe_key(key: &str) -> &str {
    let looks_like_a_field = key.len() <= 32
        && key
            .chars()
            .all(|c| c.is_ascii_alphabetic() || c == '_');
    if looks_like_a_field { key } else { "<clave>" }
}

/// ¿La playlist con el código aparece en el perfil, y a nombre de quién?
///
/// El dueño es lo que importa: una cuenta puede mostrar en su perfil la
/// playlist de otra, así que encontrar el código no prueba nada por sí solo.
fn report_proof(who: &str, profile: &Value, username: &str, code: &str) -> bool {
    let owner = format!("spotify:user:{username}");
    let matches: Vec<&Value> = profile["public_playlists"]
        .as_array()
        .map(|all| {
            all.iter()
                .filter(|p| p["name"].as_str().is_some_and(|n| n.contains(code)))
                .collect()
        })
        .unwrap_or_default();
    let owned = matches
        .iter()
        .filter(|p| p["owner_uri"].as_str() == Some(owner.as_str()))
        .count();
    log::info!(
        "SP_FRIENDS: prueba ({who}): {} con el código, {owned} a nombre de la cuenta",
        matches.len()
    );
    owned > 0
}

fn write_proof(session: &Session, own: &str) {
    let code = format!("SM{:x}", super::now_millis());
    let name = format!("Star Music prueba {code}");
    let id = match create_playlist(session, &name) {
        Ok(id) => id,
        Err(e) => {
            log::error!("SP_FRIENDS: no se pudo crear la playlist de prueba: {e}");
            return;
        }
    };
    log::info!("SP_FRIENDS: creada la playlist de prueba {id} con el código {code}");
    if let Err(e) = set_playlist_visibility(session, &id, true) {
        log::error!("SP_FRIENDS: no se pudo hacer pública: {e}");
    }

    // El perfil no se entera en el acto: se mide cuánto tarda.
    let base = format!("/user-profile-view/v3/profile/{own}?playlist_limit=200&artist_limit=1");
    for wait in [2u64, 10, 30, 60] {
        std::thread::sleep(std::time::Duration::from_secs(wait));
        log::info!("SP_FRIENDS: releyendo el perfil tras {wait} s más");
        if let Some(profile) = ask(session, "perfil propia", &base) {
            if report_proof("propia", &profile, own, &code) {
                break;
            }
        }
    }
    log::info!("SP_FRIENDS: la playlist {id} queda en la cuenta: bórrala a mano al terminar");
}
