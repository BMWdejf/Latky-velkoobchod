import { BadRequestException } from "@nestjs/common";

/** A link or button of the footer. An empty `href` shows a disabled button. */
export type ContentLink = { label: string; href: string };

export type FooterContent = {
  cta: {
    visible: boolean;
    eyebrow: string;
    title: string;
    /** HTML from the editor. The web sanitizes it before rendering. */
    text: string;
    buttons: ContentLink[];
  };
  columns: Array<{ title: string; html: string }>;
  /** HTML of the bottom line; `{rok}` stands for the current year. */
  bottomHtml: string;
  showCurrency: boolean;
  links: ContentLink[];
};

export type LegalPage = { title: string; html: string };

/** Measuring and advertising. An empty id switches the tool off. */
export type TrackingSettings = {
  bannerTitle: string;
  bannerText: string;
  ga4Id: string;
  googleAdsId: string;
  googleAdsOrderLabel: string;
  googleAdsLeadLabel: string;
  metaPixelId: string;
  sklikRetargetingId: string;
  sklikOrderId: string;
  sklikLeadId: string;
};

/**
 * The ids end up in scripts of every visitor, so only the exact shape of each
 * one is accepted.
 */
const TRACKING_ID_PATTERNS = {
  ga4Id: /^G-[A-Z0-9]{4,20}$/,
  googleAdsId: /^AW-\d{5,20}$/,
  googleAdsOrderLabel: /^[A-Za-z0-9_-]{1,64}$/,
  googleAdsLeadLabel: /^[A-Za-z0-9_-]{1,64}$/,
  metaPixelId: /^\d{5,20}$/,
  sklikRetargetingId: /^\d{1,12}$/,
  sklikOrderId: /^\d{1,12}$/,
  sklikLeadId: /^\d{1,12}$/,
} as const;

export type SiteContent = {
  tracking: TrackingSettings;
  footer: FooterContent;
  /** /soukromi */
  privacy: LegalPage;
  /** /podminky */
  terms: LegalPage;
};

const MAX_BUTTONS = 2;
const MAX_COLUMNS = 6;
const MAX_LINKS = 8;
const MAX_SHORT = 200;
const MAX_BANNER_TEXT = 600;
const MAX_BLOCK_HTML = 5_000;
const MAX_PAGE_HTML = 60_000;

/** Own paths (not `//host`), https, e-mail and phone links. */
const HREF_PATTERN = /^(\/(?!\/)|https:\/\/|mailto:|tel:)[^\s"'<>\\]*$/;

type Body = Record<string, unknown>;

const object = (value: unknown, name: string): Body => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new BadRequestException(`${name}: neplatná data`);
  }
  return value as Body;
};

const text = (value: unknown, name: string, max: number): string => {
  if (typeof value !== "string") {
    throw new BadRequestException(`${name}: chybí text`);
  }
  if (value.length > max) {
    throw new BadRequestException(`${name}: nejvýše ${max} znaků`);
  }
  return value.trim();
};

const list = (value: unknown, name: string, max: number): unknown[] => {
  if (!Array.isArray(value) || value.length > max) {
    throw new BadRequestException(`${name}: nejvýše ${max} položek`);
  }
  return value;
};

const link = (value: unknown, name: string): ContentLink => {
  const source = object(value, name);
  const label = text(source.label, `${name} – text`, MAX_SHORT);
  const href = text(source.href, `${name} – odkaz`, MAX_SHORT);
  if (label === "") {
    throw new BadRequestException(`${name}: vyplňte text`);
  }
  if (href !== "" && !HREF_PATTERN.test(href)) {
    throw new BadRequestException(
      `${name}: odkaz musí začínat /, https://, mailto: nebo tel:`,
    );
  }
  return { label, href };
};

export const parseFooter = (value: unknown): FooterContent => {
  const footer = object(value, "Patička");
  const cta = object(footer.cta, "Horní blok");
  return {
    cta: {
      visible: cta.visible === true,
      eyebrow: text(cta.eyebrow, "Nadtitulek", MAX_SHORT),
      title: text(cta.title, "Nadpis", MAX_SHORT),
      text: text(cta.text, "Text bloku", MAX_BLOCK_HTML),
      buttons: list(cta.buttons, "Tlačítka", MAX_BUTTONS).map((button) =>
        link(button, "Tlačítko"),
      ),
    },
    columns: list(footer.columns, "Sloupce", MAX_COLUMNS).map((entry) => {
      const column = object(entry, "Sloupec");
      return {
        title: text(column.title, "Nadpis sloupce", MAX_SHORT),
        html: text(column.html, "Obsah sloupce", MAX_BLOCK_HTML),
      };
    }),
    bottomHtml: text(footer.bottomHtml, "Spodní řádek", MAX_BLOCK_HTML),
    showCurrency: footer.showCurrency === true,
    links: list(footer.links, "Odkazy", MAX_LINKS).map((entry) =>
      link(entry, "Odkaz"),
    ),
  };
};

export const parsePage = (value: unknown): LegalPage => {
  const page = object(value, "Stránka");
  const title = text(page.title, "Nadpis stránky", MAX_SHORT);
  if (title === "") {
    throw new BadRequestException("Nadpis stránky: vyplňte text");
  }
  return { title, html: text(page.html, "Obsah stránky", MAX_PAGE_HTML) };
};

export const parseTracking = (value: unknown): TrackingSettings => {
  const source = object(value, "Měření");
  const bannerTitle = text(source.bannerTitle, "Nadpis lišty", MAX_SHORT);
  const bannerText = text(source.bannerText, "Text lišty", MAX_BANNER_TEXT);
  if (bannerTitle === "" || bannerText === "") {
    throw new BadRequestException("Lišta: vyplňte nadpis i text");
  }

  const result = { bannerTitle, bannerText } as TrackingSettings;
  for (const [name, pattern] of Object.entries(TRACKING_ID_PATTERNS)) {
    const key = name as keyof typeof TRACKING_ID_PATTERNS;
    const id = text(source[key], key, 64);
    if (id !== "" && !pattern.test(id)) {
      throw new BadRequestException(`${key}: neplatný tvar identifikátoru`);
    }
    result[key] = id;
  }
  return result;
};

/** Validates the parts sent by the admin; parts that were not sent stay as they are. */
export const parseContentPatch = (raw: unknown): Partial<SiteContent> => {
  const body = object(raw, "Obsah");
  const patch: Partial<SiteContent> = {
    ...(body.tracking !== undefined
      ? { tracking: parseTracking(body.tracking) }
      : {}),
    ...(body.footer !== undefined ? { footer: parseFooter(body.footer) } : {}),
    ...(body.privacy !== undefined ? { privacy: parsePage(body.privacy) } : {}),
    ...(body.terms !== undefined ? { terms: parsePage(body.terms) } : {}),
  };
  if (Object.keys(patch).length === 0) {
    throw new BadRequestException("Není co uložit");
  }
  return patch;
};
