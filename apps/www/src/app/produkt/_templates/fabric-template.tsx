import type { ProductDetail } from "@/lib/products";
import { Breadcrumb, Gallery, PriceBlock, Specs } from "./detail-parts";

/** Detail template for fabrics sold by the metre (typ zásoby: materiál). */
export function FabricTemplate({ product }: { product: ProductDetail }) {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-8 lg:grid-cols-2">
      <Gallery product={product} />

      <div className="flex flex-col gap-6">
        <Breadcrumb items={["Katalog", product.name]} />
        <div className="flex flex-col gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
            SKU: {product.sku}
          </p>
          <h1 className="font-[family-name:var(--font-newsreader)] text-[32px] leading-10 text-foreground">
            {product.name}
          </h1>
        </div>

        <PriceBlock product={product} />

        <Specs
          rows={[
            { label: "Šířka", value: product.width },
            { label: "Gramáž", value: product.weight },
            { label: "Složení", value: product.composition },
            { label: "EAN", value: product.ean },
          ]}
        />
      </div>
    </div>
  );
}
