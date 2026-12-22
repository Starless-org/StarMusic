//! The version a report carries.
//!
//! The number lives in the app's manifests, not in this crate's: the app hands
//! it over first thing, and everything here reads it from one place.

use std::sync::OnceLock;

static VERSION: OnceLock<&'static str> = OnceLock::new();

/// Called by the app before anything can write a report or a crash marker.
pub fn set(version: &'static str) {
    let _ = VERSION.set(version);
}

pub fn version_line() -> String {
    VERSION.get().copied().unwrap_or("0.0.0").to_string()
}
