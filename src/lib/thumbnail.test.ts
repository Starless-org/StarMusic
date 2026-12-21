import { describe, expect, test } from "bun:test";
import { thumbnail } from "./thumbnail";

const album = "https://i.scdn.co/image/ab67616d00001e02fc8633e22a7dba6aab817bff";
const mosaic = "https://mosaic.scdn.co/300/ab67616d00001e02aaaaab67616d00001e02bbbb";

describe("thumbnail", () => {
  test("an album cover drawn small asks for the 64px copy", () => {
    expect(thumbnail(album, 36, 1)).toBe(
      "https://i.scdn.co/image/ab67616d00004851fc8633e22a7dba6aab817bff",
    );
  });

  test("the large copy shrinks too", () => {
    expect(thumbnail(album.replace("1e02", "b273"), 40, 1)).toContain("/image/ab67616d00004851");
  });

  test("a dense screen that needs more than 64px keeps the original", () => {
    expect(thumbnail(album, 36, 2)).toBe(album);
  });

  test("a mosaic asks for its 60px copy, and only the size segment changes", () => {
    expect(thumbnail(mosaic, 36, 1)).toBe(
      "https://mosaic.scdn.co/60/ab67616d00001e02aaaaab67616d00001e02bbbb",
    );
  });

  test("an address it does not know is left alone", () => {
    const user = "https://i.scdn.co/image/ab6775700000ee85aaaa";
    expect(thumbnail(user, 36, 1)).toBe(user);
    const cdn = "https://image-cdn-fa.spotifycdn.com/image/ab67706c0000da84aaaa";
    expect(thumbnail(cdn, 36, 1)).toBe(cdn);
  });
});
