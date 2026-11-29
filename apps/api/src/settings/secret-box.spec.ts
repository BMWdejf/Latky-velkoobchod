import { randomBytes } from "node:crypto";
import {
  decryptSecret,
  encryptSecret,
  isEncrypted,
  loadEncryptionKey,
} from "./secret-box";

const key = randomBytes(32);

describe("secret box", () => {
  it("encrypts and decrypts a secret, with a different text each time", () => {
    const first = encryptSecret("tajny-klic", key);
    const second = encryptSecret("tajny-klic", key);
    expect(first).not.toContain("tajny-klic");
    expect(first).not.toBe(second);
    expect(isEncrypted(first)).toBe(true);
    expect(decryptSecret(first, key)).toBe("tajny-klic");
  });

  it("cannot be read with another key or after the text was changed", () => {
    const stored = encryptSecret("tajny-klic", key);
    expect(decryptSecret(stored, randomBytes(32))).toBeNull();
    expect(decryptSecret(`${stored.slice(0, -4)}AAAA`, key)).toBeNull();
    expect(decryptSecret("neco:jineho", key)).toBeNull();
  });

  it("reads the master key as base64 or hex and needs 32 bytes", () => {
    expect(
      loadEncryptionKey({ SETTINGS_ENCRYPTION_KEY: key.toString("base64") }),
    ).toEqual(key);
    expect(
      loadEncryptionKey({ SETTINGS_ENCRYPTION_KEY: key.toString("hex") }),
    ).toEqual(key);
    expect(loadEncryptionKey({ SETTINGS_ENCRYPTION_KEY: "kratky" })).toBeNull();
    expect(loadEncryptionKey({})).toBeNull();
  });
});
