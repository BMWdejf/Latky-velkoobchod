import type { TrackingSettings } from "@/lib/site-content";
import {
  applyConsent,
  resetTracking,
  type TrackedEvent,
  track,
} from "@/lib/tracking";

const settings: TrackingSettings = {
  bannerTitle: "t",
  bannerText: "x",
  ga4Id: "G-TEST1234",
  googleAdsId: "AW-123456",
  googleAdsOrderLabel: "order",
  googleAdsLeadLabel: "",
  metaPixelId: "123456789",
  sklikRetargetingId: "",
  sklikOrderId: "",
  sklikLeadId: "",
};

const scripts = (): string[] =>
  [...document.querySelectorAll("script")].map((script) => script.src);

const pushed = (): unknown[][] =>
  (window.dataLayer ?? []).map((entry) =>
    Array.from(entry as ArrayLike<unknown>),
  );

const purchase: TrackedEvent = {
  name: "purchase",
  orderId: "OBP-1",
  value: 1000,
  items: [{ id: "1" }],
};

describe("tracking", () => {
  beforeEach(() => {
    resetTracking();
    document.head.innerHTML = "";
    window.dataLayer = undefined;
    window.gtag = undefined;
    window.fbq = undefined;
  });

  it("loads nothing without consent", () => {
    applyConsent(settings, { analytics: false, marketing: false });
    track(purchase);

    expect(scripts()).toEqual([]);
    expect(window.dataLayer).toBeUndefined();
  });

  it("loads only analytics when marketing is refused", () => {
    applyConsent(settings, { analytics: true, marketing: false });

    expect(scripts()).toEqual([
      "https://www.googletagmanager.com/gtag/js?id=G-TEST1234",
    ]);
    expect(pushed()).toContainEqual(["config", "G-TEST1234"]);
    expect(pushed()).not.toContainEqual(["config", "AW-123456"]);
    expect(window.fbq).toBeUndefined();
  });

  it("tells running tools that the consent was withdrawn", () => {
    applyConsent(settings, { analytics: true, marketing: true });
    applyConsent(settings, { analytics: false, marketing: false });

    expect(pushed().at(-1)).toEqual([
      "consent",
      "update",
      {
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
        analytics_storage: "denied",
      },
    ]);
    expect(window.fbq?.queue?.at(-1)).toEqual(["consent", "revoke"]);
  });

  it("sends an order that happened before the consent was read", () => {
    track(purchase);
    applyConsent(settings, { analytics: true, marketing: true });

    expect(pushed()).toContainEqual([
      "event",
      "conversion",
      {
        send_to: "AW-123456/order",
        value: 1000,
        currency: "CZK",
        transaction_id: "OBP-1",
      },
    ]);
    expect(window.fbq?.queue).toContainEqual([
      "track",
      "Purchase",
      {
        value: 1000,
        currency: "CZK",
        content_ids: ["1"],
        content_type: "product",
      },
    ]);
  });
});
