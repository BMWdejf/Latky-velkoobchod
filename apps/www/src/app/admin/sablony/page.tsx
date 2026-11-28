export const dynamic = "force-dynamic";

import {
  type AdminDataResult,
  fetchSettings,
  fetchStockTypes,
} from "@/lib/admin-api";
import { requireAdminUser } from "@/lib/admin-session";
import { TemplatesForm } from "./templates-form";

export default async function AdminPage() {
  await requireAdminUser();

  const [settings, stockTypes] = await Promise.all([
    fetchSettings(),
    fetchStockTypes(),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header>
        <h1 className="font-[family-name:var(--font-newsreader)] text-[26px] leading-8 text-[#1c1917]">
          Šablony detailu produktu
        </h1>
        <p className="mt-1 text-sm text-[#57534e]">
          Šablona se vybírá podle typu zásoby z Flexibee. Typy bez vlastní
          šablony používají výchozí šablonu.
        </p>
      </header>

      {settings.status === "ok" && stockTypes.status === "ok" ? (
        <TemplatesForm
          stockTypes={stockTypes.data}
          settings={settings.data.productTemplates}
        />
      ) : (
        <p
          role="alert"
          className="rounded-[4px] border border-[#e2ddd5] bg-white p-3 text-sm"
        >
          {describeError(settings, stockTypes)}
        </p>
      )}
    </div>
  );
}

const describeError = (...results: AdminDataResult<unknown>[]): string => {
  if (results.some((result) => result.status === "unauthorized")) {
    return "API odmítla token. Zkontrolujte ADMIN_TOKEN ve www a v API.";
  }
  return "API nebo Flexibee není dostupné, nebo admin není nakonfigurovaný (ADMIN_TOKEN, API_URL, FLEXI_*).";
};
