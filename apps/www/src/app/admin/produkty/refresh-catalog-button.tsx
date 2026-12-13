"use client";

import { useActionState } from "react";
import { refreshCatalogAction, type SaveState } from "../actions";

const IDLE: SaveState = { status: "idle" };

/** Drops the cached Flexibee data, for a change that must show on the web at once. */
export function RefreshCatalogButton() {
  const [state, action, pending] = useActionState(refreshCatalogAction, IDLE);

  return (
    <form action={action} className="mb-3 flex items-center justify-end gap-3">
      <output className="text-xs text-[#57534e]">
        {state.status === "saved"
          ? "Data se načtou znovu z Flexibee."
          : state.message}
      </output>
      <button
        type="submit"
        disabled={pending}
        className="flex h-[30px] shrink-0 items-center rounded-[4px] border border-[#e2ddd5] bg-white px-3 text-xs font-semibold text-[#57534e] disabled:opacity-60"
      >
        {pending ? "Obnovuji…" : "Obnovit data z Flexibee"}
      </button>
    </form>
  );
}
