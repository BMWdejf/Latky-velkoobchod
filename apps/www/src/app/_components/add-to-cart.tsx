"use client";

import { Minus, Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { track } from "@/lib/tracking";
import { addToCartAction } from "../kosik/actions";

type AddToCartProps = {
  productId: string;
  productName: string;
  unit: string | null;
  /** One click of the stepper: the minimum order, a roll or a pack. */
  step: number;
};

/** Quantity stepper with "Do objednávky" for an approved customer. */
export function AddToCart({
  productId,
  productName,
  unit,
  step,
}: AddToCartProps) {
  const [quantity, setQuantity] = useState(step);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const label = unit ?? "ks";

  const add = () =>
    startTransition(async () => {
      setMessage(null);
      const result = await addToCartAction([{ productId, quantity, step }]);
      if (result.status === "ok") {
        track({
          name: "add_to_cart",
          items: [{ id: productId, name: productName, quantity }],
        });
      }
      setMessage(
        result.status === "ok"
          ? { ok: true, text: "Přidáno do košíku." }
          : { ok: false, text: result.message },
      );
    });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <div className="flex items-stretch overflow-hidden rounded-sm border border-hairline bg-card">
          <button
            type="button"
            onClick={() => setQuantity((value) => Math.max(step, value - step))}
            disabled={quantity <= step}
            aria-label={`Snížit množství: ${productName}`}
            className="flex w-9 items-center justify-center border-r border-hairline text-foreground hover:bg-muted disabled:opacity-40"
          >
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <output
            className="flex min-w-14 items-center justify-center px-2 text-sm font-semibold text-foreground"
            aria-live="polite"
          >
            {quantity} {label}
          </output>
          <button
            type="button"
            onClick={() => setQuantity((value) => value + step)}
            aria-label={`Zvýšit množství: ${productName}`}
            className="flex w-9 items-center justify-center border-l border-hairline text-foreground hover:bg-muted"
          >
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>
        <button
          type="button"
          onClick={add}
          disabled={pending}
          className="h-10 flex-1 rounded-sm bg-brand px-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {pending ? "Přidávám…" : "Do objednávky"}
        </button>
      </div>
      {message ? (
        <p
          role={message.ok ? "status" : "alert"}
          className={`text-xs font-semibold ${message.ok ? "text-brand" : "text-[#b3261e]"}`}
        >
          {message.text}
          {message.ok ? (
            <>
              {" "}
              <a href="/kosik" className="underline">
                Zobrazit košík
              </a>
            </>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
