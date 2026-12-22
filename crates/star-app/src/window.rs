//! The window: a library rail, the open list, the player bar and the queue.

use std::sync::mpsc::{Receiver, Sender, channel};
use std::time::Duration;

use eframe::egui::{
    self, Color32, CornerRadius, FontId, Rect, RichText, Sense, Vec2, load::SizedTexture,
};
use star_core::models::{Playlist, Track};
use star_core::playback::{self, PlaybackStatus};
use star_ui::glass::Glass;
use star_ui::images::Covers;
use star_ui::text::{self, Text};
use star_ui::theme::{self, INK, INK_DIM};

use crate::backend::{self, Message, Source};
use crate::host::Native;

const ROW_H: f32 = 48.0;
const COVER: f32 = 36.0;

pub struct Window {
    host: Native,
    tx: Sender<Message>,
    rx: Receiver<Message>,
    text: Text,
    covers: Covers,
    glass: Glass,
    playlists: Vec<Playlist>,
    open: Source,
    tracks: Vec<Track>,
    loading: bool,
    signed_out: bool,
    error: Option<String>,
    /// What plays after the current song: the list it was started from.
    queue: Vec<Track>,
    at: usize,
    show_queue: bool,
    /// A song was asked for and has not been heard yet: until it is, the state
    /// still describes the one before, finished.
    starting: bool,
}

fn cover_url(track: &Track) -> Option<&str> {
    track.album.as_ref()?.images.first().map(|i| i.url.as_str())
}

fn artists(track: &Track) -> String {
    track.artists.iter().map(|a| a.name.as_str()).collect::<Vec<_>>().join(", ")
}

fn paint_cover(ui: &egui::Ui, covers: &mut Covers, url: Option<&str>, rect: Rect) {
    match url.and_then(|u| covers.get(u)) {
        Some(texture) => {
            egui::Image::new(SizedTexture::new(texture.id(), rect.size()))
                .corner_radius(CornerRadius::same(4))
                .paint_at(ui, rect);
        }
        None => {
            ui.painter()
                .rect_filled(rect, CornerRadius::same(4), Color32::from_white_alpha(10));
        }
    }
}

/// One line cut at `width`, so a long title never runs over the duration.
fn line(ui: &egui::Ui, at: egui::Pos2, width: f32, value: &str, font: FontId, colour: Color32) {
    let mut job = egui::text::LayoutJob::simple_singleline(value.to_owned(), font, colour);
    job.wrap = egui::text::TextWrapping::truncate_at_width(width);
    let galley = ui.painter().layout_job(job);
    ui.painter().galley(at, galley, colour);
}

impl Window {
    pub fn new(cc: &eframe::CreationContext<'_>) -> Self {
        theme::install(&cc.egui_ctx);
        let host = Native::new(cc.egui_ctx.clone());
        let (tx, rx) = channel();
        backend::start(&host, tx.clone());
        backend::load(&host, tx.clone(), Source::Liked);
        playback::watch(host.clone());
        let locale = sys_locale::get_locale().unwrap_or_default();
        Self {
            covers: Covers::new(&cc.egui_ctx, 4),
            host,
            tx,
            rx,
            text: text::of(&locale),
            glass: Glass::default(),
            playlists: Vec::new(),
            open: Source::Liked,
            tracks: Vec::new(),
            loading: true,
            signed_out: false,
            error: None,
            queue: Vec::new(),
            at: 0,
            show_queue: false,
            starting: false,
        }
    }

    fn receive(&mut self) {
        while let Ok(message) = self.rx.try_recv() {
            match message {
                Message::SignedOut => {
                    self.signed_out = true;
                    self.loading = false;
                }
                Message::Playlists(list) => self.playlists = list,
                // A list asked for before the last click is not the open one.
                Message::Tracks(source, tracks) if source == self.open => {
                    self.tracks = tracks;
                    self.loading = false;
                }
                Message::Tracks(..) => {}
                Message::Failed(code) => {
                    self.error = Some(code);
                    self.loading = false;
                }
            }
        }
    }

    fn open(&mut self, source: Source) {
        self.open = source.clone();
        self.tracks.clear();
        self.loading = true;
        self.error = None;
        backend::load(&self.host, self.tx.clone(), source);
    }

    fn start_at(&mut self, at: usize) {
        let Some(track) = self.queue.get(at) else { return };
        self.at = at;
        self.error = None;
        self.starting = true;
        backend::play(
            &self.host,
            self.tx.clone(),
            track.id.clone(),
            track.duration_ms.unwrap_or(0),
        );
    }

    /// Move on when the song ran to its end.
    fn advance(&mut self, status: &PlaybackStatus) {
        let current = self.queue.get(self.at).map(|t| t.id.as_str());
        if status.playing {
            self.starting = false;
        }
        if !self.starting
            && status.finished
            && status.track_id.as_deref() == current
            && self.at + 1 < self.queue.len()
        {
            self.start_at(self.at + 1);
        }
    }

    fn rail(&mut self, ui: &mut egui::Ui) {
        ui.add_space(12.0);
        ui.label(RichText::new(self.text.library).font(FontId::new(16.0, theme::display())));
        ui.add_space(8.0);
        let mut clicked = None;
        if ui.selectable_label(self.open == Source::Liked, self.text.liked).clicked() {
            clicked = Some(Source::Liked);
        }
        egui::ScrollArea::vertical().auto_shrink([false, false]).show_rows(
            ui,
            24.0,
            self.playlists.len(),
            |ui, range| {
                for playlist in &self.playlists[range] {
                    let chosen = matches!(&self.open, Source::Playlist(id) if *id == playlist.id);
                    let label = egui::Button::selectable(chosen, &playlist.name).truncate();
                    if ui.add(label).clicked() {
                        clicked = Some(Source::Playlist(playlist.id.clone()));
                    }
                }
            },
        );
        if let Some(source) = clicked {
            self.open(source);
        }
    }

    fn list(&mut self, ui: &mut egui::Ui, status: &PlaybackStatus) {
        let title = match &self.open {
            Source::Liked => self.text.liked.to_owned(),
            Source::Playlist(id) => self
                .playlists
                .iter()
                .find(|p| p.id == *id)
                .map(|p| p.name.clone())
                .unwrap_or_default(),
        };
        ui.add_space(8.0);
        ui.label(RichText::new(title).font(FontId::new(22.0, theme::display())));
        if let Some(code) = &self.error {
            ui.label(RichText::new(format!("{} ({code})", self.text.failed)).color(INK_DIM));
        }
        ui.add_space(8.0);
        if self.signed_out || self.loading || self.tracks.is_empty() {
            let message = if self.signed_out {
                self.text.signed_out
            } else if self.loading {
                self.text.loading
            } else {
                self.text.empty
            };
            ui.label(RichText::new(message).color(INK_DIM));
            return;
        }

        let mut play = None;
        let mut next = None;
        egui::ScrollArea::vertical().auto_shrink([false, false]).show_rows(
            ui,
            ROW_H,
            self.tracks.len(),
            |ui, range| {
                for row in range {
                    let track = &self.tracks[row];
                    let (rect, resp) = ui
                        .allocate_exact_size(Vec2::new(ui.available_width(), ROW_H), Sense::click());
                    let playing = status.track_id.as_deref() == Some(track.id.as_str());
                    if resp.hovered() || playing {
                        let alpha = if playing { 18 } else { 10 };
                        ui.painter().rect_filled(
                            rect,
                            CornerRadius::same(6),
                            Color32::from_white_alpha(alpha),
                        );
                    }
                    if resp.double_clicked() {
                        play = Some(row);
                    }
                    egui::Popup::context_menu(&resp).show(|ui| {
                        ui.set_min_width(180.0);
                        if ui.button(self.text.play_now).clicked() {
                            play = Some(row);
                        }
                        if ui.button(self.text.play_next).clicked() {
                            next = Some(row);
                        }
                    });
                    let cover = Rect::from_min_size(
                        rect.min + Vec2::new(12.0, (ROW_H - COVER) / 2.0),
                        Vec2::splat(COVER),
                    );
                    paint_cover(ui, &mut self.covers, cover_url(track), cover);
                    let width = (rect.width() - 130.0).max(40.0);
                    line(ui, rect.min + Vec2::new(60.0, 8.0), width, &track.name, FontId::proportional(14.0), INK);
                    line(ui, rect.min + Vec2::new(60.0, 27.0), width, &artists(track), FontId::proportional(12.0), INK_DIM);
                    ui.painter().text(
                        rect.right_center() - Vec2::new(16.0, 0.0),
                        egui::Align2::RIGHT_CENTER,
                        theme::mmss(track.duration_ms.unwrap_or(0)),
                        FontId::monospace(12.0),
                        INK_DIM,
                    );
                }
            },
        );
        if let Some(row) = play {
            self.queue = self.tracks.clone();
            self.start_at(row);
        }
        if let Some(row) = next {
            let track = self.tracks[row].clone();
            if self.queue.is_empty() {
                self.queue = vec![track];
                self.start_at(0);
            } else {
                self.queue.insert(self.at + 1, track);
            }
        }
    }

    fn bar(&mut self, ui: &mut egui::Ui, status: &PlaybackStatus) {
        let current = self.queue.get(self.at).cloned();
        ui.horizontal_centered(|ui| {
            ui.add_space(16.0);
            let (rect, _) = ui.allocate_exact_size(Vec2::splat(52.0), Sense::hover());
            paint_cover(ui, &mut self.covers, current.as_ref().and_then(cover_url), rect);
            let (info, _) = ui.allocate_exact_size(Vec2::new(200.0, 52.0), Sense::hover());
            match &current {
                Some(track) => {
                    line(ui, info.min + Vec2::new(0.0, 8.0), 200.0, &track.name, FontId::proportional(14.0), INK);
                    line(ui, info.min + Vec2::new(0.0, 29.0), 200.0, &artists(track), FontId::proportional(12.0), INK_DIM);
                }
                None => line(ui, info.min + Vec2::new(0.0, 18.0), 200.0, self.text.nothing_playing, FontId::proportional(13.0), INK_DIM),
            }

            if ui.add_enabled(self.at > 0, egui::Button::new(self.text.previous)).clicked() {
                self.start_at(self.at - 1);
            }
            let label = if status.playing || status.loading { self.text.pause } else { self.text.play };
            if ui.add_enabled(current.is_some(), egui::Button::new(label)).clicked() {
                backend::toggle(&self.host);
            }
            if ui.add_enabled(self.at + 1 < self.queue.len(), egui::Button::new(self.text.next)).clicked() {
                self.start_at(self.at + 1);
            }

            ui.label(RichText::new(theme::mmss(status.position_ms)).color(INK_DIM));
            let width = (ui.available_width() - 330.0).max(80.0);
            let (rect, resp) = ui.allocate_exact_size(Vec2::new(width, 16.0), Sense::click());
            let track = Rect::from_center_size(rect.center(), Vec2::new(rect.width(), 4.0));
            let done = status.position_ms as f32 / status.duration_ms.max(1) as f32;
            ui.painter().rect_filled(track, CornerRadius::same(2), Color32::from_white_alpha(30));
            ui.painter().rect_filled(
                Rect::from_min_size(track.min, Vec2::new(track.width() * done.min(1.0), 4.0)),
                CornerRadius::same(2),
                INK,
            );
            if let Some(pos) = resp.interact_pointer_pos().filter(|_| resp.clicked()) {
                let to = ((pos.x - track.left()) / track.width()).clamp(0.0, 1.0);
                let ms = (to * status.duration_ms as f32) as u32;
                if let Err(code) = playback::seek(&self.host.state.playback, ms) {
                    log::warn!("no se pudo saltar: {code}");
                }
            }
            ui.label(RichText::new(theme::mmss(status.duration_ms)).color(INK_DIM));

            let mut volume = f32::from(status.volume) / 655.35;
            let slider = egui::Slider::new(&mut volume, 0.0..=100.0).show_value(false);
            if ui.add(slider).on_hover_text(self.text.volume).changed() {
                playback::set_volume(&self.host.state.playback, (volume * 655.35) as u16);
            }
            ui.toggle_value(&mut self.show_queue, self.text.queue);
        });
    }

    /// The one surface with real glass: it floats over the list.
    fn queue_card(&mut self, ctx: &egui::Context) {
        let screen = ctx.content_rect();
        let size = Vec2::new(320.0, (screen.height() - 140.0).max(160.0));
        let pos = egui::pos2(screen.right() - size.x - 16.0, screen.top() + 24.0);
        egui::Area::new(egui::Id::unique("queue"))
            .order(egui::Order::Foreground)
            .fixed_pos(pos)
            .show(ctx, |ui| {
                let (rect, _) = ui.allocate_exact_size(size, Sense::click());
                self.glass
                    .paint(ui, rect, 16.0, Color32::from_rgba_unmultiplied(255, 255, 255, 22));
                let mut inner = ui.new_child(egui::UiBuilder::new().max_rect(rect.shrink(16.0)));
                inner.label(RichText::new(self.text.queue).font(FontId::new(16.0, theme::display())));
                inner.add_space(8.0);
                let fit = ((size.y - 70.0) / 22.0) as usize;
                for track in self.queue.iter().skip(self.at + 1).take(fit) {
                    inner.add(egui::Label::new(&track.name).truncate());
                }
            });
    }
}

impl eframe::App for Window {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        let ctx = ui.ctx().clone();
        self.receive();
        let status = self.host.state.playback.status();
        self.advance(&status);
        if status.playing {
            ctx.request_repaint_after(Duration::from_millis(500));
        }
        self.covers.begin(&ctx);

        egui::Panel::left("library").default_size(240.0).show(ui, |ui| self.rail(ui));
        egui::Panel::bottom("player").exact_size(84.0).show(ui, |ui| self.bar(ui, &status));
        egui::CentralPanel::default().show(ui, |ui| self.list(ui, &status));
        if self.show_queue {
            self.queue_card(&ctx);
        }

        self.covers.end();
    }

    fn on_exit(&mut self, _gl: Option<&eframe::glow::Context>) {
        playback::shutdown(&self.host.state.playback);
    }
}
