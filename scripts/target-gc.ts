/**
 * Keeps `src-tauri/target` from growing without limit.
 *
 * Cargo keeps what it built so the next build can reuse it, and never removes
 * what stopped being useful: every version bump, dependency update, toolchain
 * or feature combination leaves another copy behind. It reached 150 GB here.
 *
 * It runs before `bun run app` and `bun run app:build`, and removes the least
 * valuable thing first, so that an ordinary build loses no reuse at all:
 *
 * 1. Always: incremental caches nobody has compiled into for a week, and every
 *    installer but the two newest of each kind.
 * 2. Over the cap: the rest of the incremental caches (only this repository's
 *    own crate compiles from zero; the dependencies stay).
 * 3. Still over: the profiles this run is not about to build.
 * 4. Still over: the one it is about to build. One full build, once.
 *
 * It never stops a build: whatever goes wrong here is printed and ignored.
 */

import { execFileSync } from "node:child_process";
import {
  closeSync,
  type Dirent,
  existsSync,
  openSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { basename, join, resolve, sep } from "node:path";
import process from "node:process";

export const DEFAULT_MAX_GB = 25;
const STALE_DAYS = 7;
const INSTALLERS_KEPT = 2;
const GB = 1024 ** 3;
const DAY = 24 * 60 * 60 * 1000;

export interface Options {
  targetDir: string;
  maxBytes: number;
  /** The profile about to be built: it is the last one to go. */
  building?: "dev" | "release";
  dryRun?: boolean;
  now?: number;
}

export interface Removal {
  path: string;
  bytes: number;
  why: string;
}

function entries(dir: string): Dirent[] {
  try {
    return readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

const subdirs = (dir: string) =>
  entries(dir)
    .filter((e) => e.isDirectory())
    .map((e) => join(dir, e.name));

export function sizeOf(path: string): number {
  try {
    const info = statSync(path);
    if (!info.isDirectory()) return info.size;
  } catch {
    return 0;
  }
  let total = 0;
  // Links are counted as nothing: what they point at is not ours to measure.
  for (const e of entries(path)) {
    if (!e.isSymbolicLink()) total += sizeOf(join(path, e.name));
  }
  return total;
}

const modified = (path: string) => {
  try {
    return statSync(path).mtimeMs;
  } catch {
    return 0;
  }
};

/**
 * The folders that hold one profile each: `debug`, `release`, and the same two
 * under a target triple, which is where a phone build lands.
 */
function profileDirs(targetDir: string): string[] {
  const isProfile = (dir: string) =>
    existsSync(join(dir, ".fingerprint")) || existsSync(join(dir, "deps"));
  return subdirs(targetDir).flatMap((dir) =>
    isProfile(dir) ? [dir] : subdirs(dir).filter(isProfile),
  );
}

const incrementalDirs = (targetDir: string) =>
  profileDirs(targetDir).flatMap((p) => subdirs(join(p, "incremental")));

/** Windows refuses to open a running executable for writing. */
function isRunning(profileDir: string): boolean {
  return entries(profileDir).some((e) => {
    if (!e.isFile() || !e.name.endsWith(".exe")) return false;
    try {
      closeSync(openSync(join(profileDir, e.name), "r+"));
      return false;
    } catch {
      return true;
    }
  });
}

const INSTALLER = /\.(msi|exe|apk|aab|dmg|deb|rpm|AppImage)(\.zip)?(\.sig)?$/;

function oldInstallers(targetDir: string): string[] {
  return profileDirs(targetDir)
    .flatMap((profile) => subdirs(join(profile, "bundle")))
    .flatMap((kind) => {
      // An installer, its updater archive and its signature leave together.
      const releases = new Map<string, string[]>();
      for (const e of entries(kind)) {
        if (!e.isFile() || !INSTALLER.test(e.name)) continue;
        const key = e.name.replace(/(\.zip)?(\.sig)?$/, "");
        releases.set(key, [...(releases.get(key) ?? []), join(kind, e.name)]);
      }
      const newest = (files: string[]) => Math.max(...files.map(modified));
      return [...releases.values()]
        .sort((a, b) => newest(b) - newest(a))
        .slice(INSTALLERS_KEPT)
        .flat();
    });
}

export function collect(options: Options): { removed: Removal[]; before: number; after: number } {
  const { targetDir, maxBytes, building, dryRun = false, now = Date.now() } = options;
  const removed: Removal[] = [];
  const before = sizeOf(targetDir);
  let size = before;

  const remove = (path: string, why: string) => {
    if (removed.some((r) => r.path === path)) return;
    // In a dry run nothing leaves the disk, so what was already counted inside
    // this folder has to be taken out of its size.
    const counted = dryRun
      ? removed.filter((r) => r.path.startsWith(path + sep)).reduce((n, r) => n + r.bytes, 0)
      : 0;
    let bytes = sizeOf(path) - counted;
    if (!dryRun) {
      try {
        rmSync(path, { recursive: true, force: true });
      } catch (error) {
        console.warn(`target-gc: no se pudo borrar ${path}: ${error}`);
        bytes -= sizeOf(path);
      }
    }
    size -= bytes;
    removed.push({ path, bytes, why });
  };

  for (const dir of incrementalDirs(targetDir)) {
    if (now - modified(dir) > STALE_DAYS * DAY) remove(dir, `sin uso hace ${STALE_DAYS} días`);
  }
  for (const file of oldInstallers(targetDir)) remove(file, "instalador viejo");

  if (size > maxBytes) {
    for (const dir of incrementalDirs(targetDir)) remove(dir, "tope: caché incremental");
  }

  const current = building && join(targetDir, building === "dev" ? "debug" : "release");
  // Other profiles first, the oldest of them first.
  const order = profileDirs(targetDir).sort(
    (a, b) => Number(a === current) - Number(b === current) || modified(a) - modified(b),
  );
  for (const dir of order) {
    if (size <= maxBytes) break;
    if (isRunning(dir)) {
      console.warn(`target-gc: ${dir} tiene un programa abierto; no se toca.`);
      continue;
    }
    remove(dir, dir === current ? "tope: el perfil que se va a compilar" : "tope: otro perfil");
  }

  return { removed, before, after: size };
}

/** A compiler at work anywhere on the machine: not the moment to delete. */
function compilerRunning(): boolean {
  const windows = process.platform === "win32";
  const list = execFileSync(
    windows ? "tasklist" : "ps",
    windows ? ["/FO", "CSV", "/NH"] : ["-A", "-o", "comm="],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
  );
  return /^"?(.*\/)?(cargo|rustc)(\.exe)?("|$)/m.test(list);
}

function main(argv: string[]) {
  const dryRun = argv.includes("--dry-run");
  const flag = argv.find((a) => a.startsWith("--for="))?.slice("--for=".length);
  const building = flag === "dev" || flag === "release" ? flag : undefined;

  const root = resolve(import.meta.dirname, "..");
  const targetDir = process.env.CARGO_TARGET_DIR
    ? resolve(root, process.env.CARGO_TARGET_DIR)
    : join(root, "src-tauri", "target");
  if (!existsSync(targetDir)) {
    console.log(`target-gc: ${targetDir} no existe todavía.`);
    return;
  }
  // `CARGO_TARGET_DIR` can point anywhere. Cargo leaves these in its own folders,
  // and without one of them nothing here is deleted.
  if (!["CACHEDIR.TAG", ".rustc_info.json"].some((f) => existsSync(join(targetDir, f)))) {
    console.warn(`target-gc: ${targetDir} no parece una carpeta de Cargo; no se toca.`);
    return;
  }
  if (!dryRun && compilerRunning()) {
    console.log("target-gc: hay un cargo o rustc corriendo; la limpieza queda para la próxima.");
    return;
  }

  const asked = Number(process.env.STAR_MUSIC_TARGET_MAX_GB);
  const maxGb = asked > 0 ? asked : DEFAULT_MAX_GB;
  const { removed, before, after } = collect({
    targetDir,
    maxBytes: maxGb * GB,
    building,
    dryRun,
  });

  const gb = (bytes: number) => `${(bytes / GB).toFixed(2)} GB`;
  if (dryRun) {
    for (const r of removed) console.log(`  ${gb(r.bytes)}  ${r.why}  ${r.path}`);
  }
  const outcome =
    removed.length === 0
      ? "Nada que borrar."
      : `${dryRun ? "Se borrarían" : "Borrados"} ${gb(before - after)}, ` +
        `${dryRun ? "quedarían" : "quedan"} ${gb(after)}.`;
  console.log(
    `target-gc: ${basename(targetDir)} ocupa ${gb(before)} (tope ${maxGb} GB). ${outcome}`,
  );
}

if (import.meta.main) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.warn(`target-gc: no se pudo limpiar: ${error}`);
  }
}
