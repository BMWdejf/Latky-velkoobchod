export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { formatCzk, formatQuantity } from "@/lib/format";
import { imageAlt } from "@/lib/image-alt";
import { fetchOrder } from "@/lib/orders";
import { getViewerTier } from "@/lib/viewer";
import { SiteFooter } from "../../_components/site-footer";
import { SiteHeader } from "../../_components/site-header";
import { TrackEvent } from "../../_components/track-event";

export const metadata: Metadata = {
  title: "Objednávka | Látky Velkoobchod",
  robots: { index: false },
};

const eyebrow =
  "text-[11px] font-semibold uppercase tracking-[0.55px] text-[#414845]";

/** An order of the signed-in customer: what was ordered, the delivery and the totals. */
export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ number: string }>;
  /** `nova=1` right after the order was sent: counted once as a purchase. */
  searchParams?: Promise<{ nova?: string }>;
}) {
  if ((await getViewerTier()) !== "approved") {
    redirect("/prihlaseni");
  }
  const { number } = await params;
  const order = await fetchOrder(decodeURIComponent(number));
  if (!order) {
    notFound();
  }

  const isNew = (await searchParams)?.nova === "1";

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      {isNew && (
        <TrackEvent
          event={{
            name: "purchase",
            orderId: order.number,
            value: order.net,
            items: order.items.map((item) => ({
              id: item.productId,
              name: item.name,
              quantity: item.quantity,
            })),
          }}
        />
      )}
      <main className="flex-1 bg-[#fff8f5]">
        <div className="mx-auto flex w-full max-w-[960px] flex-col gap-6 px-4 py-8 sm:px-8">
          <header className="flex flex-col gap-2">
            <p className={eyebrow}>Objednávka</p>
            <h1 className="font-[family-name:var(--font-newsreader)] text-[36px] leading-[44px] text-[#052920]">
              #{order.number}
            </h1>
            <p className="rounded-[8px] bg-[#d6f0e4] p-3 text-sm text-[#1e3f35]">
              Děkujeme, objednávku jsme přijali. Potvrzení jsme poslali na{" "}
              {order.email}.
            </p>
          </header>

          <ul className="flex flex-col gap-3">
            {order.items.map((item) => (
              <li
                key={`${item.productId}-${item.name}`}
                className="flex items-center gap-4 rounded-[8px] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
              >
                <div className="relative size-20 shrink-0 overflow-hidden rounded-[4px] bg-[#f4ece8]">
                  {item.imageUrl ? (
                    <Image
                      src={item.imageUrl}
                      alt={imageAlt(item.imageUrl, item.name)}
                      fill
                      sizes="80px"
                      unoptimized
                      className="object-cover"
                    />
                  ) : null}
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-[#052920]">
                    {item.slug ? (
                      <a
                        href={`/${item.slug}`}
                        className="underline decoration-[#c1c8c4] underline-offset-2 hover:decoration-[#052920]"
                      >
                        {item.name}
                      </a>
                    ) : (
                      item.name
                    )}
                  </p>
                  <p className="text-xs text-[#414845]">
                    {item.sku ? `SKU: ${item.sku} · ` : ""}
                    {formatQuantity(item.quantity)} {item.unit ?? "ks"} ×{" "}
                    {formatCzk(item.unitPrice)}
                  </p>
                </div>
                <p className="font-semibold text-[#052920]">
                  {formatCzk(item.lineTotal)}
                </p>
              </li>
            ))}
          </ul>

          <div className="grid gap-4 md:grid-cols-2">
            <dl className="flex flex-col gap-2 rounded-[8px] bg-white p-5 text-sm shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
              <div className="flex justify-between">
                <dt>Zboží bez DPH</dt>
                <dd>{formatCzk(order.net)}</dd>
              </div>
              {order.shippingLabel ? (
                <div className="flex justify-between">
                  <dt>Doprava: {order.shippingLabel}</dt>
                  <dd>
                    {order.shippingNet === 0
                      ? "Zdarma"
                      : formatCzk(order.shippingNet)}
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between">
                <dt>
                  {order.vatRate === 0
                    ? "DPH 0 % (přenesená daňová povinnost)"
                    : `DPH ${order.vatRate} %`}
                </dt>
                <dd>{formatCzk(order.vat)}</dd>
              </div>
              <div className="mt-1 flex justify-between border-t border-[#e2ddd5] pt-2 text-base font-semibold text-[#052920]">
                <dt>Celkem s DPH</dt>
                <dd>{formatCzk(order.gross)}</dd>
              </div>
            </dl>

            <dl className="flex flex-col gap-2 rounded-[8px] bg-white p-5 text-sm text-[#414845] shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
              <div>
                <dt className={eyebrow}>Doručovací adresa</dt>
                <dd className="text-[#052920]">{order.deliveryAddress}</dd>
              </div>
              {order.paymentLabel ? (
                <div>
                  <dt className={eyebrow}>Platba</dt>
                  <dd className="text-[#052920]">{order.paymentLabel}</dd>
                </div>
              ) : null}
              {order.note ? (
                <div>
                  <dt className={eyebrow}>Poznámka</dt>
                  <dd className="text-[#052920]">{order.note}</dd>
                </div>
              ) : null}
            </dl>
          </div>

          <a
            href="/ucet"
            className="text-sm font-semibold text-[#1e3f35] underline"
          >
            Zpět na můj účet
          </a>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
