//! Colours, fonts and the few shapes every screen shares.

use std::sync::Arc;

use eframe::egui::{self, Color32};

pub const INK: Color32 = Color32::from_rgb(0xEC, 0xE8, 0xDF);
pub const INK_DIM: Color32 = Color32::from_rgb(0x9A, 0x97, 0x90);
pub const GROUND: Color32 = Color32::from_rgb(0x0A, 0x0A, 0x0B);
pub const SURFACE: Color32 = Color32::from_rgb(0x16, 0x16, 0x18);

/// The heading face (Syne).
pub fn display() -> egui::FontFamily {
    egui::FontFamily::Name("display".into())
}

pub fn install(ctx: &egui::Context) {
    let mut visuals = egui::Visuals::dark();
    visuals.panel_fill = GROUND;
    visuals.window_fill = SURFACE;
    visuals.override_text_color = Some(INK);
    visuals.widgets.hovered.bg_fill = Color32::from_white_alpha(14);
    ctx.set_visuals(visuals);

    // DM Sans for text, Syne for headings, DM Mono for figures. Variable fonts:
    // egui draws their default instance, so the other weights are not there yet.
    let mut fonts = egui::FontDefinitions::default();
    for (name, bytes) in [
        ("dm-sans", &include_bytes!("../assets/fonts/DMSans.ttf")[..]),
        ("syne", &include_bytes!("../assets/fonts/Syne.ttf")[..]),
        ("dm-mono", &include_bytes!("../assets/fonts/DMMono-Regular.ttf")[..]),
    ] {
        fonts.font_data.insert(name.to_owned(), Arc::new(egui::FontData::from_static(bytes)));
    }
    fonts
        .families
        .entry(egui::FontFamily::Proportional)
        .or_default()
        .insert(0, "dm-sans".to_owned());
    fonts
        .families
        .entry(egui::FontFamily::Monospace)
        .or_default()
        .insert(0, "dm-mono".to_owned());
    fonts.families.insert(display(), vec!["syne".to_owned(), "dm-sans".to_owned()]);
    ctx.set_fonts(fonts);
}

/// `m:ss` from milliseconds.
pub fn mmss(ms: u32) -> String {
    let s = ms / 1000;
    format!("{}:{:02}", s / 60, s % 60)
}
