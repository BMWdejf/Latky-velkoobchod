"use client";

import { useState, useTransition } from "react";
import { formatCzk, formatQuantity } from "@/lib/format";
import type { ProductDetail, SetItem } from "@/lib/products";
import { addToCartAction } from "../kosik/actions";
import { discountPercent, priceFor } from "./set-configurator";

/**
 * Order block of the fabric template: one row per color (the items of the
 * set), or a single row for the product itself when it has no colors. Each row
 * steps by its MOQ and is priced by its own quantity tiers. Only an approved
 * visitor can order; the others see why not.
 */
export function FabricOrder({ product }: { product: ProductDetail }) {
  const unit = product.unit ?? "ks";
  const rows: SetItem[] =
    product.setItems.length > 0
      ? product.setItems
      : [
          {
            id: product.id,
            name: product.name,
            unit: product.unit,
            stock: product.stock,
            moq: product.minOrder ?? 1,
            unitPrice: product.unitPrice,
            tiers: product.tiers,
          },
        ];
  const showPrices = product.viewer !== "anonymous";
  const canOrder = product.viewer === "approved";
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [adding, startAdding] = useTransition();
  const [added, setAdded] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const quantityOf = (row: SetItem) => quantities[row.id] ?? 0;
  const change = (row: SetItem, next: number) =>
    setQuantities((current) => ({ ...current, [row.id]: next }));

  const total = rows.reduce((sum, row) => sum + quantityOf(row), 0);
  const totalPrice = rows.reduce(
    (sum, row) => sum + quantityOf(row) * priceFor(row, quantityOf(row)),
    0,
  );
  const add = () =>
    startAdding(async () => {
      setAdded(null);
      const result = await addToCartAction(
        rows
          .filter((row) => quantityOf(row) > 0)
          .map((row) => ({
            productId: row.id,
            quantity: quantityOf(row),
            step: row.moq,
          })),
      );
      if (result.status === "ok") {
        setQuantities({});
        setAdded({ ok: true, text: "Přidáno do košíku." });
      } else {
        setAdded({ ok: false, text: result.message });
      }
    });

  return (
    <section className="flex flex-col gap-3 rounded-[8px] bg-white p-5 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)]">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.55px] text-[#052920]">
        {product.setItems.some((item) => item.id !== product.id)
          ? "Barvy a množství"
          : "Množství"}
      </h2>

      <ul className="flex flex-col gap-2">
        {rows.map((row) => {
          const quantity = quantityOf(row);
          const price = priceFor(row, quantity);
          const discount = discountPercent(row, price);
          return (
            <li
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] bg-[#faf2ee] p-3"
            >
              <div>
                <p className="text-sm font-semibold text-[#052920]">
                  {row.name}
                </p>
                <p className="text-xs text-[#414845]">
                  {showPrices && row.stock !== null
                    ? `Skladem: ${formatQuantity(row.stock)} ${unit} · `
                    : ""}
                  MOQ: {row.moq} {unit}
                </p>
              </div>
              <div className="flex w-full items-center justify-between gap-3 sm:ml-auto sm:w-auto">
                {showPrices && row.unitPrice !== null ? (
                  <span className="flex flex-col items-end">
                    <span className="text-sm font-semibold text-[#052920]">
                      {formatCzk(price)}
                    </span>
                    {discount > 0 ? (
                      <span className="text-[11px] text-[#414845]">
                        <s>{formatCzk(row.unitPrice)}</s> · −{discount} %
                      </span>
                    ) : null}
                  </span>
                ) : null}
                {canOrder ? (
                  <div className="flex items-center rounded-sm bg-white text-sm">
                    <button
                      type="button"
                      aria-label={`Ubrat ${row.name}`}
                      disabled={quantity === 0}
                      onClick={() =>
                        change(row, Math.max(quantity - row.moq, 0))
                      }
                      className="px-3 py-1 disabled:opacity-40"
                    >
                      −
                    </button>
                    <output className="min-w-10 text-center" aria-live="polite">
                      {quantity} {unit}
                    </output>
                    <button
                      type="button"
                      aria-label={`Přidat ${row.name}`}
                      onClick={() => change(row, quantity + row.moq)}
                      className="px-3 py-1"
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
            disabled={adding || total === 0}
            onClick={add}
            className="rounded-[8px] bg-[#052920] px-4 py-3 text-center text-sm font-semibold text-white disabled:opacity-60"
          >
            {adding
              ? "Přidávám…"
              : `Přidat do objednávky (${formatQuantity(total)} ${unit} · ${formatCzk(totalPrice)} bez DPH)`}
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
      ) : product.viewer === "pending" ? (
        <p className="rounded-[8px] bg-[#fdf3e0] px-4 py-3 text-sm text-[#8a5a00]">
          Objednávat můžete po schválení účtu.
        </p>
      ) : null}
    </section>
  );
}
