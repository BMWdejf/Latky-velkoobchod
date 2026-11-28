import Image from "next/image";
import { formatCzk } from "@/lib/format";
import type { ProductDetail } from "@/lib/products";
import { stockText } from "./detail-parts";

/**
 * Bed linen detail template, built from the Figma frame "Product detail - bed
 * linen". Sizes, spacing, colors and shadows follow the design. The Figma
 * export has no content for the thumbnails, guarantee strip, tiers and matrix,
 * so those blocks keep their frames and show only data we have.
 */
export function BedLinenTemplate({ product }: { product: ProductDetail }) {
  const unit = product.unit ?? "ks";

  return (
    <div className="w-full bg-[#fff8f5]">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-4 py-8 sm:px-8 lg:px-12">
        <nav
          aria-label="Drobečková navigace"
          className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase leading-[14px] tracking-[0.55px] text-[#414845]"
        >
          <span>Katalog</span>
          <span className="text-[#c1c8c4]">/</span>
          <span className="font-bold text-[#052920]">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[568px_568px] lg:gap-x-12">
          <div className="flex flex-col gap-5">
            <div className="flex aspect-[568/426] items-center lg:h-[426px] lg:aspect-auto justify-center overflow-hidden rounded-[8px] bg-[#f4ece8] shadow-[0_2px_4px_-2px_rgba(0,0,0,0.1),0_4px_6px_-1px_rgba(0,0,0,0.1)]">
              {product.imageUrl ? (
                <Image
                  src={product.imageUrl}
                  alt={product.name}
                  width={568}
                  height={426}
                  unoptimized
                  priority
                  className="h-full w-full object-cover"
                />
              ) : null}
            </div>

            <div className="flex flex-col gap-[10px] lg:h-[202px]" />

            <div className="flex min-h-[68px] items-center justify-between gap-3 rounded-[8px] bg-[#faf2ee] p-4 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)]" />
          </div>

          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2 lg:h-[165px]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.55px] text-[#414845]">
                SKU: {product.sku}
                {product.ean ? ` · EAN: ${product.ean}` : null}
              </p>
              <h1 className="font-[family-name:var(--font-newsreader)] text-[32px] leading-10 text-[#052920]">
                {product.name}
              </h1>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:flex lg:h-[100px] lg:items-center">
              {[
                { label: "Rozměr", value: product.width },
                { label: "Gramáž", value: product.weight },
                { label: "Složení", value: product.composition },
                { label: "Balení", value: unit },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex flex-1 flex-col justify-center gap-1 lg:h-full rounded-[8px] border border-[#e2ddd5] bg-white p-3"
                >
                  <span className="text-[10px] font-semibold uppercase tracking-[0.55px] text-[#414845]">
                    {item.label}
                  </span>
                  <span className="text-sm text-[#052920]">
                    {item.value ?? "—"}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-[10px] lg:h-[120px]" />

            <div className="flex flex-col gap-3 rounded-[16px] bg-white p-5 lg:h-[486px]">
              <p className="text-base font-semibold text-[#052920]">
                {formatCzk(product.unitPrice)}
                <span className="text-sm font-normal text-[#414845]">
                  {" "}
                  / {unit} bez DPH
                </span>
              </p>
              <p className="text-sm text-[#414845]">{stockText(product)}</p>
              {product.minOrder ? (
                <p className="text-sm text-[#414845]">
                  Minimální odběr: {product.minOrder} {unit}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
