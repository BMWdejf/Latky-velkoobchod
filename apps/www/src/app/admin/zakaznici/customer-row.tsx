"use client";

import { useActionState } from "react";
import type { AdminCustomer } from "@/lib/admin-api";
import { type DecisionState, decideCustomerAction } from "./actions";

const initial: DecisionState = { status: "idle" };

const MATCH_TEXT: Record<AdminCustomer["flexibeeMatch"], string> = {
  none: "Ve Flexibee nenalezena, při schválení se založí nový záznam.",
  email_claimed:
    "Firma je ve Flexibee a e-mail se shoduje s jejími údaji. E-mail ale zákazník nepotvrdil, berte to jen jako nápovědu.",
  review:
    "Firma nebo e-mail je ve Flexibee, ale k sobě nepatří. Zkontrolujte ručně, než schválíte.",
};

const STATUS: Record<AdminCustomer["status"], [string, string]> = {
  pending: ["Čeká na schválení", "bg-[#fdf3e0] text-[#8a5a00]"],
  approved: ["Schváleno", "bg-[#e8f3ee] text-[#1e3f35]"],
  rejected: ["Zamítnuto", "bg-[#fdecea] text-[#b3261e]"],
};

export function CustomerRow({ customer }: { customer: AdminCustomer }) {
  const [state, action, pending] = useActionState(
    decideCustomerAction,
    initial,
  );
  const [statusText, statusClass] = STATUS[customer.status];
  // A link that is not safe on its own must be confirmed by the admin.
  const needsConfirm = customer.flexibeeId !== null && !customer.autoLinkSafe;
  const needsCheck =
    customer.flexibeeMatch === "review" || customer.verification === "pending";

  return (
    <li className="flex flex-col gap-3 rounded-[4px] border border-[#e2ddd5] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-[#1c1917]">{customer.companyName}</p>
          <p className="text-xs text-[#57534e]">
            {[
              customer.ico && `IČO ${customer.ico}`,
              customer.vatId && `DIČ ${customer.vatId}`,
            ]
              .filter(Boolean)
              .join(" · ")}{" "}
            · {customer.companyAddress}
          </p>
        </div>
        <span
          className={`rounded-sm px-2 py-0.5 text-xs font-semibold ${statusClass}`}
        >
          {statusText}
        </span>
      </div>

      <p className="text-sm text-[#1c1917]">
        {customer.contactName}
        {customer.position ? ` (${customer.position})` : ""} · {customer.email}{" "}
        · {customer.phone}
      </p>

      <p className="text-xs text-[#57534e]">
        {customer.hasAccount
          ? `Účet v portálu: vytvořen${customer.account ? ` (${customer.account.email}, ${customer.account.emailVerified ? "e-mail ověřen" : "e-mail neověřen"})` : ""}`
          : "Účet v portálu: chybí"}
      </p>

      <p
        className={`text-xs ${needsCheck ? "font-semibold text-[#8a5a00]" : "text-[#57534e]"}`}
      >
        {MATCH_TEXT[customer.flexibeeMatch]}
        {customer.verification === "pending"
          ? " Údaje o firmě zadal zákazník ručně, registr je nepotvrdil."
          : ""}
        {customer.flexibeeId ? ` Flexibee ID: ${customer.flexibeeId}.` : ""}
      </p>

      {customer.status === "pending" ? (
        <form action={action} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={customer.id} />
          {needsConfirm ? (
            <>
              <input
                type="hidden"
                name="flexibeeId"
                value={customer.flexibeeId ?? ""}
              />
              <button
                type="submit"
                name="decision"
                value="approve_confirm"
                disabled={pending || !customer.hasAccount}
                className="rounded-[4px] bg-[#1e3f35] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                Potvrdit propojení s Flexibee ID {customer.flexibeeId} a
                schválit
              </button>
              <button
                type="submit"
                name="decision"
                value="approve_new"
                disabled={pending || !customer.hasAccount}
                className="rounded-[4px] border border-[#1e3f35] px-3 py-2 text-sm font-medium text-[#1e3f35] disabled:opacity-50"
              >
                Schválit a založit nový záznam
              </button>
            </>
          ) : (
            <button
              type="submit"
              name="decision"
              value="approve"
              disabled={pending || !customer.hasAccount}
              className="rounded-[4px] bg-[#1e3f35] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              Schválit a propojit s Flexibee
            </button>
          )}
          <button
            type="submit"
            name="decision"
            value="reject"
            disabled={pending}
            className="rounded-[4px] border border-[#e2ddd5] px-3 py-2 text-sm"
          >
            Zamítnout
          </button>
          {state.status === "error" ? (
            <p role="alert" className="text-sm font-semibold text-[#b3261e]">
              {state.message}
            </p>
          ) : null}
        </form>
      ) : null}
      {state.status === "done" ? (
        <output className="text-sm font-semibold text-[#1e3f35]">
          {state.message}
        </output>
      ) : null}
    </li>
  );
}
