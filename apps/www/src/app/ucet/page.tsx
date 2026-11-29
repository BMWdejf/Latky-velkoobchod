export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCustomerUser } from "@/lib/customer-session";
import { apiBaseUrl, internalHeaders } from "@/lib/internal-api";
import { signOutCustomerAction } from "../_auth/actions";
import { AuthShell } from "../_auth/auth-shell";

export const metadata: Metadata = {
  title: "Můj účet | Látky Velkoobchod",
  robots: { index: false },
};

type CustomerStatus = { status: string; companyName: string };

const fetchCustomer = async (
  authUserId: string,
): Promise<CustomerStatus | null> => {
  try {
    const response = await fetch(
      `${apiBaseUrl()}/customers/by-auth-user/${encodeURIComponent(authUserId)}`,
      { headers: await internalHeaders(), cache: "no-store" },
    );
    return response.ok ? ((await response.json()) as CustomerStatus) : null;
  } catch {
    return null;
  }
};

export default async function AccountPage() {
  const user = await getCustomerUser();
  if (!user) {
    redirect("/prihlaseni");
  }
  const customer = await fetchCustomer(user.id);

  return (
    <AuthShell title="Můj účet" intro={user.email}>
      <dl className="flex flex-col gap-2 text-sm">
        <div>
          <dt className="text-xs text-[#414845]">Kontaktní osoba</dt>
          <dd className="font-semibold text-[#052920]">{user.name}</dd>
        </div>
        {customer ? (
          <div>
            <dt className="text-xs text-[#414845]">Firma</dt>
            <dd className="font-semibold text-[#052920]">{customer.companyName}</dd>
          </div>
        ) : null}
      </dl>
      {customer?.status === "pending" ? (
        <p className="rounded-[8px] bg-[#fdf3e0] p-3 text-sm text-[#8a5a00]">
          Váš účet čeká na schválení. Velkoobchodní ceny a objednávání zpřístupníme
          po kontrole údajů, obvykle do 30 minut v pracovní době.
        </p>
      ) : null}
      <form action={signOutCustomerAction}>
        <button
          type="submit"
          className="rounded-[4px] border border-[#1e3f35] px-4 py-2 text-sm font-semibold text-[#1e3f35]"
        >
          Odhlásit se
        </button>
      </form>
    </AuthShell>
  );
}
