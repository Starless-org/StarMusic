# native/

Phase 1 of [`docs/plans/native-ui.md`](../docs/plans/native-ui.md): the smallest
egui program that can answer the plan's gate. It is **not the app** and shares no
code with it; it lives in its own Cargo workspace so `src-tauri` and the release
build do not see it.

```powershell
cd native
cargo run --release -p star-spike                       # glow (OpenGL), the default
cargo run --release -p star-spike --no-default-features --features wgpu
cargo run --release -p star-spike --features mimalloc
```

Environment switches, for measuring and nothing else:

| Variable | Does |
|---|---|
| `STAR_SPIKE_EXIT_AFTER_FIRST` | prints `first-frame-ms` (from `main`) and closes |
| `STAR_SPIKE_PLAY` | starts "playing", so the bar asks for a repaint twice a second |
| `STAR_SPIKE_NOGLASS` | draws the floating card as a plain translucent rectangle, for A/B |
| `STAR_SPIKE_CONTINUOUS` | asks for a frame every refresh, forever: the worst case for the glass |
| `STAR_SPIKE_IMG` | source size of the cover JPEGs, `64` (default) or `300` |
| `STAR_SPIKE_AUTOSCROLL` | scrolls 160 steps (40 down, 40 up, twice) and prints the frame times |

`native/target*` is not covered by `scripts/target-gc.ts`; delete it by hand.

## What it draws

A library rail, a 5 000-row list with covers, a player bar that moves while it
plays, and a menu that opens over everything. The covers are real JPEGs
(`images.rs`), decoded off the UI thread and uploaded a few per frame; see below.

## What it does not have yet

Audio, the weak-PC simulator, and glass on the
`wgpu` backend (only `glow` has it so far). So these numbers are a **floor**, not a result: the gate is
only passed when they hold with those in.

## Measured (21 Dec 2026, one machine: 12 cores, 180 Hz display, Windows 11)

| | `glow` | `wgpu` | `glow` + `mimalloc` |
|---|---|---|---|
| Executable | 5.4 MB | 9.8 MB | 5.5 MB |
| First frame, from `main` (warm) | 197–246 ms | 663–666 ms | 195–216 ms |
| First frame, first run after a build (cold disk) | 1 274 ms | 2 256 ms | — |
| Memory, idle (working set / private) | 65 / 63 MB | 151 / 348 MB | 67 / 84 MB |
| CPU, idle, 10 s | 0.00% | 0.00% | 0.00% |
| CPU, "playing" (2 repaints/s), 10 s | 0.00% | 0.94% | 0.63% |
| 160 scroll steps | 5.7–5.8 ms/frame, 1 frame over 16 ms | 5.8–5.9 ms, p99 11–16 ms | 5.7 ms |

- The scroll mean sits on the display's refresh (180 Hz is 5.6 ms): the loop is
  paced by vsync, so read it as "never late", not as "fast". The CPU the process
  spent, about 0.25 s for the 160 frames, is the speed number.
- The single frame over 16 ms is the first one, which compiles shaders and
  uploads the font atlas.
- `wgpu` costs 2.3x the memory and 3x the first frame on this machine. Its case
  is weak integrated GPUs with bad OpenGL drivers, which this machine cannot
  show; that needs a weak PC, not a different build here.
- `mimalloc` did not win: more private memory, and a little CPU from its
  background work. Not adopted.

## The glass (`glass.rs`)

A floating card over the list, blurred behind: copy the pixels under it, a dual
Kawase blur (two downsamples, two upsamples), drawn inside a rounded shape with a
tint. It is a `glow` paint callback, so it sits in the draw order and sees
everything painted before it. It runs only on frames that are drawn.

| `glow`, 12 cores, 180 Hz | glass | no glass (plain translucent rectangle) |
|---|---|---|
| Memory, "playing" (working set) | 92 MB | 72 MB |
| CPU, "playing" (2 repaints/s) | 0.31% | 0.00% |
| 160 scroll steps, CPU | 453–500 ms | 406–438 ms |
| 160 scroll steps, frames over 16 ms | 1 (the first) | 1 (the first) |
| Worst case, a frame every refresh (180/s), CPU | 26.6% of a core | 20.5% |
| Same, GPU (all engines, noisy) | 1.7–3.5% | 1.0–8.3% |

The glass costs about 20 MB of textures, a few percent of a core when something
keeps the window redrawing at full rate, and nothing when the window is idle. The
webview did the equivalent blur at 45-50% of a GPU core for one looping dot. The
GPU counter here is read from Windows' per-process engine counters and moves a
lot between samples, so it says "same order", not a precise ratio.

## Images (`images.rs`)

Two worker threads decode with `zune-jpeg`, scale with `fast_image_resize` (SIMD)
to 72 px, and send back RGBA; the UI uploads at most 6 per frame. The queue serves
the newest request first and drops, before they cost anything, jobs for rows that
are no longer near the screen. The source files are 64 distinct JPEGs written to
the temp directory at the sizes the app asks the CDN for, and rows map onto them
by modulo, so the OS file cache is warm: this is the cost of decoding and scaling,
not of the network.

| Source | Decode + scale per cover (warm) | Memory idle (ws) | 160 scroll steps | Frames over 16 ms |
|---|---|---|---|---|
| 64 px | 0.36 ms | 78 MB | CPU 560–660 ms | 1 (the first) |
| 300 px | 0.9–1.0 ms | 89 MB | CPU 560–690 ms | 1–2 |

The first run after a build decodes at 4–5 ms because the files were just written
and the CPU was cold. A 5 000-song list asks for about 80 covers per screenful of
scrolling, so a full pass costs well under a second of one core. The UI thread
never waits on a decode; the frame times with real images match the ones without.
This is also the argument for asking the CDN for 64 px rows: the 300 px source
costs 2.5x the decode and 1.3x more resident memory for pixels that are drawn at 36.

## Fonts (`assets/fonts/`)

DM Sans (text), Syne (headings) and DM Mono (figures), the three faces of
`DESIGN.md`, embedded with `include_bytes!`: 437 KB of TrueType, each with its
SIL Open Font License file next to it. They are variable fonts and egui draws their
default instance, so the weights of the real design (500, 600, 700) are not there
yet; this measures what shipping and shaping them costs, not the final look.

## Everything together (`glow`, glass, 64 px covers, fonts)

| | Measured | Target in the plan |
|---|---|---|
| Executable | 6.7 MB | < 25 MB |
| First frame, from `main` (warm) | 198–258 ms | < 250 ms |
| Memory, idle (working set / private) | 89 / 85 MB | < 110 MB |
| Memory, "playing" | 93 / 88 MB | < 110 MB |
| CPU, idle | 0.00% | 0% |
| CPU, "playing" | 0.47% | < 0.5% |
| 160 scroll steps | 5.75 ms/frame, p99 6.7–7.4 ms, 1 frame over 16 ms (the first) | 60 fps, no blank frame |

All of them hold on this machine. The weak-PC columns are below.

## The weak PC (`perf/weak-pc.ps1`, `perf/measure-spike.ps1`)

`weak-pc.ps1` starts a program inside a Windows Job Object with two limits: its
affinity (the first N cores) and a **hard CPU cap** (`JOBOBJECT_CPU_RATE_CONTROL`,
`HARD_CAP`) that makes the system stop the process as soon as it has spent its share
of each window. Affinity alone gives fewer cores that each run at full speed; the cap
is what looks like a slower processor. Checked with a 4-thread busy loop under
2 cores at 40%: it used 85% of one core (80% expected).

What it does **not** simulate: the GPU, memory and disk are this machine's. The
"very low" profile of the current app is 2 cores and a 6x slowdown, which is about
17%; the plan's own figure is 25%. Run with
`perf/measure-spike.ps1 <exe> -Cores 2 -Speed 0.25` (`-Cores 0` for no limit).

Same release build as above (`glow`, glass, covers, fonts), 5 runs each:

| 2 cores at… | First frame, from `main` | Idle CPU | "Playing" CPU | Memory (ws / private) | 160 scroll steps (mean, p99) | Frames over 16 ms |
|---|---|---|---|---|---|---|
| no limit | 198–258 ms | 0.00% | 0.47% | 89 / 85 MB | 5.75 ms, 7 ms | 1 |
| 40% | 266–287 ms | 0.00% | 0.47% | 93 / 87 MB | 5.8–5.9 ms, 6.5–8 ms | 1–2 |
| 25% (the plan's) | 261–517 ms | 0.00–6.09% (see below) | 0.31% | 93 / 88 MB | 5.7–6.6 ms, 9–18 ms (one run: 10.4 ms) | 1–4 |
| 17% ("very low") | 378–703 ms | 0.16% | 0.47% | 89 / 84 MB | 6.5–8.3 ms, 8.5–21 ms | 2–3 |

Reading it:

- **Targets held** at the plan's weak profile (25%): first frame under 700 ms in all
  five starts, music well under 2%, memory unchanged, and the mean scroll frame well
  under 16.7 ms. At 17% one scroll run measured a first frame of 703 ms, three
  milliseconds over.
- **The worst frame is the first one**, and it grows with the cap: 44 ms with no
  limit, 115–750 ms at 25% and 17% in a few runs (the 748 ms run also had a 10.4 ms
  mean: something else on the machine took the capped cores' share). It is the frame
  that builds the fonts and the first glass pass; it was never over 16 ms elsewhere.
- **Idle is not always 0% under the cap.** Five 10-second windows at 25% gave
  6.09, 1.25, 0.00, 0.00 and 1.88% (and 0.00 and 0.16 at the other profiles). The
  likely cause is the cover loader still decoding the first 80 images at a quarter of
  the speed after the 5 s wait, but that was **not** checked: one longer wait would
  settle it.
- The GPU was not limited. A weak PC usually has a weak GPU too, and the glass pass
  is the only GPU work here, so this is the column that most needs a real machine.
