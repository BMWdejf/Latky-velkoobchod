/**
 * Measuring and advertising scripts. Nothing here loads or sends anything until
 * the visitor agrees in the cookie bar. No personal data is passed to any tool.
 */

import type { TrackingSettings } from "./site-content";

export type Consent = { analytics: boolean; marketing: boolean };

export type TrackedItem = { id: string; name?: string; quantity?: number };

export type TrackedEvent =
  | { name: "view_item"; items: TrackedItem[] }
  | { name: "add_to_cart"; items: TrackedItem[] }
  /** `value` is without VAT, in CZK. */
  | { name: "purchase"; orderId: string; value: number; items: TrackedItem[] }
  /** An inquiry about a product. */
  | { name: "generate_lead" }
  | { name: "sign_up" };

type Call = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Call;
    fbq?: Call & {
      queue?: unknown[];
      callMethod?: Call;
      loaded?: boolean;
      version?: string;
      push?: Call;
    };
    _fbq?: unknown;
    rc?: {
      retargetingHit?: (config: Record<string, unknown>) => void;
      conversionHit?: (config: Record<string, unknown>) => void;
    };
  }
}

const NONE: Consent = { analytics: false, marketing: false };

let settings: TrackingSettings | null = null;
let consent: Consent = NONE;
const configured = new Set<string>();
/** Events of this page view that happened before the consent was read. */
let waiting: TrackedEvent[] = [];
let sklikReady: Promise<void> | null = null;

const loadScript = (src: string): Promise<void> =>
  new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Cannot load ${src}`));
    document.head.appendChild(script);
  });

const once = (key: string, run: () => void): void => {
  if (!configured.has(key)) {
    configured.add(key);
    run();
  }
};

const state = (granted: boolean) => (granted ? "granted" : "denied");

const googleConsent = ({ analytics, marketing }: Consent) => ({
  ad_storage: state(marketing),
  ad_user_data: state(marketing),
  ad_personalization: state(marketing),
  analytics_storage: state(analytics),
});

/** Google tag with Consent Mode v2: everything denied until said otherwise. */
const startGoogle = (config: TrackingSettings): void => {
  const ga4 = consent.analytics ? config.ga4Id : "";
  const ads = consent.marketing ? config.googleAdsId : "";
  const first = ga4 || ads;
  if (!first) {
    return;
  }

  once("google", () => {
    window.dataLayer = window.dataLayer ?? [];
    window.gtag = function gtag() {
      // gtag.js reads the `arguments` object itself, not an array.
      // biome-ignore lint/complexity/noArguments: required by gtag.js
      window.dataLayer?.push(arguments);
    };
    window.gtag("consent", "default", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "denied",
    });
    window.gtag("js", new Date());
    loadScript(
      `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(first)}`,
    ).catch(() => undefined);
  });
  window.gtag?.("consent", "update", googleConsent(consent));
  for (const id of [ga4, ads]) {
    if (id) {
      once(`google:${id}`, () => window.gtag?.("config", id));
    }
  }
};

const startMeta = (config: TrackingSettings): void => {
  if (!consent.marketing || !config.metaPixelId) {
    return;
  }
  once("meta", () => {
    if (!window.fbq) {
      const fbq: NonNullable<Window["fbq"]> = (...args: unknown[]) => {
        if (fbq.callMethod) {
          fbq.callMethod(...args);
        } else {
          fbq.queue?.push(args);
        }
      };
      fbq.queue = [];
      fbq.loaded = true;
      fbq.version = "2.0";
      fbq.push = fbq;
      window.fbq = fbq;
      window._fbq = fbq;
    }
    loadScript("https://connect.facebook.net/en_US/fbevents.js").catch(
      () => undefined,
    );
    window.fbq("init", config.metaPixelId);
    window.fbq("track", "PageView");
  });
};

const startSklik = (): Promise<void> => {
  sklikReady ??= loadScript("https://c.seznam.cz/js/rc.js");
  return sklikReady;
};

const sklik = (run: () => void): void => {
  startSklik()
    .then(run)
    .catch(() => undefined);
};

/** Sklik retargeting wants one hit per page, also after a client navigation. */
export const trackPageView = (): void => {
  const id = settings?.sklikRetargetingId;
  if (consent.marketing && id) {
    sklik(() =>
      window.rc?.retargetingHit?.({
        rtgId: Number(id),
        consent: 1,
      }),
    );
  }
};

const GA_ITEMS = (items: TrackedItem[]) =>
  items.map((item) => ({
    item_id: item.id,
    item_name: item.name,
    quantity: item.quantity ?? 1,
  }));

const META_EVENTS: Record<TrackedEvent["name"], string> = {
  view_item: "ViewContent",
  add_to_cart: "AddToCart",
  purchase: "Purchase",
  generate_lead: "Lead",
  sign_up: "CompleteRegistration",
};

const send = (config: TrackingSettings, event: TrackedEvent): void => {
  const items = "items" in event ? event.items : [];
  const money =
    event.name === "purchase" ? { value: event.value, currency: "CZK" } : {};

  if (consent.analytics && config.ga4Id) {
    window.gtag?.("event", event.name, {
      send_to: config.ga4Id,
      ...money,
      ...(event.name === "purchase" ? { transaction_id: event.orderId } : {}),
      ...(items.length > 0 ? { items: GA_ITEMS(items) } : {}),
    });
  }

  if (!consent.marketing) {
    return;
  }

  const isOrder = event.name === "purchase";
  const isLead = event.name === "generate_lead" || event.name === "sign_up";

  const label = isOrder
    ? config.googleAdsOrderLabel
    : isLead
      ? config.googleAdsLeadLabel
      : "";
  if (config.googleAdsId && label) {
    window.gtag?.("event", "conversion", {
      send_to: `${config.googleAdsId}/${label}`,
      ...money,
      ...(event.name === "purchase" ? { transaction_id: event.orderId } : {}),
    });
  }

  if (config.metaPixelId) {
    window.fbq?.("track", META_EVENTS[event.name], {
      ...money,
      ...(items.length > 0
        ? { content_ids: items.map((item) => item.id), content_type: "product" }
        : {}),
    });
  }

  const sklikId = isOrder
    ? config.sklikOrderId
    : isLead
      ? config.sklikLeadId
      : "";
  if (sklikId) {
    sklik(() =>
      window.rc?.conversionHit?.({
        id: Number(sklikId),
        ...(event.name === "purchase" ? { value: event.value } : {}),
        consent: 1,
      }),
    );
  }
};

/** Starts the tools the visitor agreed to. Called by the cookie bar. */
export const applyConsent = (config: TrackingSettings, next: Consent): void => {
  const newlyMarketing = next.marketing && !consent.marketing;
  settings = config;
  consent = next;
  // Tools that already run must hear about a withdrawal, otherwise they write
  // their cookies again while the page reloads.
  window.gtag?.("consent", "update", googleConsent(next));
  window.fbq?.("consent", next.marketing ? "grant" : "revoke");
  if (!next.analytics && !next.marketing) {
    return;
  }

  startGoogle(config);
  startMeta(config);
  if (newlyMarketing) {
    trackPageView();
  }
  for (const event of waiting.splice(0)) {
    send(config, event);
  }
};

export const track = (event: TrackedEvent): void => {
  if (settings && (consent.analytics || consent.marketing)) {
    send(settings, event);
  } else {
    // Sent only if the visitor agrees before leaving; kept in memory only.
    waiting.push(event);
  }
};

/** For tests. */
export const resetTracking = (): void => {
  settings = null;
  consent = NONE;
  configured.clear();
  waiting = [];
  sklikReady = null;
};
