//! The cover pipeline: decode off the UI thread, scale once, hand back small RGBA.
//!
//! This is the shape the real app needs and the webview does not give: a bounded
//! pool of worker threads, a queue that serves the **newest** request first (the
//! row the hand just scrolled to, not the one it left), jobs for rows that are
//! no longer near the screen dropped before they cost anything, and a texture
//! that is a few KB at the size it is drawn.
//!
//! The source files are real JPEGs, written once into the temp directory at the
//! sizes the app asks the CDN for (64 px for rows, 300 px for a card). There are
//! 64 distinct files and rows map onto them by modulo, so the OS file cache is warm:
//! the numbers say what decoding and scaling cost, not what the network does.

use std::collections::HashSet;
use std::io::{BufReader, Cursor};
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, Condvar, Mutex, mpsc};

use eframe::egui::{ColorImage, Context};
use fast_image_resize::images::Image;
use fast_image_resize::{PixelType, ResizeOptions, Resizer};

const VARIANTS: usize = 64;
/// What is drawn: a 36-point cover at up to 2x scale.
pub const OUT_PX: u32 = 72;

pub struct Done {
    pub row: usize,
    pub image: ColorImage,
}

#[derive(Default)]
struct Queue {
    jobs: Vec<usize>,
    wanted: (usize, usize),
}

struct Shared {
    queue: Mutex<Queue>,
    cv: Condvar,
    decode_us: AtomicU64,
    decoded: AtomicU64,
    dropped: AtomicUsize,
}

pub struct Loader {
    shared: Arc<Shared>,
    rx: mpsc::Receiver<Done>,
    asked: HashSet<usize>,
    /// Source size on disk, for the report.
    pub source_px: u32,
}

fn dir(px: u32) -> PathBuf {
    std::env::temp_dir().join(format!("star-spike-covers-{px}"))
}

/// Writes the test JPEGs once. Smooth gradients plus a little noise so the entropy
/// coder has real work to do, like a cover, rather than a flat colour.
fn ensure_files(px: u32) {
    let d = dir(px);
    if d.join(format!("{}.jpg", VARIANTS - 1)).exists() {
        return;
    }
    std::fs::create_dir_all(&d).expect("cover dir");
    for v in 0..VARIANTS {
        let mut rgb = Vec::with_capacity((px * px * 3) as usize);
        let mut seed = 0x9E37_79B9u32.wrapping_mul(v as u32 + 1);
        let hue = (v as f32 * 0.618_034) % 1.0;
        for y in 0..px {
            for x in 0..px {
                seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                let noise = ((seed >> 24) as f32 / 255.0 - 0.5) * 24.0;
                let (fx, fy) = (x as f32 / px as f32, y as f32 / px as f32);
                let wave = ((fx * 9.0 + hue * 6.0).sin() * (fy * 7.0).cos()) * 40.0;
                let base = 90.0 + 70.0 * ((hue + fx * 0.4 + fy * 0.2) % 1.0);
                for k in 0..3 {
                    let ch = base + wave + noise + (k as f32 - 1.0) * 30.0 * hue;
                    rgb.push(ch.clamp(0.0, 255.0) as u8);
                }
            }
        }
        jpeg_encoder::Encoder::new_file(d.join(format!("{v}.jpg")), 82)
            .expect("jpeg file")
            .encode(&rgb, px as u16, px as u16, jpeg_encoder::ColorType::Rgb)
            .expect("jpeg encode");
    }
}

fn decode(row: usize, px: u32, resizer: &mut Resizer) -> Option<ColorImage> {
    let bytes = std::fs::read(dir(px).join(format!("{}.jpg", row % VARIANTS))).ok()?;
    let mut dec = zune_jpeg::JpegDecoder::new(BufReader::new(Cursor::new(bytes)));
    let rgb = dec.decode().ok()?;
    let (w, h) = dec.dimensions()?;
    let (w, h) = (w as u32, h as u32);
    let rgb = if w == OUT_PX && h == OUT_PX {
        rgb
    } else {
        let src = Image::from_vec_u8(w, h, rgb, PixelType::U8x3).ok()?;
        let mut dst = Image::new(OUT_PX, OUT_PX, PixelType::U8x3);
        resizer.resize(&src, &mut dst, &ResizeOptions::new()).ok()?;
        dst.into_vec()
    };
    let mut rgba = Vec::with_capacity((OUT_PX * OUT_PX * 4) as usize);
    for p in rgb.chunks_exact(3) {
        rgba.extend_from_slice(&[p[0], p[1], p[2], 255]);
    }
    Some(ColorImage::from_rgba_unmultiplied(
        [OUT_PX as usize, OUT_PX as usize],
        &rgba,
    ))
}

impl Loader {
    pub fn new(ctx: &Context, source_px: u32, workers: usize) -> Self {
        ensure_files(source_px);
        let shared = Arc::new(Shared {
            queue: Mutex::default(),
            cv: Condvar::new(),
            decode_us: AtomicU64::new(0),
            decoded: AtomicU64::new(0),
            dropped: AtomicUsize::new(0),
        });
        let (tx, rx) = mpsc::channel();
        for _ in 0..workers {
            let (shared, tx, ctx) = (shared.clone(), tx.clone(), ctx.clone());
            std::thread::spawn(move || {
                let mut resizer = Resizer::new();
                loop {
                    let row = {
                        let mut q = shared.queue.lock().unwrap();
                        loop {
                            // Newest first: the last row asked is the one on screen now.
                            if let Some(row) = q.jobs.pop() {
                                let (a, b) = q.wanted;
                                if row >= a && row < b {
                                    break row;
                                }
                                shared.dropped.fetch_add(1, Ordering::Relaxed);
                                continue;
                            }
                            q = shared.cv.wait(q).unwrap();
                        }
                    };
                    let t = std::time::Instant::now();
                    if let Some(image) = decode(row, source_px, &mut resizer) {
                        shared
                            .decode_us
                            .fetch_add(t.elapsed().as_micros() as u64, Ordering::Relaxed);
                        shared.decoded.fetch_add(1, Ordering::Relaxed);
                        if tx.send(Done { row, image }).is_err() {
                            return;
                        }
                        // Wakes the UI only because something arrived to draw.
                        ctx.request_repaint();
                    }
                }
            });
        }
        Self {
            shared,
            rx,
            asked: HashSet::new(),
            source_px,
        }
    }

    /// Tells the pool which rows are near the screen; asks for the ones not asked yet.
    pub fn want(&mut self, near: std::ops::Range<usize>, missing: impl Iterator<Item = usize>) {
        // Asked-for rows that fell out of range were dropped by a worker; forget
        // them so a scroll back asks again.
        self.asked.retain(|r| near.contains(r));
        let mut q = self.shared.queue.lock().unwrap();
        q.wanted = (near.start, near.end);
        let mut any = false;
        for row in missing {
            if self.asked.insert(row) {
                q.jobs.push(row);
                any = true;
            }
        }
        drop(q);
        if any {
            self.shared.cv.notify_all();
        }
    }

    pub fn try_recv(&mut self) -> Option<Done> {
        let d = self.rx.try_recv().ok()?;
        self.asked.remove(&d.row);
        Some(d)
    }

    pub fn report(&self) -> String {
        let n = self.shared.decoded.load(Ordering::Relaxed).max(1);
        format!(
            "decoded {} mean-decode-ms {:.3} dropped-stale {}",
            self.shared.decoded.load(Ordering::Relaxed),
            self.shared.decode_us.load(Ordering::Relaxed) as f64 / n as f64 / 1000.0,
            self.shared.dropped.load(Ordering::Relaxed)
        )
    }
}
