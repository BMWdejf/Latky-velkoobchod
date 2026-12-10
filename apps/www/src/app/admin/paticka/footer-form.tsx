"use client";

import { useState, useTransition } from "react";
import type { FooterSettings } from "@/lib/footer";
import { type SaveState, saveFooterAction } from "../actions";

const HELPDESK_FIELDS = [
  ["title", "Nadpis"],
  ["phoneIntro", "Text nad telefonem"],
  ["phone", "Telefon"],
  ["hours", "Provozní doba"],
  ["emailIntro", "Text nad e-mailem"],
  ["email", "E-mail"],
] as const;

const inputClass =
  "rounded-[4px] border border-[#e2ddd5] bg-white px-3 py-2 text-sm font-normal";
const fieldsetClass =
  "flex flex-col gap-3 rounded-[4px] border border-[#e2ddd5] bg-white p-4";

export function FooterForm({ footer }: { footer: FooterSettings }) {
  const [state, setState] = useState<SaveState>({ status: "idle" });
  const [isPending, startTransition] = useTransition();

  // Submitted by hand: a form action would reset the fields and lose a refused edit.
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      setState(await saveFooterAction(state, formData));
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {footer.columns.map((column, index) => (
        <fieldset
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed columns
          key={index}
          className={fieldsetClass}
        >
          <legend className="text-sm font-medium">Sloupec {index + 1}</legend>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Nadpis
            <input
              name={`column${index}.title`}
              defaultValue={column.title}
              maxLength={120}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Položky (každá na vlastní řádek, nejvýš 12)
            <textarea
              name={`column${index}.items`}
              defaultValue={column.items.join("\n")}
              rows={6}
              className={inputClass}
            />
          </label>
        </fieldset>
      ))}

      <fieldset className={fieldsetClass}>
        <legend className="text-sm font-medium">Sloupec 4 – kontakty</legend>
        {HELPDESK_FIELDS.map(([field, label]) => (
          <label
            key={field}
            className="flex flex-col gap-1 text-sm font-medium"
          >
            {label}
            <input
              name={`helpdesk.${field}`}
              defaultValue={footer.helpdesk[field]}
              maxLength={120}
              className={inputClass}
            />
          </label>
        ))}
      </fieldset>

      <button
        type="submit"
        disabled={isPending}
        className="self-start rounded-[4px] bg-[#1e3f35] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {isPending ? "Ukládám…" : "Uložit patičku"}
      </button>

      {state.status === "saved" ? (
        <output className="text-sm">Uloženo.</output>
      ) : null}
      {state.status === "error" ? (
        <p role="alert" className="text-sm">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
