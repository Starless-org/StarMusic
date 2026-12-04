//! Lo que sale hacia el servicio de amigos. **Todo sale por [`send`] o, con la
//! conexión abierta, por [`frame`] y [`ping`]**, y las tres preguntan el permiso.

use std::io::ErrorKind;
use std::net::{TcpStream, ToSocketAddrs};
use std::time::Duration;

use serde_json::Value;
use tungstenite::client::IntoClientRequest;
use tungstenite::stream::MaybeTlsStream;
use tungstenite::{Message, WebSocket};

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

pub type Socket = WebSocket<MaybeTlsStream<TcpStream>>;

/// Por qué no vino un mensaje.
pub enum Quiet {
    /// Nada que leer, pero algo llegó: la conexión sigue.
    Alive,
    Closed,
}

/// Abrir la conexión en vivo, firmada como cualquier petición.
pub fn open_live(identity: &Identity) -> Result<Socket, String> {
    if !consent::granted(Integration::Friends) {
        return Err("friends_off".to_string());
    }
    connect(&base()?, identity)
}

fn connect(base: &str, identity: &Identity) -> Result<Socket, String> {
    const PATH: &str = "/v1/live";
    let unreachable = || "friends_unreachable".to_string();
    // `https` queda en `wss`, y `http` en `ws`.
    let url = format!("{}{PATH}", base.replacen("http", "ws", 1));
    let mut request = url.into_client_request().map_err(|_| unreachable())?;
    let host = request.uri().host().ok_or_else(unreachable)?.to_string();
    let port = request
        .uri()
        .port_u16()
        .unwrap_or(if base.starts_with("https") { 443 } else { 80 });
    for (name, value) in headers(identity, "GET", PATH, "") {
        request
            .headers_mut()
            .insert(name, value.parse().map_err(|_| unreachable())?);
    }
    let address = (host.as_str(), port)
        .to_socket_addrs()
        .ok()
        .and_then(|mut found| found.next())
        .ok_or_else(unreachable)?;
    let limit = Duration::from_secs(10);
    let stream = TcpStream::connect_timeout(&address, limit).map_err(|_| unreachable())?;
    stream
        .set_read_timeout(Some(limit))
        .and_then(|()| stream.set_write_timeout(Some(limit)))
        .map_err(|_| unreachable())?;
    // Una redirección no se sigue: llega aquí como un error.
    let (socket, _) = tungstenite::client_tls(request, stream).map_err(|_| unreachable())?;
    let tcp = match socket.get_ref() {
        MaybeTlsStream::Plain(stream) => stream,
        MaybeTlsStream::NativeTls(stream) => stream.get_ref(),
        _ => return Err(unreachable()),
    };
    // Corta, para que el hilo vuelva a preguntar el permiso y lo que suena.
    tcp.set_read_timeout(Some(Duration::from_millis(200)))
        .map_err(|_| unreachable())?;
    Ok(socket)
}

/// Mandar una trama por la conexión abierta. **Aquí sale el byte.**
pub fn frame(socket: &mut Socket, value: &Value) -> Result<(), ()> {
    if !consent::granted(Integration::Friends) {
        return Err(());
    }
    write(socket, value)
}

fn write(socket: &mut Socket, value: &Value) -> Result<(), ()> {
    socket.send(Message::text(value.to_string())).map_err(|_| ())
}

pub fn ping(socket: &mut Socket) -> Result<(), ()> {
    if !consent::granted(Integration::Friends) {
        return Err(());
    }
    socket.send(Message::Ping(Vec::new().into())).map_err(|_| ())
}

/// Lo siguiente que llegó, esperando como mucho una vuelta.
pub fn read(socket: &mut Socket) -> Result<Option<Value>, Quiet> {
    match socket.read() {
        Ok(Message::Text(text)) => Ok(serde_json::from_str(text.as_str()).ok()),
        Ok(Message::Close(_)) => Err(Quiet::Closed),
        Ok(_) => Err(Quiet::Alive),
        Err(tungstenite::Error::Io(e))
            if matches!(e.kind(), ErrorKind::WouldBlock | ErrorKind::TimedOut) =>
        {
            Ok(None)
        }
        Err(_) => Err(Quiet::Closed),
    }
}

/// Los encabezados de una petición firmada.
fn headers(
    identity: &Identity,
    method: &str,
    path: &str,
    body: &str,
) -> [(&'static str, String); 5] {
    let time = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or_default();
    let nonce = identity::encode(&rand::random::<[u8; 16]>());
    let signature = identity.sign(method, path, time, &nonce, body);
    [
        ("x-sm-key", identity.public_key()),
        ("x-sm-account", identity.account()),
        ("x-sm-time", time.to_string()),
        ("x-sm-nonce", nonce),
        ("x-sm-signature", signature),
    ]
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
    let signed = headers(identity, method, path, &body);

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
    let response = signed
        .into_iter()
        .fold(request, |request, (name, value)| request.header(name, value))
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
    use crate::friends::crypto::Crypto;
    use serde_json::json;

    #[test]
    fn an_unknown_reason_does_not_become_a_code() {
        assert_eq!(refusal("rate_limited"), "friends_rate_limited");
        assert_eq!(refusal("<script>"), "friends_refused");
    }

    /// Contra el servicio local, con llaves de usar y tirar:
    /// `bun run friends:dev` y `cargo test --lib friends -- --ignored`. Con otro
    /// puerto, `PORT` allá y `STAR_MUSIC_FRIENDS_SERVICE` aquí.
    #[test]
    #[ignore]
    fn the_app_and_the_local_service_understand_each_other() {
        let base = &base().expect("dirección");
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
        // En vivo y cifrado, por el socket de verdad.
        let mut crypto = (Crypto::open(&ana, None), Crypto::open(&leo, None));
        let bundle = crypto.1.bundle(&leo, crate::friends::crypto::BATCH);
        call(&leo, "POST", "/v1/keys", Some(bundle));
        crypto.1.published();
        let claimed = call(
            &ana,
            "POST",
            "/v1/keys/claim",
            Some(json!({"account": leo.account()})),
        );
        crypto
            .0
            .start(&leo.account(), &leo.public_key(), &claimed)
            .expect("llaves firmadas");
        let mut theirs = connect(base, &leo).expect("leo conecta");
        let mut mine = connect(base, &ana).expect("ana conecta");
        let next = |socket: &mut Socket, kind: &str| {
            for _ in 0..50 {
                if let Ok(Some(message)) = read(socket)
                    && message["type"] == kind
                {
                    return message;
                }
            }
            panic!("no llegó {kind}");
        };
        next(&mut theirs, "online");
        let sent = crypto
            .0
            .encrypt(&ana, &leo.account(), "Marea baja")
            .expect("cifra");
        write(&mut mine, &sent).expect("sale");
        let got = next(&mut theirs, "message");
        let introduced = serde_json::from_value(got["identity"].clone()).ok();
        let plain = crypto.1.decrypt(
            &ana.account(),
            &ana.public_key(),
            got["kind"].as_u64().expect("tipo"),
            got["data"].as_str().expect("datos"),
            introduced.as_ref(),
        );
        assert_eq!(plain.as_deref(), Some("Marea baja"));
        // Cerrar apaga la estrella del otro lado.
        mine.close(None).expect("cierra");
        let _ = mine.flush();
        next(&mut theirs, "offline");
        for who in [&ana, &leo] {
            call(who, "POST", "/v1/account/delete", None);
        }
        assert_eq!(
            transport(base, &ana, "GET", "/v1/state", None),
            Err("friends_unauthorized".to_string())
        );
    }
}
