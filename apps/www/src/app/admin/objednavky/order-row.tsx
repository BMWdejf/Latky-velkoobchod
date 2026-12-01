"use client";

import { useActionState } from "react";
import type { AdminOrder } from "@/lib/admin-api";
import { formatCzk } from "@/lib/format";
import { type ResendState, resendOrderAction } from "./actions";

const initial: ResendState = { status: "idle" };

const STATUS: Record<AdminOrder["flexibeeStatus"], [string, string]> = {
  sent: ["Zapsáno do Flexibee", "bg-[#e8f3ee] text-[#1e3f35]"],
  failed: ["Nezapsáno do Flexibee", "bg-[#fdecea] text-[#b3261e]"],
  pending: ["Čeká na zápis", "bg-[#fdf3e0] text-[#8a5a00]"],
};

export function OrderRow({ order }: { order: AdminOrder }) {
  const [state, action, pending] = useActionState(resendOrderAction, initial);
  const [statusText, statusClass] = STATUS[order.flexibeeStatus];

  return (
    <li className="flex flex-col gap-2 rounded-[4px] border border-[#e2ddd5] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-[#1c1917]">#{order.number}</p>
          <p className="text-xs text-[#57534e]">
            {order.companyName} · {order.contactName} · {order.email} ·{" "}
            {new Date(order.createdAt).toLocaleString("cs-CZ")}
          </p>
        </div>
        <span
          className={`rounded-sm px-2 py-0.5 text-xs font-semibold ${statusClass}`}
        >
          {statusText}
        </span>
      </div>

      <p className="text-sm text-[#1c1917]">
        {formatCzk(order.net + order.shippingNet)} bez DPH ·{" "}
        {formatCzk(order.gross)} s DPH
        {order.shippingLabel ? ` · ${order.shippingLabel}` : ""}
        {order.paymentLabel ? ` · ${order.paymentLabel}` : ""}
        {order.flexibeeId ? ` · Flexibee ID ${order.flexibeeId}` : ""}
      </p>
      {order.note ? (
        <p className="text-xs text-[#57534e]">Poznámka: {order.note}</p>
      ) : null}
      {order.flexibeeStatus === "failed" && order.flexibeeError ? (
        <p role="alert" className="text-xs font-semibold text-[#b3261e]">
          {order.flexibeeError}
        </p>
      ) : null}

      {order.flexibeeStatus !== "sent" ? (
        <form action={action} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={order.id} />
          <button
            type="submit"
            disabled={pending}
            className="rounded-[4px] bg-[#1e3f35] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {pending ? "Odesílám…" : "Odeslat znovu do Flexibee"}
          </button>
        </form>
      ) : null}
      {state.status !== "idle" ? (
        <output
          className={`text-sm font-semibold ${state.status === "done" ? "text-[#1e3f35]" : "text-[#b3261e]"}`}
        >
          {state.message}
        </output>
      ) : null}
    </li>
  );
}
