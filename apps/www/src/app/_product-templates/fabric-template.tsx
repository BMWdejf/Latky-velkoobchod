import { formatCzk, formatQuantity } from "@/lib/format";
import type { ProductDetail } from "@/lib/products";
import {
  Breadcrumb,
  Description,
  LabelChips,
  PriceHidden,
  stockText,
} from "./detail-parts";
import { FabricOrder } from "./fabric-order";
import { QuantityDiscounts } from "./fabric-tiers";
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
  const params = [
    ["Složení", product.composition],
    ["Gramáž", product.weight],
    ["Šířka", product.width],
    ...product.details.map((d) => [d.name, d.description] as const),
  ].filter((row): row is [string, string] => Boolean(row[1]));
  const identity = [
    product.sku ? `SKU: ${product.sku}` : null,
    product.ean ? `EAN: ${product.ean}` : null,
  ].filter(Boolean);
  const stockBadge =
    product.stock !== null && product.stockStatus !== "out_of_stock"
      ? `Skladem: ${formatQuantity(product.stock)} ${unit}`
      : null;

  return (
    <div className="w-full bg-[#fff8f5]">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-4 py-8 sm:px-8 lg:px-12">
        <Breadcrumb categories={product.categoryPath} name={product.name} />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[576px_576px] lg:gap-x-8">
          <ProductGallery
            name={product.name}
            imageUrls={product.imageUrls}
            mainClassName="aspect-square lg:h-[576px] lg:aspect-auto"
            thumbsClassName="grid grid-cols-4 gap-3 lg:h-[184px]"
            overlay={
              <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                {stockBadge ? (
                  <span className="rounded-sm bg-[#052920] px-2 py-1 text-[11px] font-semibold uppercase text-white">
                    {stockBadge}
                  </span>
                ) : null}
                {product.width ? (
                  <span className="rounded-sm bg-white px-2 py-1 text-[11px] font-semibold text-[#052920]">
                    {product.width}
                  </span>
                ) : null}
              </div>
            }
          />

          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              {identity.length > 0 ? (
                <p className="text-[10px] font-semibold uppercase tracking-[0.55px] text-[#414845]">
                  {identity.join(" · ")}
                </p>
              ) : null}
              <h1 className="font-[family-name:var(--font-newsreader)] text-[32px] leading-10 text-[#052920]">
                {product.name}
              </h1>
              {product.shortDescription ? (
                <p className="text-sm text-[#414845]">
                  {product.shortDescription}
                </p>
              ) : null}
              {product.unitPrice === null ? (
                <PriceHidden />
              ) : (
                <p className="text-base font-semibold text-[#052920]">
                  {formatCzk(product.unitPrice)}
                  <span className="text-sm font-normal text-[#414845]">
                    {" "}
                    / {unit} bez DPH
                  </span>
                </p>
              )}
              {!stockBadge && stockText(product) ? (
                <p className="text-sm text-[#052920]">{stockText(product)}</p>
              ) : null}
              <LabelChips labels={product.labels} />
            </div>

            {params.length > 0 ? (
              <section className="flex flex-col gap-3">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.55px] text-[#052920]">
                  Technické parametry
                </h2>
                <dl className="grid grid-cols-2 gap-2">
                  {params.map(([label, value]) => (
                    <div
                      key={label}
                      className="flex flex-col gap-1 rounded-[8px] bg-[#faf2ee] p-3"
                    >
                      <dt className="text-xs text-[#414845]">{label}</dt>
                      <dd className="text-sm font-semibold text-[#052920]">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null}

            <QuantityDiscounts
              basePrice={product.unitPrice}
              tiers={product.tiers}
              unit={unit}
              firstFrom={product.minOrder ?? 1}
            />

            <FabricOrder product={product} />

            {product.description ? (
              <div className="flex flex-col gap-3 rounded-[8px] bg-white p-5 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)]">
                <Description html={product.description} />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
