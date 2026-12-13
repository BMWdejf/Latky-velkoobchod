"use client";

import { useState, useTransition } from "react";
import { formatCzk } from "@/lib/format";
import type { ProductDetail, SetItem } from "@/lib/products";
import { track } from "@/lib/tracking";
import { addToCartAction } from "../kosik/actions";
import { InquiryButton } from "./inquiry-button";

/** Price per unit for a quantity: the tier with the highest limit reached, else the base price. */
export const priceFor = (item: SetItem, quantity: number): number =>
  [...item.tiers].reverse().find((tier) => quantity >= tier.from)?.price ??
  item.unitPrice ??
  0;

/** Discount against the base price in whole percent, 0 without a discount. */
export const discountPercent = (item: SetItem, price: number): number =>
  item.unitPrice !== null && item.unitPrice > 0
    ? Math.round((1 - price / item.unitPrice) * 100)
    : 0;

/**
 * "Konfigurace rozměrů a kusů": one row per item of the set with real stock,
 * MOQ and base price (without VAT). Every row starts at 0: nothing is ordered
 * until the customer asks for it. From 0 "+" jumps to the MOQ, then adds one
 * MOQ at a time; "−" removes one MOQ and goes back to 0 from the MOQ. The
 * number cannot be typed. There is no upper limit: most goods are pre-orders,
 * so a row can be ordered with stock 0 or with stock below the MOQ.
 */
export function SetConfigurator({
  items,
  productSlug,
  productName,
  turnstileSiteKey,
  viewer,
}: {
  items: SetItem[];
  productSlug: string;
  productName: string;
  turnstileSiteKey: string | null;
  /** `anonymous` sees no price and stock, only `approved` can order. */
  viewer: ProductDetail["viewer"];
}) {
  const showPrices = viewer !== "anonymous";
  const canOrder = viewer === "approved";
  const [adding, startAdding] = useTransition();
  const [added, setAdded] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const quantityOf = (item: SetItem) => quantities[item.id] ?? 0;

  const change = (item: SetItem, next: number) =>
    setQuantities((current) => ({ ...current, [item.id]: next }));

  const increase = (item: SetItem) => change(item, quantityOf(item) + item.moq);
  const decrease = (item: SetItem) =>
    change(item, Math.max(quantityOf(item) - item.moq, 0));

  const totalPieces = items.reduce((sum, item) => sum + quantityOf(item), 0);
  const totalPrice = items.reduce(
    (sum, item) => sum + quantityOf(item) * priceFor(item, quantityOf(item)),
    0,
  );
  const addToCart = () =>
    startAdding(async () => {
      setAdded(null);
      const result = await addToCartAction(
        items
          .filter((item) => quantityOf(item) > 0)
          .map((item) => ({
            productId: item.id,
            quantity: quantityOf(item),
            step: item.moq,
          })),
      );
      if (result.status === "ok") {
        track({
          name: "add_to_cart",
          items: items
            .filter((item) => quantityOf(item) > 0)
            .map((item) => ({ id: item.id, quantity: quantityOf(item) })),
        });
        setQuantities({});
        setAdded({ ok: true, text: "Přidáno do košíku." });
      } else {
        setAdded({ ok: false, text: result.message });
      }
    });
  const smallestMoq = Math.min(...items.map((item) => item.moq));

  return (
    <section className="flex flex-col gap-3 rounded-[16px] bg-white p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.55px] text-[#052920]">
          Konfigurace rozměrů a kusů
        </h2>
        <p className="text-xs text-[#414845]">
          Minimální odběr celkem: {smallestMoq} ks
        </p>
      </div>

      <ul className="flex flex-col gap-2">
        {items.map((item) => {
          const quantity = quantityOf(item);
          const price = priceFor(item, quantity);
          const discount = discountPercent(item, price);
          return (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] bg-[#faf2ee] p-3"
            >
              <div>
                <p className="text-sm font-semibold text-[#052920]">
                  {item.name}
                </p>
                <p className="text-xs text-[#414845]">
                  {item.stock !== null ? `Skladem: ${item.stock} sad · ` : ""}
                  MOQ: {item.moq} ks
                </p>
              </div>
              <div className="flex w-full items-center justify-between gap-3 sm:ml-auto sm:w-auto">
                {showPrices ? (
                  <span className="flex flex-col items-end">
                    <span className="text-sm font-semibold text-[#052920]">
                      {formatCzk(price)}
                    </span>
                    {discount > 0 && item.unitPrice !== null ? (
                      <span className="text-[11px] text-[#414845]">
                        <s>{formatCzk(item.unitPrice)}</s> · −{discount} %
                      </span>
                    ) : null}
                  </span>
                ) : null}
                {canOrder ? (
                  <div className="flex items-center rounded-sm bg-white text-sm">
                    <button
                      type="button"
                      aria-label={`Ubrat ${item.name}`}
                      disabled={quantity === 0}
                      onClick={() => decrease(item)}
                      className="px-3 py-1 disabled:opacity-40"
                    >
                      −
                    </button>
                    <output className="min-w-6 text-center" aria-live="polite">
                      {quantity}
                    </output>
                    <button
                      type="button"
                      aria-label={`Přidat ${item.name}`}
                      onClick={() => increase(item)}
                      className="px-3 py-1 disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      {canOrder ? (
        <>
          <button
            type="button"
            disabled={adding || totalPieces === 0}
            onClick={addToCart}
            className="rounded-[8px] bg-[#052920] px-4 py-3 text-center text-sm font-semibold text-white disabled:opacity-60"
          >
            {adding
              ? "Přidávám…"
              : `Přidat do velkoobchodní objednávky (${totalPieces} sad · ${formatCzk(totalPrice)} bez DPH)`}
          </button>
          {added ? (
            <p
              role={added.ok ? "status" : "alert"}
              className={`text-sm font-semibold ${added.ok ? "text-[#1e3f35]" : "text-[#b3261e]"}`}
            >
              {added.text}
              {added.ok ? (
                <>
                  {" "}
                  <a href="/kosik" className="underline">
                    Zobrazit košík
                  </a>
                </>
              ) : null}
            </p>
          ) : null}
        </>
      ) : viewer === "pending" ? (
        <p className="rounded-[8px] bg-[#fdf3e0] px-4 py-3 text-sm text-[#8a5a00]">
          Váš účet čeká na schválení. Objednávat můžete po jeho schválení.
        </p>
      ) : (
        <p className="rounded-[8px] bg-[#052920] px-4 py-3 text-center text-sm text-white">
          Ceny, skladovou dostupnost a objednávání uvidíte po{" "}
          <a href="/prihlaseni" className="font-semibold underline">
            přihlášení
          </a>{" "}
          nebo{" "}
          <a href="/registrace" className="font-semibold underline">
            registraci
          </a>
          .
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <InquiryButton
          productSlug={productSlug}
          productName={productName}
          siteKey={turnstileSiteKey}
          kind={
            items.some((item) => item.stock === null || item.stock > 0)
              ? "dotaz"
              : "poptavka"
          }
        />
        <span className="rounded-[8px] bg-[#f4ece8] px-3 py-2 text-center text-sm text-[#052920]">
          Poptat vzorový set na testování
        </span>
      </div>
    </section>
  );
}
