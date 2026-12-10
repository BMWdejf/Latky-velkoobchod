import { unstable_rethrow } from "next/navigation";

/** Mirrors `FooterSettings` in apps/api. */
export type FooterColumn = { title: string; items: string[] };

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

const apiBaseUrl = (): string =>
  (process.env.API_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/** Texts of the footer columns, or null when the API cannot tell. Never fails the page. */
export const fetchFooter = async (): Promise<FooterSettings | null> => {
  try {
    const response = await fetch(`${apiBaseUrl()}/footer`, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    return response.ok ? ((await response.json()) as FooterSettings) : null;
  } catch (error) {
    // Next signals dynamic rendering by throwing; that one must pass.
    unstable_rethrow(error);
    return null;
  }
};
