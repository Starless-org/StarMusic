/**
 * Star Music's icons, cut from the approved artwork.
 *
 * The mark is drawn by hand in Affinity, outside the repo, and lands here as
 * `brand/star-music.svg`. This script renders it to `brand/star-music.png` —
 * 2048px, the plate's rounded corners in its alpha — and every icon the app and
 * the site ship comes out of that render.
 *
 * **The SVG in the repo is not the raw export, and two edits matter:**
 * - The ring, bars and wave sit inside one `<g>` scaled 1.28 about the plate's
 *   centre, in two pieces around the plate's light (`_Image4`), which stays
 *   put. The export's mark filled 71% of the plate and was a smudge at 32px.
 * - The ring and the bars had a non-uniform scale on their group. Affinity
 *   draws such a stroke as if the scale did not reach it; resvg (`tauri icon`)
 *   follows the spec and squashed the bars' round caps into flat boxes. The
 *   scale is folded into the coordinates and the widths are kept as written.
 * A fresh export from Affinity needs both again, or the icons come out wrong.
 *
 *   bun run logo          src-tauri/icons, public/star-music.png and the Android launcher
 *   bun run logo:invert   the development icon (colours inverted), into src-tauri/icons-dev
 *
 * The resizing is `tauri icon`'s, the same rasterizer that writes `.ico` and
 * `.icns`. What it does not do is invert, so the development icon is decoded,
 * flipped and re-encoded here: a PNG is zlib and five row filters, and an image
 * library for that would be the heaviest dependency in the repo.
 *
 * **The development icon writes to `icons-dev/`, never to `icons/`.** Clobbering
 * the release set would ship the next version with the development icon, and
 * nobody sees that until someone installs it.
 */

import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync, inflateSync } from "node:zlib";

const ROOT = join(import.meta.dir, "..");
const SVG = join(ROOT, "brand", "star-music.svg");
const MASTER = join(ROOT, "brand", "star-music.png");
const MASTER_SIZE = 2048;
const ICONS = join(ROOT, "src-tauri", "icons");
const ICONS_DEV = join(ROOT, "src-tauri", "icons-dev");
const ANDROID_RES = join(ROOT, "src-tauri", "gen", "android", "app", "src", "main", "res");

/** The plate's own colour, so Android's adaptive mask has nothing white to show at its edge. */
const PLATE = "#1E1E23";

/** What the repo keeps from what `tauri icon` writes; the iOS set and the 64px are not used. */
const KEEP = [
  "32x32.png",
  "128x128.png",
  "128x128@2x.png",
  "icon.png",
  "icon.ico",
  "icon.icns",
  "Square30x30Logo.png",
  "Square44x44Logo.png",
  "Square71x71Logo.png",
  "Square89x89Logo.png",
  "Square107x107Logo.png",
  "Square142x142Logo.png",
  "Square150x150Logo.png",
  "Square284x284Logo.png",
  "Square310x310Logo.png",
  "StoreLogo.png",
];

const ANDROID_DENSITIES = ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"];

function tauriIcon(input: string, out: string, extra: string[] = []): void {
  // Bun itself and no shell: the repo lives in "Star Music", and a shell splits the path at the space.
  const run = spawnSync(process.execPath, ["x", "tauri", "icon", input, "-o", out, ...extra], {
    cwd: ROOT,
    encoding: "utf8",
  });
  // tauri lists every file it writes on stderr; that is noise unless it failed.
  if (run.status !== 0) {
    throw new Error(`tauri icon terminó con ${run.status}\n${run.stderr}`);
  }
}

// ---------------------------------------------------------------------------
// PNG in and out — 8-bit RGBA, not interlaced, which is what the master is
// ---------------------------------------------------------------------------

function decodeRgba(png: Uint8Array): { width: number; height: number; pixels: Uint8Array } {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  let width = 0;
  let height = 0;
  const idat: Uint8Array[] = [];
  for (let at = 8; at < png.length; ) {
    const length = view.getUint32(at);
    const type = String.fromCharCode(...png.subarray(at + 4, at + 8));
    const data = png.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") {
      width = view.getUint32(at + 8);
      height = view.getUint32(at + 12);
      const [depth, colour, , , interlace] = data.subarray(8);
      if (depth !== 8 || colour !== 6 || interlace !== 0) {
        throw new Error("brand/star-music.png tiene que ser RGBA de 8 bits, sin entrelazar");
      }
    } else if (type === "IDAT") idat.push(data);
    at += 12 + length;
  }

  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * 4;
  const pixels = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const row = pixels.subarray(y * stride, (y + 1) * stride);
    const up = y > 0 ? pixels.subarray((y - 1) * stride, y * stride) : new Uint8Array(stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? (row[x - 4] ?? 0) : 0;
      const b = up[x] ?? 0;
      const c = x >= 4 ? (up[x - 4] ?? 0) : 0;
      const value = line[x] ?? 0;
      let predicted = 0;
      if (filter === 1) predicted = a;
      else if (filter === 2) predicted = b;
      else if (filter === 3) predicted = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        predicted = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      row[x] = (value + predicted) & 0xff;
    }
  }
  return { width, height, pixels };
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  let crc = 0xffffffff;
  for (const byte of body) crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}

function encodeRgba(width: number, height: number, pixels: Uint8Array): Buffer {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw.set(pixels.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", new Uint8Array()),
  ]);
}

/** The same artwork on a light plate: colour flipped, alpha kept, so the corners stay round. */
function inverted(png: Uint8Array): Buffer {
  const { width, height, pixels } = decodeRgba(png);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = 255 - (pixels[i] ?? 0);
    pixels[i + 1] = 255 - (pixels[i + 1] ?? 0);
    pixels[i + 2] = 255 - (pixels[i + 2] ?? 0);
  }
  return encodeRgba(width, height, pixels);
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

const dev = process.argv[2] === "--invert";
const scratch = mkdtempSync(join(tmpdir(), "star-music-logo-"));

try {
  // The SVG is the source and the PNG its render, written every run so the two cannot drift apart.
  tauriIcon(SVG, join(scratch, "master"), ["-p", String(MASTER_SIZE)]);
  copyFileSync(join(scratch, "master", `${MASTER_SIZE}x${MASTER_SIZE}.png`), MASTER);

  let source = MASTER;
  if (dev) {
    source = join(scratch, "star-music-dev.png");
    writeFileSync(source, inverted(readFileSync(MASTER)));
  }

  // A manifest and not the bare PNG: it is the only way to give Android its background colour.
  const manifest = join(scratch, "icon.json");
  writeFileSync(manifest, JSON.stringify({ default: source, bg_color: PLATE }));
  const out = join(scratch, "out");
  tauriIcon(manifest, out);

  const target = dev ? ICONS_DEV : ICONS;
  mkdirSync(target, { recursive: true });
  for (const name of KEEP) copyFileSync(join(out, name), join(target, name));
  console.log(`${KEEP.length} íconos en ${dev ? "src-tauri/icons-dev" : "src-tauri/icons"}`);

  if (!dev) {
    // One raster for the webview: the sign-in mark (64px CSS, so 256 covers a 4x screen) and the favicon.
    tauriIcon(MASTER, join(scratch, "public"), ["-p", "256"]);
    mkdirSync(join(ROOT, "public"), { recursive: true });
    copyFileSync(join(scratch, "public", "256x256.png"), join(ROOT, "public", "star-music.png"));
    console.log("public/star-music.png");

    const android = join(out, "android");
    for (const density of ANDROID_DENSITIES) {
      for (const name of [
        "ic_launcher.png",
        "ic_launcher_round.png",
        "ic_launcher_foreground.png",
      ]) {
        copyFileSync(
          join(android, `mipmap-${density}`, name),
          join(ANDROID_RES, `mipmap-${density}`, name),
        );
      }
    }
    for (const name of ["ic_launcher.xml", "ic_launcher_round.xml"]) {
      copyFileSync(
        join(android, "mipmap-anydpi-v26", "ic_launcher.xml"),
        join(ANDROID_RES, "mipmap-anydpi-v26", name),
      );
    }
    copyFileSync(
      join(android, "values", "ic_launcher_background.xml"),
      join(ANDROID_RES, "values", "ic_launcher_background.xml"),
    );
    console.log(`lanzador de Android en ${ANDROID_DENSITIES.length} densidades`);
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
