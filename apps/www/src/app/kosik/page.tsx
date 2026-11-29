export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { fetchCart } from "@/lib/cart";
import { formatCzk, formatQuantity } from "@/lib/format";
import { getViewerTier } from "@/lib/viewer";
import { SiteFooter } from "../_components/site-footer";
import { SiteHeader } from "../_components/site-header";
import { CartItem } from "./cart-item";
import { ShippingChoice } from "./shipping-choice";

export const metadata: Metadata = {
  title: "Košík | Látky Velkoobchod",
  robots: { index: false },
};

const eyebrow =
  "text-[11px] font-semibold uppercase tracking-[0.55px] text-[#414845]";

/** Czech plural: 1 položka, 2–4 položky, 5+ položek. */
const itemsPhrase = (count: number): string =>
  count === 1
    ? "1 položka"
    : count < 5
      ? `${count} položky`
      : `${count} položek`;

export default async function CartPage({
  searchParams,
}: {
  searchParams: Promise<{ doprava?: string; platba?: string }>;
}) {
  const tier = await getViewerTier();
  if (tier === "anonymous") {
    redirect("/prihlaseni");
  }

  const choice = await searchParams;
  const cart =
    tier === "approved"
      ? await fetchCart({ shipping: choice.doprava, payment: choice.platba })
      : null;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="flex-1 bg-[#fff8f5]">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-4 py-8 sm:px-8 lg:px-12">
          <header className="flex flex-col gap-2">
            <p className={eyebrow}>B2B nákupní košík</p>
            <h1 className="font-[family-name:var(--font-newsreader)] text-[40px] leading-[48px] text-[#052920]">
              Souhrn velkoobchodní objednávky
            </h1>
          </header>

          {tier === "pending" ? (
            <p className="rounded-[8px] bg-[#fdf3e0] p-4 text-sm text-[#8a5a00]">
              Váš účet čeká na schválení. Košík a objednávání zpřístupníme po
              kontrole údajů, obvykle do 30 minut v pracovní době.
            </p>
          ) : cart === null ? (
            <p
              role="alert"
              className="rounded-[8px] bg-white p-4 text-sm text-[#414845]"
            >
              Košík se nepodařilo načíst. Zkuste to prosím za chvíli.
            </p>
          ) : cart.items.length === 0 ? (
            <div className="flex flex-col gap-3 rounded-[8px] bg-white p-6 text-sm text-[#414845]">
              <p>Váš košík je prázdný.</p>
              <a href="/" className="font-semibold text-[#1e3f35] underline">
                Přejít do katalogu
              </a>
            </div>
          ) : (
            <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
              <section className="flex flex-col gap-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-[family-name:var(--font-newsreader)] text-[28px] text-[#052920]">
                    Položky objednávky{" "}
                    <span className="text-base text-[#414845]">
                      ({itemsPhrase(cart.items.length)})
                    </span>
                  </h2>
                  <p className={eyebrow}>Ceny uvedeny bez DPH</p>
                </div>
                <ul className="flex flex-col gap-4">
                  {cart.items.map((line) => (
                    <CartItem key={line.productId} line={line} />
                  ))}
                </ul>
              </section>

              <aside className="flex h-fit flex-col gap-5 rounded-[8px] bg-white p-6 shadow-[0_1px_3px_rgba(0,0,0,0.08)]">
                <div>
                  <p className={eyebrow}>Rekapitulace</p>
                  <h2 className="font-[family-name:var(--font-newsreader)] text-[26px] text-[#052920]">
                    Souhrn objednávky
                  </h2>
                </div>

                <dl className="flex flex-col gap-2 rounded-[8px] bg-[#faf2ee] p-4 text-sm text-[#414845]">
                  <div className="flex justify-between">
                    <dt>Celkem položek</dt>
                    <dd className="font-semibold text-[#052920]">
                      {formatQuantity(cart.pieces)} jednotek
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Cena bez DPH</dt>
                    <dd className="font-semibold text-[#052920]">
                      {formatCzk(cart.net)}
                    </dd>
                  </div>
                  {cart.selectedShipping !== null ? (
                    <div className="flex justify-between">
                      <dt>Doprava</dt>
                      <dd className="font-semibold text-[#052920]">
                        {cart.shippingNet === 0
                          ? "Zdarma"
                          : formatCzk(cart.shippingNet)}
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between">
                    <dt>
                      {cart.vatRate === 0
                        ? "DPH 0 % (přenesená daňová povinnost)"
                        : `DPH ${cart.vatRate} %`}
                    </dt>
                    <dd>{formatCzk(cart.vat)}</dd>
                  </div>
                  <div className="mt-2 flex items-center justify-between rounded-[4px] bg-[#f4ece8] px-3 py-2">
                    <dt className="font-semibold text-[#052920]">
                      Celkem s DPH
                    </dt>
                    <dd className="font-[family-name:var(--font-newsreader)] text-[28px] text-[#052920]">
                      {formatCzk(cart.gross)}
                    </dd>
                  </div>
                </dl>

                <ShippingChoice
                  shipping={cart.shippingOptions}
                  selectedShipping={cart.selectedShipping}
                  payment={cart.paymentOptions}
                  selectedPayment={cart.selectedPayment}
                  freeFrom={cart.freeShippingFrom}
                  missing={cart.freeShippingMissing}
                />

                <button
                  type="button"
                  disabled
                  className="rounded-[4px] bg-[#052920] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
                >
                  Odeslat velkoobchodní objednávku →
                </button>
                <p className="text-xs text-[#414845]">
                  Odesílání objednávky připravujeme. Košík si můžete zatím
                  sestavit a uložit.
                </p>
              </aside>
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
