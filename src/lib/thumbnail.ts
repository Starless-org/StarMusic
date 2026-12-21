/**
 * A smaller copy of a cover, for the rows that draw it at thumbnail size.
 *
 * **Every row decoded a 300px cover to show it at 36.** The library hands out the
 * one image it has, and a long list then decodes nine times the pixels it paints:
 * measured, more than half a second of image decoding on a weak PC for one long
 * scroll. The CDN names its sizes in the address, and these two families were
 * checked against it (December 2026): an album cover's id starts with
 * `ab67616d0000` followed by `4851` (64px), `1e02` (300px) or `b273` (640px), and
 * a playlist mosaic has its size as the first path segment (`/60/`, `/300/`,
 * `/640/`). Anything else is returned untouched: an address this does not
 * recognise is a cover it does not know how to shrink, not one to guess at.
 *
 * The small copy is used only when it still covers the box at the screen's pixel
 * density, so a thumbnail never gets blurrier than it was.
 */
export function thumbnail(url: string, px: number, density = screenDensity()): string {
  const needed = px * density;
  if (needed <= 64) {
    const album = url.replace(/\/image\/ab67616d0000(?:1e02|b273)/, "/image/ab67616d00004851");
    if (album !== url) return album;
  }
  if (needed <= 60) {
    const mosaic = url.replace(/^(https:\/\/mosaic\.scdn\.co)\/(?:300|640)\//, "$1/60/");
    if (mosaic !== url) return mosaic;
  }
  return url;
}

function screenDensity(): number {
  return typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
}
