import "server-only";

import sanitizeHtml from "sanitize-html";

/**
 * Product descriptions come from the admin as HTML. Only text formatting,
 * lists and https links are kept; everything else (scripts, styles, images,
 * event attributes) is removed before the HTML reaches the page.
 */
export const sanitizeDescription = (html: string): string =>
  sanitizeHtml(html, {
    allowedTags: [
      "p",
      "br",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "ul",
      "ol",
      "li",
      "h2",
      "h3",
      "h4",
      "a",
    ],
    allowedAttributes: { a: ["href", "title"] },
    allowedSchemes: ["https", "mailto", "tel"],
    allowProtocolRelative: false,
    // The page already has one h1 (the product name), so a description h1 becomes an h2.
    transformTags: {
      h1: "h2",
      a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }),
    },
  });
