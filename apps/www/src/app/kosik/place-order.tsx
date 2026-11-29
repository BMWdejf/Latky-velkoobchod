"use client";

import { useActionState } from "react";
import { type PlaceOrderState, placeOrderAction } from "./order-actions";

const initial: PlaceOrderState = { status: "idle" };

/** Note and the button that sends the order. The chosen delivery and payment go along. */
export function PlaceOrder({
  shipping,
  payment,
}: {
  shipping: string | null;
  payment: string | null;
}) {
  const [state, action, pending] = useActionState(placeOrderAction, initial);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="shipping" value={shipping ?? ""} />
      <input type="hidden" name="payment" value={payment ?? ""} />
      <label className="flex flex-col gap-1 text-xs font-semibold text-[#414845]">
        Poznámka k objednávce
        <textarea
          name="note"
          rows={3}
          maxLength={500}
          placeholder="Např. prosím zavolat před doručením"
          className="rounded-[4px] border border-[#e2ddd5] bg-[#f4ece8] px-3 py-2 text-sm font-normal text-[#052920]"
        />
      </label>
      {state.status === "error" ? (
        <p role="alert" className="text-sm font-semibold text-[#b3261e]">
          {state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-[4px] bg-[#052920] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Odesílám…" : "Odeslat velkoobchodní objednávku →"}
      </button>
    </form>
  );
}
