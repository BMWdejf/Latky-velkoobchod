export const dynamic = "force-dynamic";

import Link from "next/link";
import { requireAdminUser } from "@/lib/admin-session";
import { fetchSiteContent } from "@/lib/content";
import { LegalPageForm } from "./legal-page-form";

const PAGES = [
  { part: "privacy", name: "Soukromí a cookies", href: "/soukromi" },
  { part: "terms", name: "Obchodní podmínky", href: "/podminky" },
] as const;

export default async function AdminPagesPage() {
  await requireAdminUser();
  const content = await fetchSiteContent();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header>
        <h1 className="font-[family-name:var(--font-newsreader)] text-[26px] leading-8 text-[#1c1917]">
          Právní stránky
        </h1>
        <p className="mt-1 text-sm text-[#57534e]">
          Výchozí texty jsou jen návrh: doplňte místa označená [DOPLŇTE] a
          nechte je zkontrolovat právníkem.
        </p>
      </header>

      {content ? (
        PAGES.map(({ part, name, href }) => (
          <section key={part} className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-semibold">{name}</h2>
              <Link href={href} target="_blank" className="text-sm underline">
                Zobrazit na webu
              </Link>
            </div>
            <LegalPageForm part={part} name={name} page={content[part]} />
          </section>
        ))
      ) : (
        <p
          role="alert"
          className="rounded-[4px] border border-[#e2ddd5] bg-white p-3 text-sm"
        >
          Obsah se nepodařilo načíst. Zkontrolujte, že API běží.
        </p>
      )}
    </div>
  );
}
