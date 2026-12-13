import { parseFooterSettings } from "../footer/footer-settings";
import type { FooterContent } from "./site-content";

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const paragraph = (value: string): string =>
  value ? `<p>${escapeHtml(value)}</p>` : "";

const contact = (value: string, href: string): string =>
  value
    ? `<p><strong><a href="${escapeHtml(href)}">${escapeHtml(value)}</a></strong></p>`
    : "";

/**
 * Footer columns saved by the former plain text form (`footer` of the shop
 * settings), turned into the rich text columns, so nothing typed there is lost.
 * Null when nothing readable was saved.
 */
export const legacyFooterColumns = (
  value: unknown,
): FooterContent["columns"] | null => {
  try {
    const { columns, helpdesk } = parseFooterSettings(value);
    return [
      ...columns.map(({ title, items }) => ({
        title,
        html: items.length
          ? `<ul>${items.map((item) => `<li>${paragraph(item)}</li>`).join("")}</ul>`
          : "",
      })),
      {
        title: helpdesk.title,
        html: [
          paragraph(helpdesk.phoneIntro),
          contact(helpdesk.phone, `tel:${helpdesk.phone.replace(/\s/g, "")}`),
          paragraph(helpdesk.hours),
          paragraph(helpdesk.emailIntro),
          contact(helpdesk.email, `mailto:${helpdesk.email}`),
        ].join(""),
      },
    ];
  } catch {
    return null;
  }
};
