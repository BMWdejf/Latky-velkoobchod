"use client";

import { useState, useTransition } from "react";
import { track } from "@/lib/tracking";
import { addToCartAction } from "../kosik/actions";

/** "Přidat do objednávky": puts one piece of a product without variants in the cart. */
export function AddOneToCart({ productId }: { productId: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const add = () =>
    startTransition(async () => {
      setMessage(null);
      const result = await addToCartAction([
        { productId, quantity: 1, step: 1 },
      ]);
      if (result.status === "ok") {
        track({
          name: "add_to_cart",
          items: [{ id: productId, quantity: 1 }],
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
      <button
        type="button"
        onClick={add}
        disabled={pending}
        className="h-10 rounded-sm bg-brand px-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
      >
        {pending ? "Přidávám…" : "Přidat do objednávky"}
      </button>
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
