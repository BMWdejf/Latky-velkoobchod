import { formatCzk } from "@/lib/format";
import type { PriceTier } from "@/lib/products";

/** Discount of a tier against the base price in whole percent. */
export const tierDiscount = (basePrice: number, price: number): number =>
  basePrice > 0 ? Math.round((1 - price / basePrice) * 100) : 0;

type Range = { label: string; price: number; discount: number };

/** Quantity ranges ("10–49 m", "100+ m") from the base price and the tiers. */
export const tierRanges = (
  basePrice: number,
  tiers: PriceTier[],
  unit: string,
  firstFrom: number,
): Range[] => {
  const starts = [
    { from: firstFrom, price: basePrice },
    ...tiers.filter((tier) => tier.from > firstFrom),
  ];
  return starts.map((start, index) => {
    const next = starts[index + 1];
    const label = next
      ? `${start.from}–${next.from - 1} ${unit}`
      : `${start.from}+ ${unit}`;
    return {
      label,
      price: start.price,
      discount: tierDiscount(basePrice, start.price),
    };
  });
};

/** "Množstevní slevy": price per unit by quantity. Only an approved visitor gets tiers. */
export function QuantityDiscounts({
  basePrice,
  tiers,
  unit,
  firstFrom,
}: {
  basePrice: number | null;
  tiers: PriceTier[];
  unit: string;
  firstFrom: number;
}) {
  if (basePrice === null || tiers.length === 0) {
    return null;
  }
  const ranges = tierRanges(basePrice, tiers, unit, firstFrom);
  return (
    <section className="flex flex-col gap-3 rounded-[8px] bg-white p-5 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)]">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.55px] text-[#052920]">
        Množstevní slevy
      </h2>
      <ul className="grid grid-cols-3 gap-2">
        {ranges.map((range) => (
          <li
            key={range.label}
            className="flex flex-col gap-1 rounded-[8px] bg-[#faf2ee] p-3"
          >
            <span className="text-xs text-[#414845]">{range.label}</span>
            <span className="text-sm font-semibold text-[#052920]">
              {formatCzk(range.price)}
            </span>
            {range.discount > 0 ? (
              <span className="text-[11px] font-semibold text-[#1e3f35]">
                −{range.discount} %
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
