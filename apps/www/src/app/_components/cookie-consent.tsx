"use client";

import "vanilla-cookieconsent/dist/cookieconsent.css";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import * as CookieConsent from "vanilla-cookieconsent";
import {
  type TrackingSettings,
  usesAnalytics,
  usesMarketing,
} from "@/lib/site-content";
import { applyConsent, trackPageView } from "@/lib/tracking";

/** The admin is not measured; the e-mail link pages carry a token in the address. */
export const isUntracked = (pathname: string): boolean =>
  ["/admin", "/obnova-hesla", "/overeni-emailu"].some((prefix) =>
    pathname.startsWith(prefix),
  );

/** Cookie bar and, after consent, the measuring scripts. */
export function CookieBar({ tracking }: { tracking: TrackingSettings }) {
  const pathname = usePathname();
  const off = isUntracked(pathname);

  useEffect(() => {
    if (off) {
      return;
    }
    const apply = () =>
      applyConsent(tracking, {
        analytics: CookieConsent.acceptedCategory("analytics"),
        marketing: CookieConsent.acceptedCategory("marketing"),
      });
    const choose = () => {
      recordConsent();
      apply();
    };
    // A second call is ignored by the library, so re-runs are harmless.
    void CookieConsent.run(config(tracking, choose)).then(() => {
      if (CookieConsent.validConsent()) {
        apply();
      }
    });
  }, [off, tracking]);

  useEffect(() => {
    if (!isUntracked(pathname)) {
      trackPageView();
    }
  }, [pathname]);

  return null;
}

/**
 * Evidence of the choice. `keepalive` lets the request finish even though a
 * withdrawal reloads the page right away.
 */
const recordConsent = (): void => {
  const { consentId, categories } = CookieConsent.getCookie();
  void fetch("/api/consent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ consentId, categories }),
    keepalive: true,
  }).catch(() => undefined);
};

const config = (
  tracking: TrackingSettings,
  /** The visitor made or changed a choice. */
  choose: () => void,
): CookieConsent.CookieConsentConfig => {
  const analytics = usesAnalytics(tracking);
  const marketing = usesMarketing(tracking);

  return {
    // A small box at the bottom: the page stays usable and nothing moves, so
    // search engines do not treat it as an intrusive dialog.
    guiOptions: {
      consentModal: {
        layout: "box wide",
        position: "bottom center",
        equalWeightButtons: true,
      },
    },
    categories: {
      necessary: { enabled: true, readOnly: true },
      ...(analytics
        ? {
            analytics: {
              autoClear: {
                cookies: [{ name: /^_ga/ }, { name: "_gid" }],
                // A script that already runs can only be stopped by a reload.
                reloadPage: true,
              },
            },
          }
        : {}),
      ...(marketing
        ? {
            marketing: {
              autoClear: {
                // `sid` and `udid` are written by Sklik's rc.js.
                cookies: [
                  { name: /^_gcl/ },
                  { name: /^_fb/ },
                  { name: "sid" },
                  { name: "udid" },
                ],
                reloadPage: true,
              },
            },
          }
        : {}),
    },
    onFirstConsent: choose,
    onChange: choose,
    language: {
      default: "cs",
      translations: {
        cs: {
          consentModal: {
            // The library writes both texts into the page as HTML.
            title: escapeHtml(tracking.bannerTitle),
            description: `${escapeHtml(tracking.bannerText)} <a href="/soukromi">Více o cookies</a>`,
            acceptAllBtn: "Přijmout vše",
            acceptNecessaryBtn: "Odmítnout",
            showPreferencesBtn: "Nastavit",
          },
          preferencesModal: {
            title: "Nastavení cookies",
            acceptAllBtn: "Přijmout vše",
            acceptNecessaryBtn: "Odmítnout vše",
            savePreferencesBtn: "Uložit výběr",
            closeIconLabel: "Zavřít",
            sections: [
              {
                title: "Technické",
                description:
                  "Nutné pro přihlášení, košík a ochranu formulářů. Nelze je vypnout.",
                linkedCategory: "necessary",
              },
              ...(analytics
                ? [
                    {
                      title: "Analytické",
                      description:
                        "Google Analytics: pomáhají zjistit, jak se web používá.",
                      linkedCategory: "analytics",
                    },
                  ]
                : []),
              ...(marketing
                ? [
                    {
                      title: "Reklamní",
                      description:
                        "Google Ads, Meta a Sklik: měření a cílení reklamy.",
                      linkedCategory: "marketing",
                    },
                  ]
                : []),
            ],
          },
        },
      },
    },
  };
};

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
