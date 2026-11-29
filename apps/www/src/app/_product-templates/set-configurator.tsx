"use client";

import { useState } from "react";
import { formatCzk } from "@/lib/format";
import type { SetItem } from "@/lib/products";

/**
 * "Konfigurace rozměrů a kusů": one row per item of the set with real stock,
 * MOQ and base price (without VAT). From 0 the stepper jumps to the MOQ, and
 * back to 0 below it; the quantity never exceeds the stock.
 */
export function SetConfigurator({ items }: { items: SetItem[] }) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const quantityOf = (item: SetItem) => quantities[item.id] ?? 0;

  const change = (item: SetItem, next: number) =>
    setQuantities((current) => ({ ...current, [item.id]: next }));

  const increase = (item: SetItem) => {
    const current = quantityOf(item);
    change(item, Math.min(current === 0 ? item.moq : current + 1, item.stock));
  };
  const decrease = (item: SetItem) => {
    const current = quantityOf(item);
    change(item, current <= item.moq ? 0 : current - 1);
  };

  const totalPieces = items.reduce((sum, item) => sum + quantityOf(item), 0);
  const totalPrice = items.reduce(
    (sum, item) => sum + quantityOf(item) * item.unitPrice,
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
          const soldOut = item.stock === 0;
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
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-[#052920]">
                  {formatCzk(item.unitPrice)}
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
                    disabled={soldOut || quantity >= item.stock}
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
