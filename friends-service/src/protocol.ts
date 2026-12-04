/**
 * What a request to the friends service looks like, and how it is proven.
 *
 * **Every request is signed**, with an Ed25519 key the app keeps on the
 * person's machine. There is no password, no session cookie and no Spotify
 * token: the service cannot ask Spotify who somebody is, and it never holds
 * anything that could.
 *
 * **The account is the key.** Its id is the hash of the public key, so it cannot
 * be guessed or chosen. The username that travels with it is only a claim: the
 * service does not believe it, and neither does anybody else until their own app
 * has read the proof playlist from Spotify (`docs/friends.md`, section 2). That
 * is why several keys may claim one username and none of them is turned away.
 *
 * The signed text, one field per line:
 *
 * ```
 * star-music-friends/1
 * <METHOD>
 * <path>
 * <unix seconds>
 * <nonce>
 * <sha256 of the body, hex>
 * ```
 */

export const PROTOCOL = "star-music-friends/1";

/** How far a request's clock may sit from ours, either way. */
export const CLOCK_SKEW = 5 * 60;

/** Nothing the service takes is bigger than this, in bytes. */
export const MAX_BODY = 2048;

/** A live message: an encrypted note about a song, with room to spare. */
export const MAX_MESSAGE = 4096;

export const HEADERS = {
  key: "x-sm-key",
  account: "x-sm-account",
  time: "x-sm-time",
  nonce: "x-sm-nonce",
  signature: "x-sm-signature",
} as const;

/**
 * A username as it can appear in a URL path on the other side. The app puts it
 * in one to read the profile, so a slash or a query mark must never get in.
 */
const USERNAME = /^[A-Za-z0-9._-]{1,64}$/;
const PLAYLIST_ID = /^[A-Za-z0-9]{22}$/;
const ACCOUNT = /^[0-9a-f]{64}$/;
const REQUEST_ID = /^[0-9a-f-]{36}$/;
/** 32 bytes, base64url without padding. */
const PUBLIC_KEY = /^[A-Za-z0-9_-]{43}$/;
/** 16 to 32 bytes. */
const NONCE = /^[A-Za-z0-9_-]{22,43}$/;
/** 64 bytes. */
const SIGNATURE = /^[A-Za-z0-9_-]{86}$/;

export const isUsername = (value: unknown): value is string =>
  typeof value === "string" && USERNAME.test(value);
export const isPlaylistId = (value: unknown): value is string =>
  typeof value === "string" && PLAYLIST_ID.test(value);
export const isAccount = (value: unknown): value is string =>
  typeof value === "string" && ACCOUNT.test(value);
export const isRequestId = (value: unknown): value is string =>
  typeof value === "string" && REQUEST_ID.test(value);
export const isPublicKey = (value: unknown): value is string =>
  typeof value === "string" && PUBLIC_KEY.test(value);

const KEY_ID = /^[A-Za-z0-9+/_-]{1,32}$/;
export const isKeyId = (value: unknown): value is string =>
  typeof value === "string" && KEY_ID.test(value);
export const isSignature = (value: unknown): value is string =>
  typeof value === "string" && SIGNATURE.test(value);

export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export async function sha256Hex(data: string | Uint8Array<ArrayBuffer>): Promise<string> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const accountId = (publicKey: string): Promise<string> =>
  sha256Hex(fromBase64Url(publicKey));

export async function signedText(
  method: string,
  path: string,
  time: number,
  nonce: string,
  body: string,
): Promise<string> {
  return [PROTOCOL, method, path, String(time), nonce, await sha256Hex(body)].join("\n");
}

export type Envelope = { time: number; nonce: string; signature: string };

/** The three headers every signed request carries, if they have the right shape. */
export function readEnvelope(headers: Headers): Envelope | null {
  const time = Number(headers.get(HEADERS.time));
  const nonce = headers.get(HEADERS.nonce) ?? "";
  const signature = headers.get(HEADERS.signature) ?? "";
  if (!Number.isSafeInteger(time) || !NONCE.test(nonce) || !SIGNATURE.test(signature)) return null;
  return { time, nonce, signature };
}

export async function verify(
  publicKey: string,
  envelope: Envelope,
  method: string,
  path: string,
  body: string,
): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      fromBase64Url(publicKey),
      { name: "Ed25519" },
      false,
      ["verify"],
    );
    const text = await signedText(method, path, envelope.time, envelope.nonce, body);
    return await crypto.subtle.verify(
      { name: "Ed25519" },
      key,
      fromBase64Url(envelope.signature),
      new TextEncoder().encode(text),
    );
  } catch {
    // A key that is not a point on the curve is a bad signature, not a 500.
    return false;
  }
}
