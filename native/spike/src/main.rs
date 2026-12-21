//! Phase 1 spike of the native rewrite (docs/plans/native-ui.md).
//!
//! This is not the app. It is the smallest thing that can answer the plan's gate:
//! *can egui hold the targets in the table with the screens that cost the most?*
//! So it draws exactly those: a library rail, a 5 000-row list with covers, a
//! player bar that moves while it "plays", and a menu that opens over the list.
//!
//! The covers are generated, not downloaded: the spike measures the UI and the
//! texture cache, not the network. They are made on demand, a few per frame, and
//! dropped when the row is far away, which is the same shape the real image
//! pipeline will have (decode off-thread, upload a few per frame, cap the cache).
//!
//! Nothing here draws unless something changed. While "playing" the bar asks for
//! a repaint twice a second, like the webview app does, and nothing else does.

#[cfg(feature = "mimalloc")]
#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

mod glass;
mod images;

use std::collections::HashMap;
use std::time::{Duration, Instant};

use eframe::egui::{
    self, Color32, CornerRadius, FontId, Rect, RichText, Sense, Stroke, TextureHandle,
    TextureOptions, Vec2, load::SizedTexture,
};

const ROWS: usize = 5_000;
const ROW_H: f32 = 48.0;
const COVER_DRAW: f32 = 36.0;
/// New covers uploaded per frame. A real decoder runs off-thread and hands back a
/// few finished images per frame; this is the same budget without the thread.
const UPLOADS_PER_FRAME: usize = 6;
/// Covers kept alive. Rows farther than this from the screen are dropped.
const KEEP_COVERS: usize = 300;

const INK: Color32 = Color32::from_rgb(0xEC, 0xE8, 0xDF);
const INK_DIM: Color32 = Color32::from_rgb(0x9A, 0x97, 0x90);
const GROUND: Color32 = Color32::from_rgb(0x0A, 0x0A, 0x0B);
const SURFACE: Color32 = Color32::from_rgba_premultiplied(0x16, 0x16, 0x18, 0xFF);

fn main() -> eframe::Result {
    let started = Instant::now();
    let autoscroll = std::env::var_os("STAR_SPIKE_AUTOSCROLL").is_some();
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_title("Star Music spike")
            .with_inner_size([1130.0, 752.0]),
        ..Default::default()
    };
    eframe::run_native(
        "star-spike",
        options,
        Box::new(move |cc| Ok(Box::new(Spike::new(cc, started, autoscroll)))),
    )
}

struct Spike {
    started: Instant,
    first_frame_logged: bool,
    glass: glass::Glass,
    glass_on: bool,
    playing: bool,
    position: f64,
    last_tick: Option<f64>,
    selected: Option<usize>,
    covers: HashMap<usize, TextureHandle>,
    loader: images::Loader,
    /// Autoscroll for measuring: the same 160 steps the webview test does.
    autoscroll: Option<Autoscroll>,
}

struct Autoscroll {
    step: u32,
    frame_ms: Vec<f32>,
    last: Instant,
}

impl Spike {
    fn new(cc: &eframe::CreationContext<'_>, started: Instant, autoscroll: bool) -> Self {
        let mut visuals = egui::Visuals::dark();
        visuals.panel_fill = GROUND;
        visuals.window_fill = SURFACE;
        visuals.override_text_color = Some(INK);
        visuals.widgets.hovered.bg_fill = Color32::from_white_alpha(14);
        cc.egui_ctx.set_visuals(visuals);
        install_fonts(&cc.egui_ctx);
        Self {
            started,
            first_frame_logged: false,
            glass: glass::Glass::default(),
            glass_on: std::env::var_os("STAR_SPIKE_NOGLASS").is_none(),
            playing: std::env::var_os("STAR_SPIKE_PLAY").is_some(),
            position: 0.0,
            last_tick: None,
            selected: None,
            covers: HashMap::new(),
            loader: images::Loader::new(
                &cc.egui_ctx,
                std::env::var("STAR_SPIKE_IMG")
                    .ok()
                    .and_then(|v| v.parse().ok())
                    .unwrap_or(64),
                2,
            ),
            autoscroll: autoscroll.then(|| Autoscroll {
                step: 0,
                frame_ms: Vec::new(),
                last: Instant::now(),
            }),
        }
    }
}

/// The three faces of DESIGN.md, embedded: DM Sans for text, Syne for headings and
/// DM Mono for figures. They are variable fonts and egui draws their default
/// instance, so the weights are not all there yet; this measures the weight of
/// shipping them (and of shaping their glyphs), not the final look.
fn install_fonts(ctx: &egui::Context) {
    use std::sync::Arc;
    let mut fonts = egui::FontDefinitions::default();
    for (name, bytes) in [
        ("dm-sans", &include_bytes!("../assets/fonts/DMSans.ttf")[..]),
        ("syne", &include_bytes!("../assets/fonts/Syne.ttf")[..]),
        (
            "dm-mono",
            &include_bytes!("../assets/fonts/DMMono-Regular.ttf")[..],
        ),
    ] {
        fonts.font_data.insert(
            name.to_owned(),
            Arc::new(egui::FontData::from_static(bytes)),
        );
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
    fonts.families.insert(
        display_family(),
        vec!["syne".to_owned(), "dm-sans".to_owned()],
    );
    ctx.set_fonts(fonts);
}

fn display_family() -> egui::FontFamily {
    egui::FontFamily::Name("display".into())
}

fn mmss(secs: f64) -> String {
    let s = secs as u64;
    format!("{}:{:02}", s / 60, s % 60)
}

impl eframe::App for Spike {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        let frame_start = Instant::now();
        let ctx = ui.ctx().clone();

        if !self.first_frame_logged {
            self.first_frame_logged = true;
            println!("first-frame-ms {}", self.started.elapsed().as_millis());
            if std::env::var_os("STAR_SPIKE_EXIT_AFTER_FIRST").is_some() {
                ctx.send_viewport_cmd(egui::ViewportCommand::Close);
            }
        }

        // The progress bar moves 2 times a second, and only while playing. Between
        // those ticks nothing asks for a frame, so the process sleeps.
        let now = ui.input(|i| i.time);
        if self.playing {
            if let Some(last) = self.last_tick {
                self.position = (self.position + (now - last)).min(214.0);
            }
            self.last_tick = Some(now);
            ctx.request_repaint_after(Duration::from_millis(500));
        } else {
            self.last_tick = None;
        }

        egui::Panel::left("library")
            .default_size(240.0)
            .show(ui, |ui| {
                ui.add_space(12.0);
                ui.label(RichText::new("Your playlists").size(11.0).color(INK_DIM));
                for n in 1..=24 {
                    ui.add_space(4.0);
                    ui.label(format!("Playlist {n}"));
                }
            });

        egui::Panel::bottom("player")
            .exact_size(84.0)
            .show(ui, |ui| self.player_bar(ui));

        egui::CentralPanel::default().show(ui, |ui| self.list(ui));

        self.floating_card(&ctx);

        // The worst case on purpose: a frame every refresh, forever. It is what one
        // looping dot did to the webview's blur, and it is the number that says what
        // the glass costs when something keeps moving under it.
        if std::env::var_os("STAR_SPIKE_CONTINUOUS").is_some() {
            ctx.request_repaint();
        }

        if let Some(auto) = self.autoscroll.as_mut() {
            let dt = auto.last.elapsed().as_secs_f32() * 1000.0;
            auto.last = Instant::now();
            auto.frame_ms.push(dt);
            auto.step += 1;
            if auto.step >= 160 {
                let mut v = auto.frame_ms.clone();
                v.sort_by(|a, b| a.partial_cmp(b).unwrap());
                let sum: f32 = v.iter().sum();
                println!(
                    "autoscroll frames {} mean-ms {:.2} p99-ms {:.2} worst-ms {:.2} long>16ms {}",
                    v.len(),
                    sum / v.len() as f32,
                    v[(v.len() as f32 * 0.99) as usize - 1],
                    v[v.len() - 1],
                    v.iter().filter(|m| **m > 16.7).count()
                );
                println!(
                    "images source-px {} {}",
                    self.loader.source_px,
                    self.loader.report()
                );
                ctx.send_viewport_cmd(egui::ViewportCommand::Close);
            } else {
                ctx.request_repaint();
            }
        }
        if std::env::var_os("STAR_SPIKE_LOG_UI").is_some() {
            println!("ui-us {}", frame_start.elapsed().as_micros());
        }
    }
}

impl Spike {
    /// A floating card over the list, like the queue or a menu in the real app: the
    /// one place the glass is on screen while the list under it moves.
    #[allow(deprecated)]
    fn floating_card(&self, ctx: &egui::Context) {
        let screen = ctx.content_rect();
        let size = Vec2::new(320.0, 420.0);
        let pos = egui::pos2(screen.left() + 150.0, screen.top() + 60.0);
        egui::Area::new(egui::Id::new("card"))
            .order(egui::Order::Foreground)
            .fixed_pos(pos)
            .show(ctx, |ui| {
                let (rect, _) = ui.allocate_exact_size(size, Sense::hover());
                if self.glass_on {
                    self.glass.paint(
                        ui,
                        rect,
                        16.0,
                        Color32::from_rgba_unmultiplied(255, 255, 255, 22),
                    );
                } else {
                    ui.painter().rect_filled(
                        rect,
                        CornerRadius::same(16),
                        Color32::from_rgba_unmultiplied(20, 20, 22, 235),
                    );
                }
                let mut inner = ui.new_child(egui::UiBuilder::new().max_rect(rect.shrink(16.0)));
                inner.label(RichText::new("Queue").font(FontId::new(16.0, display_family())));
                inner.add_space(8.0);
                for n in 1..=12 {
                    inner.label(RichText::new(format!("Up next {n}")).color(INK_DIM));
                    inner.add_space(4.0);
                }
            });
    }

    fn player_bar(&mut self, ui: &mut egui::Ui) {
        ui.horizontal_centered(|ui| {
            ui.add_space(16.0);
            let (rect, _) = ui.allocate_exact_size(Vec2::splat(52.0), Sense::hover());
            ui.painter()
                .rect_filled(rect, CornerRadius::same(6), Color32::from_rgb(40, 60, 90));
            ui.add_space(8.0);
            ui.vertical(|ui| {
                ui.add_space(14.0);
                let title = self.selected.map_or_else(
                    || "Nothing playing".to_owned(),
                    |i| format!("Song {}", i + 1),
                );
                ui.label(RichText::new(title).font(FontId::proportional(14.0)));
                ui.label(RichText::new("Artist").size(12.0).color(INK_DIM));
            });
            ui.add_space(24.0);

            let label = if self.playing { "Pause" } else { "Play" };
            if ui.button(label).clicked() {
                self.playing = !self.playing;
            }
            ui.add_space(8.0);
            ui.label(RichText::new(mmss(self.position)).color(INK_DIM));

            // Progress is drawn by hand: a bar of two rects, no widget tree.
            let (rect, _) = ui.allocate_exact_size(Vec2::new(360.0, 14.0), Sense::hover());
            let track = Rect::from_center_size(rect.center(), Vec2::new(rect.width(), 4.0));
            ui.painter()
                .rect_filled(track, CornerRadius::same(2), Color32::from_white_alpha(30));
            let done = track.width() * (self.position / 214.0) as f32;
            ui.painter().rect_filled(
                Rect::from_min_size(track.min, Vec2::new(done, 4.0)),
                CornerRadius::same(2),
                INK,
            );
            ui.label(RichText::new("3:34").color(INK_DIM));

            ui.add_space(24.0);
            let more = ui.button("···");
            egui::Popup::menu(&more).show(|ui| {
                ui.set_min_width(180.0);
                for item in [
                    "Add to queue",
                    "Add to playlist",
                    "Go to artist",
                    "Go to album",
                ] {
                    let _ = ui.button(item);
                }
            });
        });
    }

    fn list(&mut self, ui: &mut egui::Ui) {
        let ctx = ui.ctx().clone();
        ui.add_space(8.0);
        ui.label(RichText::new("5 000 songs").font(FontId::new(22.0, display_family())));
        ui.add_space(8.0);

        // Finished covers become textures, a few per frame. The rest wait for the next
        // frame instead of making this one late.
        for n in 0..UPLOADS_PER_FRAME {
            let Some(done) = self.loader.try_recv() else {
                break;
            };
            self.covers.insert(
                done.row,
                ctx.load_texture(
                    format!("cover-{}", done.row),
                    done.image,
                    TextureOptions::LINEAR,
                ),
            );
            if n + 1 == UPLOADS_PER_FRAME {
                ctx.request_repaint();
            }
        }

        let mut visible = 0..0;
        let mut area = egui::ScrollArea::vertical().auto_shrink([false, false]);
        if let Some(auto) = &self.autoscroll {
            // Down and back up, 40 steps of 90px each way, like the webview measurement.
            let (leg, k) = (auto.step / 40, (auto.step % 40) as f32);
            let steps = if leg % 2 == 0 { k } else { 40.0 - k };
            area = area.vertical_scroll_offset(steps * 90.0);
        }
        area.show_rows(ui, ROW_H, ROWS, |ui, range| {
            visible = range.clone();
            let mut missing = Vec::new();
            let near = range.start.saturating_sub(20)..(range.end + 20).min(ROWS);
            for row in range {
                let (rect, resp) =
                    ui.allocate_exact_size(Vec2::new(ui.available_width(), ROW_H), Sense::click());
                if !ui.is_rect_visible(rect) {
                    continue;
                }
                if resp.hovered() || self.selected == Some(row) {
                    ui.painter().rect_filled(
                        rect,
                        CornerRadius::same(6),
                        Color32::from_white_alpha(if self.selected == Some(row) { 18 } else { 10 }),
                    );
                }
                if resp.clicked() {
                    self.selected = Some(row);
                    self.playing = true;
                    self.position = 0.0;
                }

                let cover = Rect::from_min_size(
                    rect.min + Vec2::new(12.0, (ROW_H - COVER_DRAW) / 2.0),
                    Vec2::splat(COVER_DRAW),
                );
                if let Some(tex) = self.covers.get(&row) {
                    egui::Image::new(SizedTexture::new(tex.id(), Vec2::splat(COVER_DRAW)))
                        .corner_radius(CornerRadius::same(4))
                        .paint_at(ui, cover);
                } else {
                    ui.painter().rect_filled(
                        cover,
                        CornerRadius::same(4),
                        Color32::from_white_alpha(10),
                    );
                    missing.push(row);
                }

                let painter = ui.painter();
                painter.text(
                    rect.min + Vec2::new(60.0, 10.0),
                    egui::Align2::LEFT_TOP,
                    format!("Song {}", row + 1),
                    FontId::proportional(14.0),
                    INK,
                );
                painter.text(
                    rect.min + Vec2::new(60.0, 28.0),
                    egui::Align2::LEFT_TOP,
                    "Artist name",
                    FontId::proportional(12.0),
                    INK_DIM,
                );
                painter.text(
                    rect.right_center() - Vec2::new(16.0, 0.0),
                    egui::Align2::RIGHT_CENTER,
                    "3:34",
                    FontId::monospace(12.0),
                    INK_DIM,
                );
                painter.line_segment(
                    [rect.left_bottom(), rect.right_bottom()],
                    Stroke::new(1.0, Color32::from_white_alpha(8)),
                );
            }
            self.loader.want(near, missing.into_iter());
        });

        // Far rows lose their cover. Keeps the cache bounded however long the list is.
        if self.covers.len() > KEEP_COVERS {
            let mid = (visible.start + visible.end) / 2;
            self.covers
                .retain(|row, _| row.abs_diff(mid) <= KEEP_COVERS / 2);
        }
    }
}
