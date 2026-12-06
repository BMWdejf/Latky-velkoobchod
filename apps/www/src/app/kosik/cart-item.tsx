"use client";

import { Minus, Plus } from "lucide-react";
import Image from "next/image";
import { useState, useTransition } from "react";
import type { CartLine } from "@/lib/cart";
import { formatCzk, formatQuantity } from "@/lib/format";
import { imageAlt } from "@/lib/image-alt";
import { removeFromCartAction, setCartQuantityAction } from "./actions";

const MAX_QUANTITY = 100_000;

/** One line of the cart: product, quantity stepper (one step = MOQ, roll or pack) and the line total. */
export function CartItem({ line }: { line: CartLine }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const unit = line.unit ?? "ks";

  const change = (quantity: number) =>
    startTransition(async () => {
      setError(null);
      const result = await setCartQuantityAction(line.productId, quantity);
      if (result.status === "error") {
        setError(result.message);
      }
    });

  const remove = () =>
    startTransition(async () => {
      setError(null);
      const result = await removeFromCartAction(line.productId);
      if (result.status === "error") {
        setError(result.message);
      }
    });

  const discount =
    line.unitPrice < line.basePrice && line.basePrice > 0
      ? Math.round((1 - line.unitPrice / line.basePrice) * 100)
      : 0;

  return (
    <li
      className={`flex flex-col gap-4 rounded-[8px] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.05)] sm:flex-row ${pending ? "opacity-60" : ""}`}
    >
      <div className="relative h-32 w-full shrink-0 overflow-hidden rounded-[4px] bg-[#f4ece8] sm:w-32">
        {line.imageUrl ? (
          <Image
            src={line.imageUrl}
            alt={imageAlt(line.imageUrl, line.name)}
            fill
            sizes="128px"
            unoptimized
            className="object-cover"
          />
        ) : null}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.04em] text-[#414845]">
            {line.sku ? (
              <span className="rounded-sm bg-[#f4ece8] px-2 py-0.5">
                SKU: {line.sku}
              </span>
            ) : null}
            {line.step > 1 ? (
              <span className="rounded-sm bg-[#f4ece8] px-2 py-0.5">
                1 krok = {formatQuantity(line.step)} {unit}
              </span>
            ) : null}
          </p>
          <h3 className="font-[family-name:var(--font-newsreader)] text-xl text-[#052920]">
            {line.slug ? <a href={`/${line.slug}`}>{line.name}</a> : line.name}
          </h3>
          {line.available ? (
            <p className="text-sm text-[#414845]">
              <span className="text-base font-bold text-[#052920]">
                {formatCzk(line.unitPrice)}/{unit}
              </span>{" "}
              bez DPH
              {discount > 0 ? (
                <span className="ml-2 text-xs">
                  <s>{formatCzk(line.basePrice)}</s> · −{discount} %
                </span>
              ) : null}
            </p>
          ) : (
            <p className="text-sm font-semibold text-[#b3261e]">
              Tento produkt už není v nabídce. Odeberte ho z košíku.
            </p>
          )}
        </div>
        {error ? (
          <p role="alert" className="text-xs font-semibold text-[#b3261e]">
            {error}
          </p>
        ) : null}
      </div>

      <div className="flex flex-row items-center justify-between gap-3 sm:flex-col sm:items-end">
        {line.available ? (
          <div className="flex items-center rounded-[4px] bg-[#f4ece8]">
            <button
              type="button"
              aria-label={`Ubrat ${line.name}`}
              disabled={pending || line.quantity <= line.step}
              onClick={() =>
                change(Math.max(line.quantity - line.step, line.step))
              }
              className="p-3 disabled:opacity-40"
            >
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <span
              className="flex min-w-16 flex-col items-center text-sm font-semibold text-[#052920]"
              aria-live="polite"
            >
              <span>
                {formatQuantity(line.quantity)} {unit}
              </span>
              {line.step > 1 ? (
                <span className="text-[11px] font-normal text-[#414845]">
                  {formatQuantity(line.quantity / line.step)} ×{" "}
                  {formatQuantity(line.step)}
                </span>
              ) : null}
            </span>
            <button
              type="button"
              aria-label={`Přidat ${line.name}`}
              disabled={pending || line.quantity + line.step > MAX_QUANTITY}
              onClick={() => change(line.quantity + line.step)}
              className="p-3 disabled:opacity-40"
            >
              <Plus className="size-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}
        <div className="text-right">
          {line.available ? (
            <>
              <p className="font-[family-name:var(--font-newsreader)] text-2xl text-[#052920]">
                {formatCzk(line.lineTotal)}
              </p>
              <p className="text-xs text-[#414845]">bez DPH</p>
            </>
          ) : null}
          <button
            type="button"
            disabled={pending}
            onClick={remove}
            className="mt-1 text-xs font-semibold text-[#414845] underline disabled:opacity-60"
          >
            Odebrat
          </button>
        </div>
      </div>
    </li>
  );
}
