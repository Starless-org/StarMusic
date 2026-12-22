//! The tokio runtime the app already has. The core never starts one of its own.

use std::future::Future;
use std::sync::OnceLock;

use tokio::runtime::Handle;

static HANDLE: OnceLock<Handle> = OnceLock::new();

/// Called by the app before anything that spawns.
pub fn set(handle: Handle) {
    let _ = HANDLE.set(handle);
}

fn handle() -> Handle {
    HANDLE.get().cloned().unwrap_or_else(Handle::current)
}

pub fn spawn(task: impl Future<Output = ()> + Send + 'static) {
    handle().spawn(task);
}

pub fn spawn_blocking(task: impl FnOnce() + Send + 'static) {
    handle().spawn_blocking(task);
}
