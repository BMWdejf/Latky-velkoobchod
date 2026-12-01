export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { fetchCustomerProfile } from "@/lib/customer-profile";
import { getCustomerUser } from "@/lib/customer-session";
import { formatCzk } from "@/lib/format";
import { fetchOrders } from "@/lib/orders";
import { signOutCustomerAction } from "../_auth/actions";
import { SiteFooter } from "../_components/site-footer";
import { SiteHeader } from "../_components/site-header";

export const metadata: Metadata = {
  title: "Můj účet | Látky Velkoobchod",
  robots: { index: false },
};

const STATUS_BADGE: Record<string, [string, string]> = {
  approved: ["Schválený partner", "bg-[#d6f0e4] text-[#1e3f35]"],
  pending: ["Čeká na schválení", "bg-[#fdf3e0] text-[#8a5a00]"],
  rejected: ["Registrace zamítnuta", "bg-[#fdecea] text-[#b3261e]"],
};

const eyebrow =
  "text-[11px] font-semibold uppercase tracking-[0.55px] text-[#414845]";
const heading =
  "font-[family-name:var(--font-newsreader)] text-[28px] leading-9 text-[#052920]";

export default async function AccountPage() {
  const user = await getCustomerUser();
  if (!user) {
    redirect("/prihlaseni");
  }
  const profile = await fetchCustomerProfile(user.id);
  const history = profile?.status === "approved" ? await fetchOrders() : null;
  const orders = history?.orders ?? [];
  const turnover = history?.turnover6m ?? 0;
  const [badgeText, badgeClass] = STATUS_BADGE[profile?.status ?? ""] ?? [
    "Účet",
    "bg-[#f4ece8] text-[#414845]",
  ];
  const companyName = profile?.companyName ?? user.name;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="flex-1 bg-[#fff8f5]">
        <section className="bg-[#fbeee8]">
          <div className="mx-auto grid w-full max-w-[1280px] gap-8 px-4 py-10 sm:px-8 lg:grid-cols-[1fr_480px] lg:px-12">
            <div className="flex flex-col gap-3">
              <p className="flex flex-wrap items-center gap-3">
                <span className={eyebrow}>
                  B2B účet · velkoobchodní partner
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold ${badgeClass}`}
                >
                  {badgeText}
                </span>
              </p>
              <h1 className="font-[family-name:var(--font-newsreader)] text-[40px] leading-[48px] text-[#052920]">
                {companyName}
              </h1>
              {profile ? (
                <p className="text-sm text-[#414845]">
                  {[
                    profile.ico && `IČO: ${profile.ico}`,
                    profile.vatId && `DIČ: ${profile.vatId}`,
                    profile.companyAddress &&
                      `Fakturační adresa: ${profile.companyAddress}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              ) : null}
              <p className="text-sm text-[#414845]">
                {user.name} · {user.email}
                {profile?.phone ? ` · ${profile.phone}` : ""}
              </p>
              <form action={signOutCustomerAction}>
                <button
                  type="submit"
                  className="rounded-[4px] border border-[#1e3f35] px-4 py-2 text-sm font-semibold text-[#1e3f35]"
                >
                  Odhlásit se
                </button>
              </form>
            </div>

            <div className="flex h-fit flex-col gap-3 rounded-[8px] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.08)]">
              <p className={eyebrow}>Kreditní limit</p>
              <p className="text-sm text-[#414845]">
                Kreditní limit a splatnost vám potvrdí obchodník po schválení
                účtu. Zatím je k dispozici běžná platba předem.
              </p>
            </div>
          </div>
        </section>

        {profile?.status === "pending" ? (
          <p className="mx-auto mt-6 w-full max-w-[1280px] px-4 sm:px-8 lg:px-12">
            <span className="block rounded-[8px] bg-[#fdf3e0] p-3 text-sm text-[#8a5a00]">
              Váš účet čeká na schválení. Velkoobchodní ceny a objednávání
              zpřístupníme po kontrole údajů, obvykle do 30 minut v pracovní
              době.
            </span>
          </p>
        ) : null}

        <div className="mx-auto grid w-full max-w-[1280px] gap-10 px-4 py-10 sm:px-8 lg:grid-cols-[1fr_400px] lg:px-12">
          <section className="flex flex-col gap-4">
            <p className={eyebrow}>01 / Historie nákupů</p>
            <h2 className={heading}>Poslední objednávky</h2>
            {orders.length === 0 ? (
              <div className="rounded-[8px] bg-white p-6 text-sm text-[#414845] shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
                Zatím nemáte žádné objednávky. Až nějakou odešlete, najdete tu
                její obsah a cenu.{" "}
                <a href="/" className="font-semibold text-[#1e3f35] underline">
                  Přejít do katalogu
                </a>
              </div>
            ) : (
              <ul className="flex flex-col gap-3">
                {orders.map((order) => (
                  <li
                    key={order.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                  >
                    <div>
                      <a
                        href={`/objednavky/${order.number}`}
                        className="font-[family-name:var(--font-newsreader)] text-xl text-[#052920] underline"
                      >
                        #{order.number}
                      </a>
                      <p className="text-xs text-[#414845]">
                        {order.items.length > 0
                          ? `${order.items.length} položek · `
                          : ""}
                        {new Date(order.createdAt).toLocaleDateString("cs-CZ")}
                      </p>
                    </div>
                    <p className="text-right">
                      <span className="font-semibold text-[#052920]">
                        {formatCzk(order.net + order.shippingNet)} bez DPH
                      </span>
                      <span className="block text-xs text-[#414845]">
                        {formatCzk(order.gross)} s DPH
                      </span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <div className="rounded-[8px] bg-[#faf2ee] p-6">
              <p className={eyebrow}>Obrat za posledních 6 měsíců</p>
              <p className="mt-1 font-[family-name:var(--font-newsreader)] text-[28px] text-[#052920]">
                {turnover > 0 ? formatCzk(turnover) : "—"}
              </p>
              <p className="text-xs text-[#414845]">
                Součet odeslaných objednávek bez DPH.
              </p>
            </div>
          </section>

          <section className="flex flex-col gap-4">
            <p className={eyebrow}>02 / Rychlé objednání</p>
            <h2 className={heading}>Uložené seznamy a časté položky</h2>
            <div className="rounded-[8px] bg-white p-6 text-sm text-[#414845] shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
              Uložené seznamy se objeví po první objednávce, abyste mohli
              objednat stejné zboží jedním klikem.
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
