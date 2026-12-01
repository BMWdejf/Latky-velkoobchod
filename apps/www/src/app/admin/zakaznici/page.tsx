export const dynamic = "force-dynamic";

import { fetchCustomers } from "@/lib/admin-api";
import { requireAdminUser } from "@/lib/admin-session";
import { CustomerRow } from "./customer-row";

export default async function AdminCustomersPage() {
  await requireAdminUser();
  const customers = await fetchCustomers();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header>
        <h1 className="font-[family-name:var(--font-newsreader)] text-[26px] leading-8 text-[#1c1917]">
          Zákazníci
        </h1>
        <p className="mt-1 text-sm text-[#57534e]">
          Registrace nových B2B odběratelů. Schválením se účet propojí s firmou
          ve Flexibee; když firma ve Flexibee není, založí se tam nový záznam.
        </p>
      </header>

      {customers.status === "ok" ? (
        customers.data.length === 0 ? (
          <p className="text-sm text-[#57534e]">
            Zatím nejsou žádné registrace.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {customers.data.map((customer) => (
              <CustomerRow key={customer.id} customer={customer} />
            ))}
          </ul>
        )
      ) : (
        <p
          role="alert"
          className="rounded-[4px] border border-[#e2ddd5] bg-white p-3 text-sm"
        >
          {customers.status === "unauthorized"
            ? "API odmítla token. Zkontrolujte ADMIN_TOKEN ve www a v API."
            : "API nebo databáze není dostupná, nebo admin není nakonfigurovaný."}
        </p>
      )}
    </div>
  );
}
