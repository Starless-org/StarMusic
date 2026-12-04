import { describe, expect, test } from "bun:test";
import { accountId, verify } from "./protocol";

/**
 * Signed by the app: the same values are asserted in
 * `src-tauri/src/friends/identity.rs`, so neither side can change the signed
 * text on its own.
 */
const FROM_THE_APP = {
  publicKey: "6kpsY-KcUgq-9VB7Ey7F-ZVHdq6-vnuSQh7qaRRG0iw",
  account: "fe812c12f3ab4ce6ac5db69ac352f906cb1b11ef43fb33e252ef7ff552263889",
  signature:
    "aVylmbo3Em33OEJ9GqFIU-033ywfmxUHdmAzg81sVpgE4bHGwJy2oWjBR2u3505tUaCroyIAH2Fqd3S2EgPnBw",
};

describe("the app's signature", () => {
  test("verifies here", async () => {
    const { publicKey, account, signature } = FROM_THE_APP;
    expect(await accountId(publicKey)).toBe(account);
    const envelope = { time: 1_800_000_000, nonce: "A".repeat(22), signature };
    expect(await verify(publicKey, envelope, "POST", "/v1/blocks", '{"username":"leo"}')).toBe(
      true,
    );
  });
});
