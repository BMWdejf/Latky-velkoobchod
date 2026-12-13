export const dynamic = "force-dynamic";

import { requireAdminUser } from "@/lib/admin-session";
import { fetchSiteContent } from "@/lib/content";
import { TrackingForm } from "./tracking-form";

export default async function AdminTrackingPage() {
  await requireAdminUser();
  const content = await fetchSiteContent();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header>
        <h1 className="font-[family-name:var(--font-newsreader)] text-[26px] leading-8 text-[#1c1917]">
          Měření a cookies
        </h1>
        <p className="mt-1 text-sm text-[#57534e]">
          Vyplňte jen nástroje, které používáte. Cookie lišta se na webu ukáže,
          jakmile je vyplněný aspoň jeden, a skripty se spustí až po souhlasu.
        </p>
      </header>

      {content ? (
        <TrackingForm tracking={content.tracking} />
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
