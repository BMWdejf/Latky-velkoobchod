import { type FooterSettings, fetchFooter } from "@/lib/footer";

const legalLinks = ["Podmínky", "Soukromí"];

/**
 * Dark forest-green footer from the Figma frame. The CTA sits in an ink card.
 * Buttons stay disabled until their features exist. The four columns are edited
 * in the admin; without the API they are left out rather than shown stale.
 */
export async function SiteFooter() {
  const footer = await fetchFooter();

  return (
    <footer className="bg-brand pt-14 text-primary-foreground">
      <div className="mx-auto max-w-[1280px] px-4 md:px-6 lg:px-8">
        <div className="flex flex-col gap-8 rounded-[16px] bg-foreground p-8 md:p-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex max-w-[655px] flex-col gap-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-white/60">
              B2B zakázkový servis &amp; vzorky zdarma
            </p>
            <h2 className="font-serif text-[26px] leading-8">
              Potřebujete vzorník metráže nebo nabídku na míru pro váš projekt?
            </h2>
            <p className="text-sm leading-5 text-white/70">
              Zašleme vám kompletní sadu vzorků všech látek, technické listy a
              individuální velkoobchodní ceník pro váš výrobní objem.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              disabled
              className="h-10 rounded-sm bg-primary-foreground px-5 text-sm font-semibold text-brand disabled:cursor-not-allowed disabled:opacity-60"
            >
              Vyžádat B2B vzorník zdarma
            </button>
            <button
              type="button"
              disabled
              className="h-10 rounded-sm border border-white/40 px-5 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
            >
              Domluvit konzultaci
            </button>
          </div>
        </div>

        {footer ? (
          <FooterColumns footer={footer} />
        ) : (
          <div className="py-5" />
        )}
      </div>

      <div className="border-t border-[#2a302d]">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-4 py-6 text-xs text-white/60 md:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <p>
            © {new Date().getFullYear()} Látky Velkoobchod s.r.o. ·
            Velkoobchodní B2B licence CZ28491024 (pouze pro registrované IČO /
            DIČ subjekty) · OEKO-TEX® Standard 100 certifikováno
          </p>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="font-semibold uppercase tracking-[0.04em]">
                Měna:
              </span>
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
            {legalLinks.map((link) => (
              <a
                key={link}
                // biome-ignore lint/a11y/useValidAnchor: placeholder until the legal pages exist
                href="#"
                className="font-semibold text-primary-foreground hover:underline"
              >
                {link}
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

const headingClass =
  "border-b border-white/15 pb-3 text-[11px] font-semibold uppercase tracking-[0.04em]";

/** The three lists and the helpdesk. An empty text is left out. */
export function FooterColumns({ footer }: { footer: FooterSettings }) {
  const { columns, helpdesk } = footer;
  return (
    <div className="grid gap-10 py-10 sm:grid-cols-2 lg:grid-cols-4">
      {columns.map((column, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed columns, titles may repeat
        <div key={index} className="flex flex-col gap-4">
          {column.title ? (
            <h3 className={headingClass}>{column.title}</h3>
          ) : null}
          <ul className="flex flex-col gap-2 text-sm text-white/70">
            {column.items.map((item, line) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: lines may repeat
              <li key={line}>{item}</li>
            ))}
          </ul>
        </div>
      ))}

      <div className="flex flex-col gap-4">
        {helpdesk.title ? (
          <h3 className={headingClass}>{helpdesk.title}</h3>
        ) : null}
        <div className="flex flex-col gap-2 text-sm text-white/70">
          {helpdesk.phoneIntro ? <p>{helpdesk.phoneIntro}</p> : null}
          {helpdesk.phone ? (
            <p className="font-semibold text-primary-foreground">
              {helpdesk.phone}
            </p>
          ) : null}
          {helpdesk.hours ? <p>{helpdesk.hours}</p> : null}
          {helpdesk.emailIntro ? (
            <p className="pt-2">{helpdesk.emailIntro}</p>
          ) : null}
          {helpdesk.email ? (
            <p className="font-semibold text-primary-foreground">
              {helpdesk.email}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
