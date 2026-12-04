//! Lo que sale hacia el servicio de amigos. **Todo sale por [`send`].**

use std::time::Duration;

use serde_json::Value;

use super::identity::{self, Identity};
use crate::consent::{self, Integration};

/// Dónde está el servicio. No hay ninguno desplegado: sin la variable se usa el
/// local de `bun run friends:dev`.
fn base() -> Result<String, String> {
    let url = std::env::var("STAR_MUSIC_FRIENDS_SERVICE")
        .ok()
        .filter(|url| !url.trim().is_empty())
        .unwrap_or_else(|| "http://127.0.0.1:8787".to_string());
    let url = url.trim().trim_end_matches('/').to_string();
    // Sin cifrado sólo hacia esta misma máquina.
    if url.starts_with("https://") || url.starts_with("http://127.0.0.1:") {
        Ok(url)
    } else {
        Err("friends_bad_service".to_string())
    }
}

/// **Aquí sale el byte, y aquí se pregunta el permiso.** Sin él no se abre ni la
/// conexión, diga lo que diga el interruptor del webview.
pub fn send(
    identity: &Identity,
    method: &str,
    path: &str,
    body: Option<Value>,
) -> Result<Value, String> {
    if !consent::granted(Integration::Friends) {
        return Err("friends_off".to_string());
    }
    transport(&base()?, identity, method, path, body)
}

/// La petición firmada. Privada: la única puerta desde fuera es [`send`].
fn transport(
    base: &str,
    identity: &Identity,
    method: &str,
    path: &str,
    body: Option<Value>,
) -> Result<Value, String> {
    let body = body.map(|value| value.to_string()).unwrap_or_default();
    let time = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or_default();
    let nonce = identity::encode(&rand::random::<[u8; 16]>());
    let signature = identity.sign(method, path, time, &nonce, &body);

    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(15))
        // Una redirección llevaría la petición firmada a otro lado.
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|_| "friends_unreachable".to_string())?;
    let url = format!("{base}{path}");
    let request = match method {
        "GET" => client.get(url),
        _ => client
            .post(url)
            .header(reqwest::header::CONTENT_TYPE, "application/json")
            .body(body),
    };
    let response = request
        .header("x-sm-key", identity.public_key())
        .header("x-sm-account", identity.account())
        .header("x-sm-time", time.to_string())
        .header("x-sm-nonce", nonce)
        .header("x-sm-signature", signature)
        .send()
        .map_err(|_| "friends_unreachable".to_string())?;
    let status = response.status();
    let answer: Value = response
        .json()
        .map_err(|_| "friends_unreachable".to_string())?;
    if status.is_success() {
        return Ok(answer);
    }
    Err(refusal(answer["error"].as_str().unwrap_or_default()))
}

/// El motivo del servicio como código de la app. La lista es cerrada: un texto
/// que llega de fuera no se vuelve código.
fn refusal(reason: &str) -> String {
    let known = [
        "unauthorized",
        "clock_skew",
        "rate_limited",
        "self",
        "blocked_by_you",
        "request_limit",
        "friend_limit",
        "block_limit",
        "not_found",
        "key_in_use",
    ];
    if known.contains(&reason) {
        format!("friends_{reason}")
    } else {
        "friends_refused".to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn an_unknown_reason_does_not_become_a_code() {
        assert_eq!(refusal("rate_limited"), "friends_rate_limited");
        assert_eq!(refusal("<script>"), "friends_refused");
    }

    /// Contra el servicio local, con llaves de usar y tirar:
    /// `bun run friends:dev` y `cargo test --lib friends -- --ignored`.
    #[test]
    #[ignore]
    fn the_app_and_the_local_service_understand_each_other() {
        let base = "http://127.0.0.1:8787";
        let proof = "1I0vuVi1AbCdEfGhIjKlMn";
        let (ana, leo) = (Identity::generate(), Identity::generate());
        let names = (
            format!("ana{}", &ana.account()[..8]),
            format!("leo{}", &leo.account()[..8]),
        );
        let call = |who: &Identity, method: &str, path: &str, body: Option<Value>| {
            transport(base, who, method, path, body).expect(path)
        };
        for (who, name) in [(&ana, &names.0), (&leo, &names.1)] {
            call(who, "POST", "/v1/register", Some(json!({"username": name, "proofId": proof})));
        }
        call(&ana, "POST", "/v1/requests", Some(json!({"username": names.1})));
        let state = call(&leo, "GET", "/v1/state", None);
        let id = state["incoming"][0]["id"].clone();
        call(&leo, "POST", "/v1/requests/accept", Some(json!({ "id": id })));
        call(&ana, "POST", "/v1/friends/confirm", Some(json!({"account": leo.account()})));
        let state = call(&ana, "GET", "/v1/state", None);
        assert_eq!(state["friends"][0]["status"], "friends");
        for who in [&ana, &leo] {
            call(who, "POST", "/v1/account/delete", None);
        }
        assert_eq!(
            transport(base, &ana, "GET", "/v1/state", None),
            Err("friends_unauthorized".to_string())
        );
    }
}
