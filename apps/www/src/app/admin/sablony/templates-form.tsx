"use client";

import { useActionState } from "react";
import type { StockType } from "@/lib/admin-api";
import {
  PRODUCT_TEMPLATES,
  type ProductTemplateSettings,
  TEMPLATE_LABELS,
} from "@/lib/product-templates";
import { type SaveState, saveTemplatesAction } from "../actions";

const initialState: SaveState = { status: "idle" };

type TemplatesFormProps = {
  stockTypes: StockType[];
  settings: ProductTemplateSettings;
};

export function TemplatesForm({ stockTypes, settings }: TemplatesFormProps) {
  const [state, formAction, isPending] = useActionState(
    saveTemplatesAction,
    initialState,
  );

  // Types stored in the settings but missing from the price list stay editable.
  const codes = [
    ...new Set([
      ...stockTypes.map((stockType) => stockType.code),
      ...Object.keys(settings.byStockType),
    ]),
  ];

  return (
    <form
      action={formAction}
      className="flex flex-col gap-4 rounded-[4px] border border-[#e2ddd5] bg-white p-4"
    >
      <div className="flex flex-col gap-1 text-sm font-medium">
        <span>Výchozí šablona (pro typy bez vlastní volby)</span>
        <TemplateSelect
          name="defaultTemplate"
          label="Výchozí šablona"
          value={settings.defaultTemplate}
          allowEmpty={false}
        />
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium">Typy zásob</legend>
        {codes.length === 0 ? (
          <p className="text-sm text-[#57534e]">
            V Flexibee zatím nejsou žádné produkty s typem zásoby.
          </p>
        ) : null}
        {codes.map((code) => {
          const count = stockTypes.find((item) => item.code === code)?.count;
          return (
            <div
              key={code}
              className="flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <span>
                {code}
                {count !== undefined ? (
                  <span className="text-[#57534e]"> · {count} produktů</span>
                ) : null}
              </span>
              <TemplateSelect
                name={`stock:${code}`}
                label={`Šablona pro ${code}`}
                value={settings.byStockType[code] ?? ""}
                allowEmpty
                emptyLabel={`Výchozí (${TEMPLATE_LABELS[settings.defaultTemplate]})`}
              />
            </div>
          );
        })}
      </fieldset>

      <button
        type="submit"
        disabled={isPending}
        className="self-start rounded-[4px] bg-[#1e3f35] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {isPending ? "Ukládám…" : "Uložit šablony"}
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

function TemplateSelect({
  name,
  label,
  value,
  allowEmpty,
  emptyLabel = "Výchozí",
}: {
  name: string;
  label: string;
  value: string;
  allowEmpty: boolean;
  emptyLabel?: string;
}) {
  return (
    <select
      name={name}
      aria-label={label}
      defaultValue={value}
      className="rounded-[4px] border border-[#e2ddd5] bg-white px-3 py-2"
    >
      {allowEmpty ? <option value="">{emptyLabel}</option> : null}
      {PRODUCT_TEMPLATES.map((template) => (
        <option key={template} value={template}>
          {TEMPLATE_LABELS[template]}
        </option>
      ))}
    </select>
  );
}
