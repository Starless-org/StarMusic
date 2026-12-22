//! The slot the live session sits in, shared by everything that needs it.

use std::sync::Mutex;

use librespot_core::session::Session;

/// The live streaming session, if any. `Mutex` because `Session` is not `Sync`.
#[derive(Default)]
pub struct SessionState(pub Mutex<Option<Session>>);

/// How long a session may take to appear before the machine counts as signed out.
///
/// **The restore is a thread, and a thread takes a moment.** The session shows up
/// in the slot as soon as the credentials are read from the cache, and the
/// credentials are there —the machine signed in before. Three seconds is a
/// hundred times what the read costs, and it is short enough that a signed-out
/// machine answers at once instead of hanging.
const SESSION_SLOT_WAIT: std::time::Duration = std::time::Duration::from_secs(3);

/// How long the handshake may take before the wait gives up.
///
/// **The handshake is the network talking to Spotify.** A good connection takes
/// half a second; a bad one takes seconds. `auth::connect_now` waits twenty
/// for the same handshake, so twenty is the number the app already believes.
const SESSION_HANDSHAKE_WAIT: std::time::Duration = std::time::Duration::from_secs(20);

impl SessionState {
    /// The session, once it can actually carry a request.
    ///
    /// **A session that exists is not a session that works.** librespot fills the
    /// username in as the last step of the handshake, and until then the spclient
    /// answers "tried to acquire token without stored credentials" — a refusal
    /// that says nothing about the call that asked for it. So the wait is for the
    /// username and not for the slot.
    ///
    /// **The wait lives here and not in the frontend.** The commands used to fail
    /// and the frontend retried them with a backoff: the first retry came four
    /// seconds later, and the library — the first thing anybody looks at — took
    /// five and a half seconds to appear. Waiting costs the milliseconds the
    /// handshake takes and nothing else, and the failure never leaves the
    /// backend at all.
    ///
    /// Blocking: it sleeps. Call it from a blocking thread.
    pub fn ready(&self) -> Result<Session, String> {
        let started = std::time::Instant::now();

        // The session has to exist before it can be ready.
        let session = loop {
            if let Some(session) = self.0.lock().ok().and_then(|guard| guard.clone()) {
                break session;
            }
            if started.elapsed() >= SESSION_SLOT_WAIT {
                return Err("no_session".to_string());
            }
            std::thread::sleep(std::time::Duration::from_millis(25));
        };

        // And then it has to be authenticated.
        let deadline = std::time::Instant::now() + SESSION_HANDSHAKE_WAIT;
        while session.username().is_empty() {
            if std::time::Instant::now() >= deadline {
                return Err("no_session".to_string());
            }
            std::thread::sleep(std::time::Duration::from_millis(25));
        }
        Ok(session)
    }
}

