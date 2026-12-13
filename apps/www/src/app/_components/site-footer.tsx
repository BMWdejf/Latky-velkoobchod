import Link from "next/link";
import { Suspense } from "react";
import { fetchSiteContent } from "@/lib/content";
import { sanitizeDescription } from "@/lib/product-description";
import {
  type ContentLink,
  type FooterContent,
  usesAnalytics,
  usesMarketing,
} from "@/lib/site-content";
import { CookieSettingsButton } from "./cookie-settings-button";

/** Shown when the API cannot be reached: the legal pages stay reachable. */
const FALLBACK_LINKS: ContentLink[] = [
  { label: "Podmínky", href: "/podminky" },
  { label: "Soukromí", href: "/soukromi" },
];

/**
 * Dark forest-green footer from the Figma frame; its texts are edited in the
 * admin. Suspense keeps it from holding back the page (and loading screens).
 */
export function SiteFooter() {
  return (
    <Suspense fallback={<footer className="min-h-40 bg-brand" />}>
      <SavedFooter />
    </Suspense>
  );
}

async function SavedFooter() {
  const content = await fetchSiteContent();
  const tracking = content?.tracking;
  return (
    <FooterView
      footer={content?.footer ?? null}
      cookieSettings={
        tracking !== undefined &&
        (usesAnalytics(tracking) || usesMarketing(tracking))
      }
    />
  );
}

function RichText({ html, className }: { html: string; className?: string }) {
  return (
    <div
      className={`rich-text ${className ?? ""}`}
      // Sanitized here, whatever was saved.
      // biome-ignore lint/security/noDangerouslySetInnerHtml: sanitized HTML
      dangerouslySetInnerHTML={{ __html: sanitizeDescription(html) }}
    />
  );
}

const COLUMN_CLASSES: Record<number, string> = {
  1: "",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
  5: "sm:grid-cols-2 lg:grid-cols-5",
  6: "sm:grid-cols-2 lg:grid-cols-3",
};

export function FooterView({
  footer,
  cookieSettings = false,
}: {
  footer: FooterContent | null;
  cookieSettings?: boolean;
}) {
  const year = String(new Date().getFullYear());
  const links = footer?.links ?? FALLBACK_LINKS;

  return (
    <footer className="bg-brand pt-14 text-primary-foreground">
      {footer ? (
        <div className="mx-auto max-w-[1280px] px-4 md:px-6 lg:px-8">
          {footer.cta.visible && <CallToAction cta={footer.cta} />}
          {footer.columns.length > 0 && (
            <div
              className={`grid gap-10 py-10 ${COLUMN_CLASSES[footer.columns.length] ?? ""}`}
            >
              {footer.columns.map((column, index) => (
                <div
                  // biome-ignore lint/suspicious/noArrayIndexKey: static list, titles may repeat
                  key={index}
                  className="flex flex-col gap-4"
                >
                  <h3 className="border-b border-white/15 pb-3 text-[11px] font-semibold uppercase tracking-[0.04em]">
                    {column.title}
                  </h3>
                  <RichText
                    html={column.html}
                    className="text-sm text-white/70 [&_a]:text-primary-foreground [&_strong]:text-primary-foreground"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      <div className="border-t border-[#2a302d]">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-4 py-6 text-xs text-white/60 md:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <RichText
            html={(footer?.bottomHtml ?? "").replaceAll("{rok}", year)}
          />
          <div className="flex flex-wrap items-center gap-4 lg:shrink-0">
            {footer?.showCurrency && <CurrencySwitch />}
            {links.map((link) => (
              <Link
                key={`${link.label}-${link.href}`}
                href={link.href || "#"}
                className="font-semibold text-primary-foreground hover:underline"
              >
                {link.label}
              </Link>
            ))}
            {cookieSettings && <CookieSettingsButton />}
          </div>
        </div>
      </div>
    </footer>
  );
}

const PRIMARY_BUTTON =
  "inline-flex h-10 items-center justify-center rounded-sm bg-primary-foreground px-5 text-sm font-semibold text-brand disabled:cursor-not-allowed disabled:opacity-60";
const OUTLINE_BUTTON =
  "inline-flex h-10 items-center justify-center rounded-sm border border-white/40 px-5 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60";

function CallToAction({ cta }: { cta: FooterContent["cta"] }) {
  return (
    <div className="flex flex-col gap-8 rounded-[16px] bg-foreground p-8 md:p-10 lg:flex-row lg:items-end lg:justify-between">
      <div className="flex max-w-[655px] flex-col gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-white/60">
          {cta.eyebrow}
        </p>
        <h2 className="font-serif text-[26px] leading-8">{cta.title}</h2>
        <RichText html={cta.text} className="text-sm leading-5 text-white/70" />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        {cta.buttons.map((button, index) => {
          const className = index === 0 ? PRIMARY_BUTTON : OUTLINE_BUTTON;
          return button.href ? (
            <Link
              key={`${button.label}-${button.href}`}
              href={button.href}
              className={className}
            >
              {button.label}
            </Link>
          ) : (
            <button
              key={button.label}
              type="button"
              disabled
              className={className}
            >
              {button.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CurrencySwitch() {
  return (
    <div className="flex items-center gap-2">
      <span className="font-semibold uppercase tracking-[0.04em]">Měna:</span>
      <button
        type="button"
        disabled
        className="rounded-sm bg-primary-foreground px-2.5 py-1 font-semibold text-brand disabled:cursor-not-allowed"
      >
        CZK
      </button>
      <button
        type="button"
        disabled
        className="rounded-sm border border-white/40 px-2.5 py-1 font-semibold text-primary-foreground disabled:cursor-not-allowed"
      >
        EUR
      </button>
    </div>
  );
}
