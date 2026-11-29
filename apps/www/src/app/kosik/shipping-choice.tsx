"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import type { CartPaymentOption, CartShippingOption } from "@/lib/cart";
import { formatCzk } from "@/lib/format";

/**
 * Delivery and payment the shop offers. The choice goes into the address
 * (`?doprava=` and `?platba=`) so the page prices the cart with it.
 */
export function ShippingChoice({
  shipping,
  selectedShipping,
  payment,
  selectedPayment,
  freeFrom,
  missing,
}: {
  shipping: CartShippingOption[];
  selectedShipping: string | null;
  payment: CartPaymentOption[];
  selectedPayment: string | null;
  freeFrom: number | null;
  missing: number | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const choose = (key: "doprava" | "platba", value: string) => {
    const next = new URLSearchParams(params.toString());
    next.set(key, value);
    startTransition(() =>
      router.replace(`${pathname}?${next}`, { scroll: false }),
    );
  };

  if (shipping.length === 0 && payment.length === 0) {
    return (
      <p className="rounded-[8px] bg-[#faf2ee] p-3 text-sm text-[#414845]">
        Dopravu a platbu s vámi po odeslání objednávky upřesníme.
      </p>
    );
  }

  return (
    <div className={`flex flex-col gap-5 ${pending ? "opacity-60" : ""}`}>
      {shipping.length > 0 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[11px] font-semibold uppercase tracking-[0.55px] text-[#414845]">
            Doprava
          </legend>
          {shipping.map((option) => (
            <label
              key={option.code}
              className={`flex cursor-pointer flex-col gap-1 rounded-[8px] p-3 text-sm ${
                selectedShipping === option.code
                  ? "bg-[#f4ece8]"
                  : "bg-[#faf2ee]"
              }`}
            >
              <span className="flex items-center justify-between gap-2 font-semibold text-[#052920]">
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="doprava"
                    value={option.code}
                    checked={selectedShipping === option.code}
                    onChange={() => choose("doprava", option.code)}
                  />
                  {option.label}
                </span>
                <span
                  className={
                    option.price === 0
                      ? "rounded-sm bg-[#d6f0e4] px-2 py-0.5 text-xs text-[#1e3f35]"
                      : "text-xs font-normal text-[#414845]"
                  }
                >
                  {option.price === 0
                    ? "Zdarma"
                    : `${formatCzk(option.price)} bez DPH`}
                </span>
              </span>
              {option.description ? (
                <span className="pl-6 text-xs text-[#414845]">
                  {option.description}
                </span>
              ) : null}
            </label>
          ))}
          {freeFrom !== null ? (
            <p className="text-xs text-[#414845]">
              {missing !== null
                ? `Doprava zdarma od ${formatCzk(freeFrom)} bez DPH. Do dopravy zdarma vám chybí ${formatCzk(missing)}.`
                : `Doprava je zdarma od ${formatCzk(freeFrom)} bez DPH.`}
            </p>
          ) : null}
        </fieldset>
      ) : null}

      {payment.length > 0 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[11px] font-semibold uppercase tracking-[0.55px] text-[#414845]">
            Platba
          </legend>
          {payment.map((option) => (
            <label
              key={option.code}
              className={`flex cursor-pointer flex-col gap-1 rounded-[8px] p-3 text-sm ${
                selectedPayment === option.code
                  ? "bg-[#f4ece8]"
                  : "bg-[#faf2ee]"
              }`}
            >
              <span className="flex items-center gap-2 font-semibold text-[#052920]">
                <input
                  type="radio"
                  name="platba"
                  value={option.code}
                  checked={selectedPayment === option.code}
                  onChange={() => choose("platba", option.code)}
                />
                {option.label}
              </span>
              {option.description ? (
                <span className="pl-6 text-xs text-[#414845]">
                  {option.description}
                </span>
              ) : null}
            </label>
          ))}
        </fieldset>
      ) : null}
    </div>
  );
}
