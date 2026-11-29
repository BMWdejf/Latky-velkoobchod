"use client";

import { useState } from "react";
import { formatCzk } from "@/lib/format";
import type { SetItem } from "@/lib/products";

/** Price per unit for a quantity: the tier with the highest limit reached, else the base price. */
export const priceFor = (item: SetItem, quantity: number): number =>
  [...item.tiers].reverse().find((tier) => quantity >= tier.from)?.price ??
  item.unitPrice;

/** Discount against the base price in whole percent, 0 without a discount. */
const discountPercent = (item: SetItem, price: number): number =>
  item.unitPrice > 0 ? Math.round((1 - price / item.unitPrice) * 100) : 0;

/**
 * "Konfigurace rozměrů a kusů": one row per item of the set with real stock,
 * MOQ and base price (without VAT). Every row starts at 0: nothing is ordered
 * until the customer asks for it. From 0 "+" jumps to the MOQ, then adds one
 * MOQ at a time; "−" removes one MOQ and goes back to 0 from the MOQ. The
 * number cannot be typed. There is no upper limit: most goods are pre-orders,
 * so a row can be ordered with stock 0 or with stock below the MOQ.
 */
export function SetConfigurator({ items }: { items: SetItem[] }) {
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
  const smallestMoq = Math.min(...items.map((item) => item.moq));

  return (
    <section className="flex flex-col gap-3 rounded-[16px] bg-white p-5">
      <div className="flex items-baseline justify-between gap-3">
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
                  Skladem: {item.stock} sad · MOQ: {item.moq} ks
                </p>
                {item.tiers.length > 0 ? (
                  <p className="text-xs text-[#414845]">
                    {item.tiers
                      .map(
                        (tier) =>
                          `od ${tier.from} ks: ${formatCzk(tier.price)}`,
                      )
                      .join(" · ")}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-3">
                <span className="flex flex-col items-end">
                  <span className="text-sm font-semibold text-[#052920]">
                    {formatCzk(price)}
                  </span>
                  {discount > 0 ? (
                    <span className="text-[11px] text-[#414845]">
                      <s>{formatCzk(item.unitPrice)}</s> · −{discount} %
                    </span>
                  ) : null}
                </span>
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
              </div>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        disabled
        className="rounded-[8px] bg-[#052920] px-4 py-3 text-center text-sm font-semibold text-white disabled:opacity-60"
      >
        Přidat do velkoobchodní objednávky ({totalPieces} sad ·{" "}
        {formatCzk(totalPrice)} bez DPH)
      </button>

      <div className="grid grid-cols-2 gap-3">
        <span className="rounded-[8px] bg-[#f4ece8] px-3 py-2 text-center text-sm text-[#052920]">
          Technický &amp; prací list (PDF)
        </span>
        <span className="rounded-[8px] bg-[#f4ece8] px-3 py-2 text-center text-sm text-[#052920]">
          Poptat vzorový set na testování
        </span>
      </div>
    </section>
  );
}
