/**
 * Public file names of product photos: `VZOR_107_240CM_SATEN.jpg` in Google
 * Drive is served as `/images/vzor_107_240cm_saten.jpg`.
 */

export const IMAGE_PATH = "/images/";

export const IMAGE_FILE_PATTERN =
  /^[a-z0-9_]+(?:-[a-z0-9_]+)*\.(?:jpg|png|webp|gif|avif)$/;

const EXTENSION = /\.(jpe?g|png|webp|gif|avif)$/i;
const MAX_BASE_LENGTH = 100;

/**
 * Lower case, no diacritics, only `a-z 0-9 _ -`. `attempt` 2, 3, … appends a
 * number for files that share a name. A name without an image extension gets `.jpg`.
 */
export const toImageFileName = (driveName: string, attempt = 1): string => {
  const name = driveName.trim();
  const extension = (EXTENSION.exec(name)?.[1] ?? "jpg")
    .toLowerCase()
    .replace("jpeg", "jpg");
  const base =
    name
      .replace(EXTENSION, "")
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "-")
      .slice(0, MAX_BASE_LENGTH)
      .replace(/^-+|-+$/g, "") || "foto";
  const suffix = attempt > 1 ? `-${attempt}` : "";
  return `${base}${suffix}.${extension}`;
};

/** File name from a `Content-Disposition` header, or null when there is none. */
export const fileNameFromDisposition = (
  header: string | null,
): string | null => {
  if (!header) {
    return null;
  }

  const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header)?.[1];
  if (encoded) {
    try {
      return decodeURIComponent(encoded.trim());
    } catch {
      // Broken encoding: fall back to the plain `filename`.
    }
  }

  const plain = /filename\s*=\s*"([^"]*)"/i.exec(header)?.[1];
  // Header bytes arrive as latin1; Drive sends the name in UTF-8.
  return plain ? Buffer.from(plain, "latin1").toString("utf8") : null;
};
