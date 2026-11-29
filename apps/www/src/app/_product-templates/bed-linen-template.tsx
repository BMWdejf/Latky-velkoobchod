import { formatCzk } from "@/lib/format";
import type { ProductDetail } from "@/lib/products";
import { Description, LabelChips, stockText } from "./detail-parts";
import { ProductGallery } from "./product-gallery";

/**
 * Bed linen detail template, built from the Figma frame "Product detail - bed
 * linen". Sizes, spacing, colors and shadows follow the design. Desktop (lg and
 * up) uses the frame's two 568px columns; below lg the columns stack. Blocks
 * without content in the Figma export keep their frames and show only data
 * the API has.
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
            <ProductGallery
              name={product.name}
              imageUrls={product.imageUrls}
              mainClassName="aspect-[568/426] lg:h-[426px] lg:aspect-auto"
              thumbsClassName="grid grid-cols-4 gap-[10px] lg:h-[202px]"
            />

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
              {product.shortDescription ? (
                <p className="text-sm text-[#414845]">
                  {product.shortDescription}
                </p>
              ) : null}
              <LabelChips labels={product.labels} />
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
                  className="flex flex-1 flex-col justify-center gap-1 rounded-[8px] border border-[#e2ddd5] bg-white p-3 lg:h-full"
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

        <Description html={product.description} />
      </div>
    </div>
  );
}
