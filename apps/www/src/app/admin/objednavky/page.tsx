export const dynamic = "force-dynamic";

import { fetchAdminOrders } from "@/lib/admin-api";
import { requireAdminUser } from "@/lib/admin-session";
import { OrderRow } from "./order-row";

export default async function AdminOrdersPage() {
  await requireAdminUser();
  const orders = await fetchAdminOrders();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header>
        <h1 className="font-[family-name:var(--font-newsreader)] text-[26px] leading-8 text-[#1c1917]">
          Objednávky
        </h1>
        <p className="mt-1 text-sm text-[#57534e]">
          Objednávky z košíku. Každá se uloží do databáze a zapíše do Flexibee
          jako objednávka přijatá. Pokud zápis selže, objednávka zůstane a
          můžete ji odeslat znovu.
        </p>
      </header>

      {orders.status === "ok" ? (
        orders.data.length === 0 ? (
          <p className="text-sm text-[#57534e]">
            Zatím nejsou žádné objednávky.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {orders.data.map((order) => (
              <OrderRow key={order.id} order={order} />
            ))}
          </ul>
        )
      ) : (
        <p
          role="alert"
          className="rounded-[4px] border border-[#e2ddd5] bg-white p-3 text-sm"
        >
          {orders.status === "unauthorized"
            ? "API odmítla token. Zkontrolujte ADMIN_TOKEN ve www a v API."
            : "API nebo databáze není dostupná, nebo admin není nakonfigurovaný."}
        </p>
      )}
    </div>
  );
}
