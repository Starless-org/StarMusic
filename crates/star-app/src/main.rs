//! Star Music, native: the first slice of Phase 1. Library, a playlist, the
//! player bar and a menu over the list, with real audio, on top of `star-core`.
//!
//! **Close the Tauri app before running this one.** Two copies on one account
//! fight over the audio keys (see `AGENTS.md`), and this build has no
//! single-instance guard yet.
//!
//! It does not report plays to the account, write the local history or take part
//! in the crash flow.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod backend;
mod host;
mod window;

use eframe::egui;

fn main() -> eframe::Result {
    let runtime = tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .build()
        .expect("no se pudo crear el runtime");
    // librespot builds its sessions on the runtime of the calling thread.
    let _guard = runtime.enter();
    star_core::runtime::set(runtime.handle().clone());
    star_core::version::set(env!("CARGO_PKG_VERSION"));
    star_core::logging::init();

    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_title("Star Music (nativa)")
            .with_inner_size([1130.0, 752.0]),
        ..Default::default()
    };
    eframe::run_native(
        "star-native",
        options,
        Box::new(|cc| Ok(Box::new(window::Window::new(cc)))),
    )
}
