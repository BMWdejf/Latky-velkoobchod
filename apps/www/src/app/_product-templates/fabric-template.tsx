import { QuantityStepper } from "@/app/_components/quantity-stepper";
import { formatCzk } from "@/lib/format";
import type { ProductDetail } from "@/lib/products";
import { Description, LabelChips, stockText } from "./detail-parts";
import { ProductGallery } from "./product-gallery";

/**
 * Fabric detail template, built from the Figma frame "Product detail - fabric".
 * Desktop (lg and up) follows the frame: two 576px columns with a 32px gap in
 * a 1184px content box. Below lg the columns stack and fixed heights become
 * automatic. Blocks without content in the Figma export keep their frames and
 * show only data the API has.
 */
export function FabricTemplate({ product }: { product: ProductDetail }) {
  const unit = product.unit ?? "ks";

  return (
    <div className="w-full bg-[#fff8f5]">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-4 py-8 sm:px-8 lg:px-12">
        <nav
          aria-label="Drobečková navigace"
          className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase leading-[14px] tracking-[0.55px] text-[#414845]"
        >
          <span>Katalog</span>
          <span>/</span>
          <span>Metráž &amp; úplety</span>
          <span>/</span>
          <span className="text-[#052920]">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[576px_576px] lg:gap-x-8">
          <ProductGallery
            name={product.name}
            imageUrls={product.imageUrls}
            mainClassName="aspect-square lg:h-[576px] lg:aspect-auto"
            thumbsClassName="grid grid-cols-4 gap-3 lg:h-[184px]"
          />

          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2 lg:min-h-[164px]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.55px] text-[#414845]">
                SKU: {product.sku}
              </p>
              <h1 className="font-[family-name:var(--font-newsreader)] text-[32px] leading-10 text-[#052920]">
                {product.name}
              </h1>
              {product.shortDescription ? (
                <p className="text-sm text-[#414845]">
                  {product.shortDescription}
                </p>
              ) : null}
              <p className="text-base font-semibold text-[#052920]">
                {formatCzk(product.unitPrice)}
                <span className="text-sm font-normal text-[#414845]">
                  {" "}
                  / {unit} bez DPH
                </span>
              </p>
              <LabelChips labels={product.labels} />
            </div>

            <div className="flex flex-col gap-3 rounded-[8px] bg-[#faf2ee] p-5 lg:min-h-[150px]">
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                {[
                  ["Šířka", product.width],
                  ["Gramáž", product.weight],
                  ["Složení", product.composition],
                  ["EAN", product.ean],
                  ...product.details.map(
                    (detail) => [detail.name, detail.description] as const,
                  ),
                ].map(([label, value]) =>
                  value ? (
                    <div key={label} className="contents">
                      <dt className="text-[#414845]">{label}</dt>
                      <dd className="text-[#052920]">{value}</dd>
                    </div>
                  ) : null,
                )}
              </dl>
            </div>

            <div className="flex flex-col gap-3 rounded-[8px] bg-white p-5 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] lg:min-h-[154px]">
              <p className="text-sm text-[#052920]">{stockText(product)}</p>
              {product.minOrder ? (
                <p className="text-sm text-[#414845]">
                  Minimální odběr: {product.minOrder} {unit}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-3 rounded-[8px] bg-white p-5 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] lg:min-h-[254px]">
              <Description html={product.description} />
            </div>

            <div className="flex flex-wrap items-center gap-3 lg:h-[52px] lg:flex-nowrap">
              <QuantityStepper
                productName={product.name}
                min={product.minOrder ?? 1}
                unit={product.unit}
              />
              <button
                type="button"
                disabled
                className="h-10 flex-1 rounded-sm bg-brand px-3 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
              >
                {product.stockStatus !== "out_of_stock"
                  ? "Do objednávky (brzy)"
                  : "Upozornit na naskladnění"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
