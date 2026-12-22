//! The cover pipeline: download, decode and scale off the UI thread, then hand
//! back a small texture.
//!
//! A bounded pool of workers serves the **newest** request first (the row the hand
//! just scrolled to, not the one it left), and a job whose row is no longer near
//! the screen is dropped before it costs anything.

use std::collections::{HashMap, HashSet};
use std::io::{BufReader, Cursor};
use std::sync::{Arc, Condvar, Mutex, mpsc};
use std::time::Duration;

use eframe::egui::{ColorImage, Context, TextureHandle, TextureOptions};
use fast_image_resize::images::Image;
use fast_image_resize::{PixelType, ResizeOptions, Resizer};

/// A 36-point cover at up to 2x scale.
const OUT_PX: u32 = 72;
const UPLOADS_PER_FRAME: usize = 6;
/// Textures kept before the ones off screen are dropped.
const KEEP: usize = 400;

#[derive(Default)]
struct Queue {
    jobs: Vec<String>,
    wanted: HashSet<String>,
}

#[derive(Default)]
struct Shared {
    queue: Mutex<Queue>,
    cv: Condvar,
}

pub struct Covers {
    shared: Arc<Shared>,
    rx: mpsc::Receiver<(String, Option<ColorImage>)>,
    asked: HashSet<String>,
    /// `None` for a cover that failed: not asked for again.
    ready: HashMap<String, Option<TextureHandle>>,
    seen: HashSet<String>,
}

fn decode(bytes: Vec<u8>, resizer: &mut Resizer) -> Option<ColorImage> {
    let options = zune_jpeg::zune_core::options::DecoderOptions::default()
        .jpeg_set_out_colorspace(zune_jpeg::zune_core::colorspace::ColorSpace::RGB);
    let mut dec = zune_jpeg::JpegDecoder::new_with_options(BufReader::new(Cursor::new(bytes)), options);
    let rgb = dec.decode().ok()?;
    let (w, h) = dec.dimensions()?;
    let src = Image::from_vec_u8(w as u32, h as u32, rgb, PixelType::U8x3).ok()?;
    let mut dst = Image::new(OUT_PX, OUT_PX, PixelType::U8x3);
    resizer.resize(&src, &mut dst, &ResizeOptions::new()).ok()?;
    let mut rgba = Vec::with_capacity((OUT_PX * OUT_PX * 4) as usize);
    for p in dst.buffer().chunks_exact(3) {
        rgba.extend_from_slice(&[p[0], p[1], p[2], 255]);
    }
    Some(ColorImage::from_rgba_unmultiplied([OUT_PX as usize; 2], &rgba))
}

impl Covers {
    pub fn new(ctx: &Context, workers: usize) -> Self {
        let shared = Arc::new(Shared::default());
        let (tx, rx) = mpsc::channel();
        for _ in 0..workers {
            let (shared, tx, ctx) = (shared.clone(), tx.clone(), ctx.clone());
            std::thread::spawn(move || {
                // Built on this thread: a blocking client carries its own runtime.
                let Ok(client) = reqwest::blocking::Client::builder()
                    .timeout(Duration::from_secs(15))
                    .build()
                else {
                    return;
                };
                let mut resizer = Resizer::new();
                loop {
                    let url = {
                        let mut q = shared.queue.lock().unwrap();
                        loop {
                            if let Some(url) = q.jobs.pop() {
                                if q.wanted.contains(&url) {
                                    break url;
                                }
                                continue;
                            }
                            q = shared.cv.wait(q).unwrap();
                        }
                    };
                    let image = client
                        .get(&url)
                        .send()
                        .ok()
                        .filter(|r| r.status().is_success())
                        .and_then(|r| r.bytes().ok())
                        .and_then(|b| decode(b.to_vec(), &mut resizer));
                    if tx.send((url, image)).is_err() {
                        return;
                    }
                    ctx.request_repaint();
                }
            });
        }
        Self { shared, rx, asked: HashSet::new(), ready: HashMap::new(), seen: HashSet::new() }
    }

    /// Call once per frame, before drawing: takes a few finished covers.
    pub fn begin(&mut self, ctx: &Context) {
        for n in 0..UPLOADS_PER_FRAME {
            let Ok((url, image)) = self.rx.try_recv() else { break };
            self.asked.remove(&url);
            let texture = image.map(|i| ctx.load_texture(url.clone(), i, TextureOptions::LINEAR));
            self.ready.insert(url, texture);
            if n + 1 == UPLOADS_PER_FRAME {
                ctx.request_repaint();
            }
        }
        self.seen.clear();
    }

    /// The cover for `url`, asking for it if it is not there yet.
    pub fn get(&mut self, url: &str) -> Option<TextureHandle> {
        self.seen.insert(url.to_owned());
        self.ready.get(url).cloned().flatten()
    }

    /// Call once per frame, after drawing: queues what was asked for and missing.
    pub fn end(&mut self) {
        let mut q = self.shared.queue.lock().unwrap();
        q.wanted = self.seen.clone();
        // What a worker will drop has to be asked again if it comes back.
        self.asked.retain(|url| q.wanted.contains(url));
        let mut any = false;
        for url in &self.seen {
            if !self.ready.contains_key(url) && self.asked.insert(url.clone()) {
                q.jobs.push(url.clone());
                any = true;
            }
        }
        drop(q);
        if any {
            self.shared.cv.notify_all();
        }
        if self.ready.len() > KEEP {
            let seen = &self.seen;
            self.ready.retain(|url, _| seen.contains(url));
        }
    }
}
