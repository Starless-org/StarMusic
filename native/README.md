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
| `STAR_SPIKE_AUTOSCROLL` | scrolls 160 steps (40 down, 40 up, twice) and prints the frame times |

`native/target*` is not covered by `scripts/target-gc.ts`; delete it by hand.

## What it draws

A library rail, a 5 000-row list with covers, a player bar that moves while it
plays, and a menu that opens over everything. Covers are generated, a few per
frame, and dropped when far from the screen: it measures the UI and the texture
cache, not the network or a JPEG decoder.

## What it does not have yet

The glass (blurred backdrop), the real fonts, real image decoding, audio, the
weak-PC simulator. So these numbers are a **floor**, not a result: the gate is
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
