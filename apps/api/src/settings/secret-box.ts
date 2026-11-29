import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Encryption of secrets before they are stored in the database (AES-256-GCM).
 * Stored form: `v1:<iv>:<data>:<tag>`, each part base64. The key is a 32 byte
 * value from `SETTINGS_ENCRYPTION_KEY` (base64 or 64 hex characters).
 */
const PREFIX = "v1:";

/** The master key from the environment, or null when it is missing or not 32 bytes. */
export const loadEncryptionKey = (
  env: NodeJS.ProcessEnv = process.env,
): Buffer | null => {
  const raw = env.SETTINGS_ENCRYPTION_KEY?.trim();
  if (!raw) {
    return null;
  }
  const key = /^[0-9a-fA-F]{64}$/.test(raw)
    ? Buffer.from(raw, "hex")
    : Buffer.from(raw, "base64");
  return key.length === 32 ? key : null;
};

export const isEncrypted = (value: string): boolean => value.startsWith(PREFIX);

export const encryptSecret = (plain: string, key: Buffer): string => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [
    "v1",
    iv.toString("base64"),
    data.toString("base64"),
    cipher.getAuthTag().toString("base64"),
  ].join(":");
};

/** The plain text, or null when the value is damaged or the key is wrong. */
export const decryptSecret = (stored: string, key: Buffer): string | null => {
  const [version, iv, data, tag] = stored.split(":");
  if (version !== "v1" || !iv || !data || !tag) {
    return null;
  }
  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(iv, "base64"),
    );
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([
      decipher.update(Buffer.from(data, "base64")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
};
