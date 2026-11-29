export const dynamic = "force-dynamic";

import {
  type AdminDataResult,
  fetchFlexibeeForms,
  fetchSettings,
} from "@/lib/admin-api";
import { requireAdminUser } from "@/lib/admin-session";
import { CheckoutForm } from "./checkout-form";

export default async function AdminCheckoutPage() {
  await requireAdminUser();

  const [settings, forms] = await Promise.all([
    fetchSettings(),
    fetchFlexibeeForms(),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header>
        <h1 className="font-[family-name:var(--font-newsreader)] text-[26px] leading-8 text-[#1c1917]">
          Doprava a platba
        </h1>
        <p className="mt-1 text-sm text-[#57534e]">
          Ze seznamu forem dopravy a úhrady z Flexibee vyberte, co nabízet v
          košíku. Zákazník uvidí jen zaškrtnuté položky pod vaším názvem a s
          vaší cenou, objednávka se do Flexibee zapíše s jejich kódem.
        </p>
      </header>

      {settings.status === "ok" && forms.status === "ok" ? (
        <CheckoutForm forms={forms.data} settings={settings.data.checkout} />
      ) : (
        <p
          role="alert"
          className="rounded-[4px] border border-[#e2ddd5] bg-white p-3 text-sm"
        >
          {describeError(settings, forms)}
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
