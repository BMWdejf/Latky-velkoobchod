export const dynamic = "force-dynamic";

import { fetchSettings } from "@/lib/admin-api";
import { requireAdminUser } from "@/lib/admin-session";
import { FooterForm } from "./footer-form";

export default async function AdminFooterPage() {
  await requireAdminUser();

  const settings = await fetchSettings();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header>
        <h1 className="font-[family-name:var(--font-newsreader)] text-[26px] leading-8 text-[#1c1917]">
          Patička
        </h1>
        <p className="mt-1 text-sm text-[#57534e]">
          Texty čtyř sloupců v patičce e-shopu. Prázdné pole se na webu
          nezobrazí.
        </p>
      </header>

      {settings.status === "ok" ? (
        <FooterForm footer={settings.data.footer} />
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
