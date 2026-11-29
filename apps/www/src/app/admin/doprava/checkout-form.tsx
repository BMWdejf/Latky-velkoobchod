"use client";

import { useActionState, useState } from "react";
import type {
  CheckoutSettings,
  FlexibeeForm,
  FlexibeeForms,
} from "@/lib/checkout-settings";
import { type SaveState, saveCheckoutAction } from "../actions";

const initialState: SaveState = { status: "idle" };

const input =
  "rounded-[4px] border border-[#e2ddd5] bg-white px-2 py-1.5 text-sm disabled:bg-[#f5f5f4] disabled:text-[#a8a29e]";

type Row = {
  code: string;
  /** Name in Flexibee; null for a code that Flexibee no longer has. */
  flexibeeName: string | null;
  on: boolean;
  label: string;
  description: string;
  price: string;
};

/** One row per Flexibee form; saved choices that Flexibee lost stay visible so they can be dropped. */
const rowsFor = (
  forms: FlexibeeForm[],
  saved: Array<{
    code: string;
    label: string;
    description: string;
    price?: number;
  }>,
): Row[] => {
  const byCode = new Map(saved.map((option) => [option.code, option]));
  const rows: Row[] = forms.map((form) => {
    const option = byCode.get(form.code);
    return {
      code: form.code,
      flexibeeName: form.name,
      on: option !== undefined,
      label: option?.label ?? form.name,
      description: option?.description ?? "",
      price: option?.price !== undefined ? String(option.price) : "0",
    };
  });
  for (const option of saved) {
    if (!forms.some((form) => form.code === option.code)) {
      rows.push({
        code: option.code,
        flexibeeName: null,
        on: true,
        label: option.label,
        description: option.description,
        price: String(option.price ?? 0),
      });
    }
  }
  return rows;
};

export function CheckoutForm({
  forms,
  settings,
}: {
  forms: FlexibeeForms;
  settings: CheckoutSettings;
}) {
  const [state, formAction, isPending] = useActionState(
    saveCheckoutAction,
    initialState,
  );
  const [shipping, setShipping] = useState(() =>
    rowsFor(forms.shipping, settings.shipping),
  );
  const [payment, setPayment] = useState(() =>
    rowsFor(forms.payment, settings.payment),
  );
  const [orderType, setOrderType] = useState(settings.orderType);
  const [freeFrom, setFreeFrom] = useState(
    settings.freeShippingFrom === null ? "" : String(settings.freeShippingFrom),
  );

  const payload: CheckoutSettings = {
    shipping: shipping
      .filter((row) => row.on)
      .map((row) => ({
        code: row.code,
        label: row.label.trim(),
        description: row.description.trim(),
        price: Number(row.price.replace(",", ".")) || 0,
      })),
    payment: payment
      .filter((row) => row.on)
      .map((row) => ({
        code: row.code,
        label: row.label.trim(),
        description: row.description.trim(),
      })),
    freeShippingFrom: Number(freeFrom.replace(",", ".")) || null,
    orderType,
  };

  return (
    <form
      action={formAction}
      className="flex flex-col gap-6 rounded-[4px] border border-[#e2ddd5] bg-white p-4"
    >
      <input type="hidden" name="checkout" value={JSON.stringify(payload)} />

      <FormTable
        title="Doprava"
        rows={shipping}
        onChange={setShipping}
        withPrice
        empty="Ve Flexibee nejsou žádné formy dopravy."
      />

      <label className="flex flex-col gap-1 text-sm font-medium">
        Doprava zdarma od hodnoty zboží (Kč bez DPH)
        <input
          type="number"
          min={0}
          step="1"
          value={freeFrom}
          onChange={(event) => setFreeFrom(event.target.value)}
          placeholder="prázdné = doprava není nikdy zdarma"
          className={`${input} max-w-xs`}
        />
        <span className="text-xs font-normal text-[#57534e]">
          Od této hodnoty zboží v košíku je každá doprava zdarma.
        </span>
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Typ dokladu objednávky ve Flexibee
        <select
          value={orderType}
          onChange={(event) => setOrderType(event.target.value)}
          className={`${input} max-w-sm`}
        >
          {/* A saved type that Flexibee no longer lists stays selectable. */}
          {forms.orderTypes.some((type) => type.code === orderType) ? null : (
            <option value={orderType}>{orderType} (už není ve Flexibee)</option>
          )}
          {forms.orderTypes.map((type) => (
            <option key={type.code} value={type.code}>
              {type.code}: {type.name}
            </option>
          ))}
        </select>
        <span className="text-xs font-normal text-[#57534e]">
          Objednávky z košíku se do Flexibee zapisují jako objednávka přijatá
          tohoto typu.
        </span>
      </label>

      <FormTable
        title="Platba"
        rows={payment}
        onChange={setPayment}
        empty="Ve Flexibee nejsou žádné formy úhrady."
      />

      <button
        type="submit"
        disabled={isPending}
        className="self-start rounded-[4px] bg-[#1e3f35] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {isPending ? "Ukládám…" : "Uložit"}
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

function FormTable({
  title,
  rows,
  onChange,
  withPrice = false,
  empty,
}: {
  title: string;
  rows: Row[];
  onChange: (rows: Row[]) => void;
  withPrice?: boolean;
  empty: string;
}) {
  const update = (code: string, patch: Partial<Row>) =>
    onChange(
      rows.map((row) => (row.code === code ? { ...row, ...patch } : row)),
    );

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">{title}</legend>
      {rows.length === 0 ? (
        <p className="text-sm text-[#57534e]">{empty}</p>
      ) : null}
      {rows.map((row) => (
        <div
          key={row.code}
          className="grid items-center gap-2 border-t border-[#f0ece6] pt-2 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1.4fr)_auto]"
        >
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={row.on}
              onChange={(event) =>
                update(row.code, { on: event.target.checked })
              }
              aria-label={`Nabízet ${row.flexibeeName ?? row.code}`}
            />
            <span className="min-w-28">
              <span className="font-mono text-xs">{row.code}</span>
              <span className="block text-xs text-[#57534e]">
                {row.flexibeeName ?? "už není ve Flexibee"}
              </span>
            </span>
          </label>
          <input
            value={row.label}
            disabled={!row.on}
            onChange={(event) =>
              update(row.code, { label: event.target.value })
            }
            aria-label={`Název pro zákazníka: ${row.code}`}
            placeholder="Název pro zákazníka"
            maxLength={60}
            className={input}
          />
          <input
            value={row.description}
            disabled={!row.on}
            onChange={(event) =>
              update(row.code, { description: event.target.value })
            }
            aria-label={`Popis: ${row.code}`}
            placeholder="Popis (např. Doručení do 48 hod.)"
            maxLength={200}
            className={input}
          />
          {withPrice ? (
            <label className="flex items-center gap-1 text-xs">
              <input
                type="number"
                min={0}
                step="1"
                value={row.price}
                disabled={!row.on}
                onChange={(event) =>
                  update(row.code, { price: event.target.value })
                }
                aria-label={`Cena bez DPH: ${row.code}`}
                className={`${input} w-24`}
              />
              Kč
            </label>
          ) : null}
        </div>
      ))}
    </fieldset>
  );
}
