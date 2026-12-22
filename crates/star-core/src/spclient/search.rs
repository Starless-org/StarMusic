//! La búsqueda con sus cuatro secciones, y las canciones de un álbum.
//!
//! `spotify:search:` sólo contesta canciones. Lo que trae además artistas,
//! álbumes y playlists es la puerta por la que busca el cliente de escritorio:
//! `pathfinder`, un GraphQL con la consulta guardada del lado del servidor y
//! nombrada por su hash. Se midió el 5 de diciembre de 2026:
//!
//! - `searchview` (el servicio del cliente viejo): `400` y `404` por
//!   `spclient`, `404` por mercury.
//! - `/pathfinder/v1|v2/query` en el host del `spclient`: `404`.
//! - `api-partner.spotify.com/pathfinder/v2/query` con el token de la cuenta y
//!   el client token de la sesión: `200`. No hace falta ninguna identidad nueva.
//!
//! El hash sale de `Apps/xpui.spa` del cliente instalado
//! (`xpui-routes-search.js`, `searchDesktop`). **Spotify puede retirarlo**, y
//! por eso un fallo acá no deja la app sin búsqueda: se cae a la de canciones.

use std::time::Duration;

use librespot_core::{Session, SpotifyUri};
use librespot_metadata::{Album as MetaAlbum, Metadata};
use serde_json::{Value, json};

use super::{bare_id, call, hydrate, net_code, search_tracks};
use crate::models::{Image, SearchEntry, SearchResults, Track};

const ENDPOINT: &str = "https://api-partner.spotify.com/pathfinder/v2/query";
const SEARCH_HASH: &str = "eef7cc54888d91bdd6802623477873caa3948ae173a0c34fd86827b267e94c03";
/// Filas que se piden de cada sección.
const PER_SECTION: u32 = 30;

/// Canciones, artistas, álbumes y playlists para una consulta.
pub fn search_all(session: &Session, query: &str) -> Result<SearchResults, String> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Ok(SearchResults::default());
    }

    match pathfinder(session, trimmed) {
        Ok((rows, mut results)) => {
            let asked = rows.len();
            results.tracks = hydrate(session, rows.into_iter().map(|uri| (uri, None)).collect())?;
            // Cuántas de cada una, sin la consulta: una sección vacía no falla,
            // y sin esta línea unas canciones perdidas no dejan rastro.
            log::info!(
                "spclient: la búsqueda trajo {} de {asked} canciones, {} artistas, {} álbumes y {} playlists",
                results.tracks.len(),
                results.artists.len(),
                results.albums.len(),
                results.playlists.len()
            );
            Ok(results)
        }
        Err(code) => {
            log::warn!("spclient: la búsqueda completa falló ({code}); quedan las canciones");
            Ok(SearchResults {
                tracks: search_tracks(session, trimmed)?,
                ..Default::default()
            })
        }
    }
}

/// Las canciones de un álbum, en el orden del disco.
pub fn album_tracks(session: &Session, album_id: &str) -> Result<Vec<Track>, String> {
    let uri = SpotifyUri::from_uri(&format!("spotify:album:{album_id}"))
        .map_err(|_| "bad_id".to_string())?;
    let owned = session.clone();
    let uris = call(session, async move {
        let album = MetaAlbum::get(&owned, &uri).await.map_err(|e| {
            log::error!("spclient: el álbum no llegó: {e}");
            net_code(&e)
        })?;
        album
            .tracks()
            .map(|track| {
                track
                    .to_uri()
                    .map(|uri| bare_id(&uri))
                    .map_err(|_| "bad_response".to_string())
            })
            .collect::<Result<Vec<_>, _>>()
    })?;
    hydrate(session, uris.into_iter().map(|uri| (uri, None)).collect())
}

fn pathfinder(session: &Session, query: &str) -> Result<(Vec<String>, SearchResults), String> {
    let body = json!({
        "operationName": "searchDesktop",
        "variables": {
            "searchTerm": query, "offset": 0, "limit": PER_SECTION, "numberOfTopResults": 5,
            "includeAudiobooks": false, "includeArtistHasConcertsField": false,
            "includePreReleases": false, "includeLocalConcertsField": false,
            "includeAuthors": false
        },
        "extensions": { "persistedQuery": { "version": 1, "sha256Hash": SEARCH_HASH } }
    })
    .to_string();

    let owned = session.clone();
    let answer = call(session, async move {
        let token = owned.login5().auth_token().await.map_err(|e| net_code(&e))?;
        let client_token = owned.spclient().client_token().await.map_err(|e| net_code(&e))?;
        // Con tope propio, como la subida de portadas: sin él un pedido colgado
        // se queda adentro del runtime.
        let response = reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(5))
            .timeout(Duration::from_secs(10))
            .build()
            .map_err(|_| "network_failed".to_string())?
            .post(ENDPOINT)
            .header(
                reqwest::header::AUTHORIZATION,
                format!("{} {}", token.token_type, token.access_token),
            )
            .header("client-token", client_token)
            .header(reqwest::header::CONTENT_TYPE, "application/json")
            .header(reqwest::header::ACCEPT, "application/json")
            .header("app-platform", "Win32_x86_64")
            .body(body)
            .send()
            .await
            // Sin el error entero: trae la URL y no aporta más que el estado.
            .map_err(|_| "network_failed".to_string())?;
        let status = response.status();
        if !status.is_success() {
            log::error!("spclient: la búsqueda contestó {status}");
            return Err("bad_response".to_string());
        }
        response
            .bytes()
            .await
            .map(|bytes| bytes.to_vec())
            .map_err(|_| "network_failed".to_string())
    })?;

    let json: Value = serde_json::from_slice(&answer).map_err(|_| "bad_response".to_string())?;
    parse(&json).ok_or_else(|| "bad_response".to_string())
}

/// Los ids de las canciones, para hidratar, y las otras tres secciones.
///
/// Una fila sin URI o sin nombre se salta: el servicio manda envoltorios de
/// cosas que ya no existen, y una tarjeta vacía no se puede abrir.
fn parse(json: &Value) -> Option<(Vec<String>, SearchResults)> {
    let search = &json["data"]["searchV2"];
    // Sin la sección de canciones no es la respuesta que se pidió: un error de
    // GraphQL llega con `200`.
    let tracks = search["tracksV2"]["items"].as_array()?;
    let rows = tracks
        .iter()
        .filter_map(|row| row["item"]["data"]["uri"].as_str())
        // Pelado: la metadata en lote le antepone `spotify:track:` ella, y con la
        // URI entera no resuelve ninguna y tampoco falla.
        .map(bare_id)
        .collect();

    let section = |name: &str, read: fn(&Value) -> Option<SearchEntry>| -> Vec<SearchEntry> {
        search[name]["items"]
            .as_array()
            .map(|items| items.iter().filter_map(|item| read(&item["data"])).collect())
            .unwrap_or_default()
    };

    Some((
        rows,
        SearchResults {
            tracks: Vec::new(),
            artists: section("artists", |data| {
                entry(
                    data,
                    "spotify:artist:",
                    &data["profile"]["name"],
                    &data["visuals"]["avatarImage"]["sources"],
                    None,
                )
            }),
            albums: section("albumsV2", |data| {
                let artists: Vec<&str> = data["artists"]["items"]
                    .as_array()?
                    .iter()
                    .filter_map(|artist| artist["profile"]["name"].as_str())
                    .collect();
                entry(
                    data,
                    "spotify:album:",
                    &data["name"],
                    &data["coverArt"]["sources"],
                    Some(artists.join(", ")),
                )
            }),
            playlists: section("playlists", |data| {
                entry(
                    data,
                    "spotify:playlist:",
                    &data["name"],
                    &data["images"]["items"][0]["sources"],
                    data["ownerV2"]["data"]["name"].as_str().map(str::to_owned),
                )
            }),
        },
    ))
}

fn entry(
    data: &Value,
    prefix: &str,
    name: &Value,
    sources: &Value,
    detail: Option<String>,
) -> Option<SearchEntry> {
    let uri = data["uri"].as_str().filter(|uri| uri.starts_with(prefix))?;
    Some(SearchEntry {
        id: bare_id(uri),
        name: name.as_str()?.to_owned(),
        images: image(sources).into_iter().collect(),
        detail: detail.filter(|text| !text.is_empty()),
    })
}

/// La imagen más cercana a los 300 px, que es lo que mide una tarjeta con
/// pantalla densa. Las playlists mandan una sola y sin ancho.
fn image(sources: &Value) -> Option<Image> {
    sources
        .as_array()?
        .iter()
        .min_by_key(|source| source["width"].as_u64().unwrap_or(300).abs_diff(300))
        .and_then(|source| source["url"].as_str())
        .map(|url| Image {
            url: url.to_owned(),
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_section_is_read_and_broken_rows_are_skipped() {
        let answer = json!({ "data": { "searchV2": {
            "tracksV2": { "items": [ { "item": { "data": { "uri": "spotify:track:t1" } } } ] },
            "artists": { "items": [
                { "data": { "uri": "spotify:artist:a1", "profile": { "name": "Uno" },
                            "visuals": { "avatarImage": null } } },
                { "data": { "__typename": "NotFound" } }
            ] },
            "albumsV2": { "items": [ { "data": {
                "uri": "spotify:album:b1", "name": "Disco",
                "artists": { "items": [ { "profile": { "name": "Uno" } } ] },
                "coverArt": { "sources": [
                    { "url": "chica", "width": 64 }, { "url": "media", "width": 300 },
                    { "url": "grande", "width": 640 } ] } } } ] },
            "playlists": { "items": [ { "data": {
                "uri": "spotify:playlist:p1", "name": "Lista",
                "images": { "items": [ { "sources": [ { "url": "unica", "width": null } ] } ] },
                "ownerV2": { "data": { "name": "Alguien" } } } } ] }
        } } });

        let (rows, results) = parse(&answer).expect("la forma medida se lee");
        assert_eq!(rows, ["t1"]);
        assert_eq!(results.artists.len(), 1);
        assert!(results.artists[0].images.is_empty());
        assert_eq!(results.albums[0].id, "b1");
        assert_eq!(results.albums[0].images[0].url, "media");
        assert_eq!(results.albums[0].detail.as_deref(), Some("Uno"));
        assert_eq!(results.playlists[0].detail.as_deref(), Some("Alguien"));
    }

    #[test]
    fn a_graphql_error_is_not_an_empty_search() {
        assert!(parse(&json!({ "errors": [ { "message": "PersistedQueryNotFound" } ] })).is_none());
    }
}
