import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { collect, sizeOf } from "./target-gc";

const DAY = 24 * 60 * 60 * 1000;
let target: string;

beforeEach(() => {
  target = mkdtempSync(join(tmpdir(), "target-gc-"));
});
afterEach(() => rmSync(target, { recursive: true, force: true }));

function file(path: string, bytes = 100, ageDays = 0) {
  const full = join(target, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, new Uint8Array(bytes));
  const when = new Date(Date.now() - ageDays * DAY);
  utimesSync(full, when, when);
  utimesSync(dirname(full), when, when);
}

const has = (path: string) => existsSync(join(target, path));

function tree() {
  file("debug/deps/libdep.rlib", 1000);
  file("debug/incremental/app-new/cache", 500);
  file("debug/incremental/app-old/cache", 500, 30);
  file("release/deps/libdep.rlib", 1000);
  file("aarch64-linux-android/debug/deps/libdep.rlib", 1000);
}

test("under the cap, only the stale incremental cache goes", () => {
  tree();
  collect({ targetDir: target, maxBytes: 1_000_000, building: "dev" });
  expect(has("debug/incremental/app-old")).toBe(false);
  expect(has("debug/incremental/app-new")).toBe(true);
  expect(has("release/deps")).toBe(true);
});

test("over the cap, incremental goes before any dependency", () => {
  tree();
  collect({ targetDir: target, maxBytes: 3000, building: "dev" });
  expect(has("debug/incremental/app-new")).toBe(false);
  expect(has("debug/deps")).toBe(true);
  expect(has("release/deps")).toBe(true);
  expect(has("aarch64-linux-android/debug/deps")).toBe(true);
});

test("further over, the profile about to be built is the last to go", () => {
  tree();
  collect({ targetDir: target, maxBytes: 1000, building: "dev" });
  expect(has("debug/deps")).toBe(true);
  expect(has("release")).toBe(false);
  expect(has("aarch64-linux-android/debug")).toBe(false);
});

test("a cap nothing fits under takes everything", () => {
  tree();
  const { after } = collect({ targetDir: target, maxBytes: 0, building: "release" });
  expect(after).toBe(0);
  expect(sizeOf(target)).toBe(0);
});

test("the two newest installers stay, with their signatures", () => {
  file("release/deps/libdep.rlib");
  for (const [version, age] of [
    ["0.6.0", 30],
    ["0.7.0", 20],
    ["0.8.0", 10],
  ] as const) {
    file(`release/bundle/msi/App_${version}.msi`, 100, age);
    file(`release/bundle/msi/App_${version}.msi.sig`, 10, age);
  }
  collect({ targetDir: target, maxBytes: 1_000_000 });
  expect(has("release/bundle/msi/App_0.6.0.msi")).toBe(false);
  expect(has("release/bundle/msi/App_0.6.0.msi.sig")).toBe(false);
  expect(has("release/bundle/msi/App_0.7.0.msi.sig")).toBe(true);
  expect(has("release/bundle/msi/App_0.8.0.msi")).toBe(true);
});

test("a dry run deletes nothing and counts nothing twice", () => {
  tree();
  const size = sizeOf(target);
  const { removed, after } = collect({ targetDir: target, maxBytes: 0, dryRun: true });
  expect(sizeOf(target)).toBe(size);
  expect(removed.reduce((n, r) => n + r.bytes, 0)).toBe(size);
  expect(after).toBe(0);
});
