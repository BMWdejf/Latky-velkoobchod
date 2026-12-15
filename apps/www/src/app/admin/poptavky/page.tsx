export const dynamic = "force-dynamic";

import { fetchEmailDomains, fetchSettings } from "@/lib/admin-api";
import { requireAdminUser } from "@/lib/admin-session";
import { InquiryForm } from "./inquiry-form";

export default async function AdminPage() {
  await requireAdminUser();

  const [settings, domains] = await Promise.all([
    fetchSettings(),
    fetchEmailDomains(),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header>
        <h1 className="font-[family-name:var(--font-newsreader)] text-[26px] leading-8 text-[#1c1917]">
          Poptávkový formulář
        </h1>
        <p className="mt-1 text-sm text-[#57534e]">
          Nastavení ochrany proti spamu a odesílání poptávek e-mailem. Každý
          dotaz se vždy uloží do databáze, e-mail je navíc.
        </p>
      </header>

      {settings.status === "ok" ? (
        <InquiryForm
          settings={settings.data.inquiry}
          domains={domains.status === "ok" ? domains.data : { status: "error" }}
        />
      ) : (
        <p
          role="alert"
          className="rounded-[4px] border border-[#e2ddd5] bg-white p-3 text-sm"
        >
          {settings.status === "unauthorized"
            ? "API odmítla token. Zkontrolujte ADMIN_TOKEN ve www a v API."
            : "API není dostupné, nebo admin není nakonfigurovaný (ADMIN_TOKEN, API_URL)."}
        </p>
      )}
    </div>
  );
}
