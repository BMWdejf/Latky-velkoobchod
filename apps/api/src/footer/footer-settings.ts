import { BadRequestException } from "@nestjs/common";

/** One list of the shop footer: a heading and its lines. */
export type FooterColumn = { title: string; items: string[] };

/** The fourth footer column with the contacts. */
export type FooterHelpdesk = {
  title: string;
  phoneIntro: string;
  phone: string;
  hours: string;
  emailIntro: string;
  email: string;
};

export type FooterSettings = {
  columns: FooterColumn[];
  helpdesk: FooterHelpdesk;
};

/** The footer has three lists next to the helpdesk. */
export const FOOTER_COLUMN_COUNT = 3;

export const DEFAULT_FOOTER_SETTINGS: FooterSettings = {
  columns: [
    {
      title: "Sortiment pro výrobce",
      items: [
        "Teplákoviny počesané i nepočesané",
        "Single jersey úplety",
        "Saténové ložní prádlo",
        "Lněné plátno",
      ],
    },
    {
      title: "Podmínky spolupráce",
      items: [
        "Rámcové smlouvy",
        "Množstevní slevy až 25 %",
        "Možnost konsignačního skladu",
        "EDI a XML/CSV feedy",
      ],
    },
    {
      title: "Distribuce a sklady",
      items: [
        "Expedice 24h",
        "Vlastní závozový plán",
        "Pravidelné linky ČR & SR",
        "Osobní odběr pro registrované partnery",
        "Po–Pá 7:00–16:30",
      ],
    },
  ],
  helpdesk: {
    title: "B2B helpdesk",
    phoneIntro: "Přímá linka pro výrobce oděvů a hotelový textil:",
    phone: "+420 222 333 444",
    hours: "Po–Pá 8:00–17:00 (dedikovaný tým)",
    emailIntro: "E-mail pro velkoobchodní objednávky:",
    email: "objednavky@latky-b2b.cz",
  },
};

const MAX_ITEMS = 12;
const MAX_TEXT = 120;
const HELPDESK_FIELDS = [
  "title",
  "phoneIntro",
  "phone",
  "hours",
  "emailIntro",
  "email",
] as const;

const object = (value: unknown, name: string): Record<string, unknown> => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new BadRequestException(`${name} must be an object`);
  }
  return value as Record<string, unknown>;
};

const text = (value: unknown, name: string): string => {
  if (typeof value !== "string" || value.trim().length > MAX_TEXT) {
    throw new BadRequestException(
      `${name} must be a text of at most ${MAX_TEXT} characters`,
    );
  }
  return value.trim();
};

/** Validates what the admin sends. Empty lines are dropped; an empty text is hidden in the shop. */
export const parseFooterSettings = (value: unknown): FooterSettings => {
  const source = object(value, "footer");
  const { columns } = source;
  if (!Array.isArray(columns) || columns.length !== FOOTER_COLUMN_COUNT) {
    throw new BadRequestException(
      `footer.columns must have ${FOOTER_COLUMN_COUNT} columns`,
    );
  }
  const helpdesk = object(source.helpdesk, "footer.helpdesk");

  return {
    columns: columns.map((raw, index) => {
      const column = object(raw, `footer.columns[${index}]`);
      if (!Array.isArray(column.items)) {
        throw new BadRequestException("footer column items must be a list");
      }
      const items = column.items
        .map((item) => text(item, "footer item"))
        .filter((item) => item !== "");
      if (items.length > MAX_ITEMS) {
        throw new BadRequestException(
          `A footer column has at most ${MAX_ITEMS} lines`,
        );
      }
      return { title: text(column.title, "footer title"), items };
    }),
    helpdesk: Object.fromEntries(
      HELPDESK_FIELDS.map((field) => [
        field,
        text(helpdesk[field], `footer.helpdesk.${field}`),
      ]),
    ) as FooterHelpdesk,
  };
};

/** The stored footer, or the default one when nothing readable is stored. */
export const storedFooterSettings = (value: unknown): FooterSettings => {
  try {
    return parseFooterSettings(value);
  } catch {
    return DEFAULT_FOOTER_SETTINGS;
  }
};
