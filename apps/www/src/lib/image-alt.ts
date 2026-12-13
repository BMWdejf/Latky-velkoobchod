const IMAGE_FILE = /\/images\/([^/?#]+)\.[a-z0-9]+(?:[?#].*)?$/i;

/**
 * Alt text of a product photo from its file name: `/images/vzor_107_240cm_saten.jpg`
 * gives "vzor 107 240cm saten". Other URLs (e.g. an older Google link) get `fallback`.
 */
export const imageAlt = (url: string, fallback: string): string => {
  const encoded = IMAGE_FILE.exec(url)?.[1];
  if (!encoded) {
    return fallback;
  }
  let name = encoded;
  try {
    name = decodeURIComponent(encoded);
  } catch {
    // Broken encoding: use the name as it is.
  }
  return name.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim() || fallback;
};
