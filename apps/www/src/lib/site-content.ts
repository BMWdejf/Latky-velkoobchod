/**
 * Client-safe types of the editable texts. Kept apart from content.ts, which is
 * server only. Mirrors `SiteContent` in apps/api.
 */

/** A link or button of the footer. An empty `href` shows a disabled button. */
export type ContentLink = { label: string; href: string };

export type FooterContent = {
  cta: {
    visible: boolean;
    eyebrow: string;
    title: string;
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

/** Without any tool there is nothing to ask consent for, so no cookie bar. */
export const usesAnalytics = (tracking: TrackingSettings): boolean =>
  tracking.ga4Id !== "";

export const usesMarketing = (tracking: TrackingSettings): boolean =>
  [
    tracking.googleAdsId,
    tracking.metaPixelId,
    tracking.sklikRetargetingId,
    tracking.sklikOrderId,
    tracking.sklikLeadId,
  ].some((id) => id !== "");

export type SiteContent = {
  tracking: TrackingSettings;
  footer: FooterContent;
  privacy: LegalPage;
  terms: LegalPage;
};
