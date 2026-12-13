import { fetchSiteContent } from "@/lib/content";
import { sanitizeDescription } from "@/lib/product-description";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/** /soukromi and /podminky: one text written in the admin. */
export async function LegalPageView({ part }: { part: "privacy" | "terms" }) {
  const page = (await fetchSiteContent())?.[part];

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        {page ? (
          <>
            <h1 className="font-serif text-[30px] leading-9">{page.title}</h1>
            <div
              className="rich-text rich-text-document mt-6 text-sm leading-6"
              // biome-ignore lint/security/noDangerouslySetInnerHtml: sanitized HTML
              dangerouslySetInnerHTML={{
                __html: sanitizeDescription(page.html),
              }}
            />
          </>
        ) : (
          <p role="alert" className="text-sm">
            Text se nepodařilo načíst. Zkuste to prosím později.
          </p>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
