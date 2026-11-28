import type { ProductDetail } from "@/lib/products";
import { Breadcrumb, Gallery, PriceBlock, Specs } from "./detail-parts";

/** Detail template for bed linen sold B2B (default template). */
export function BedLinenTemplate({ product }: { product: ProductDetail }) {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-8 lg:grid-cols-2">
      <div className="flex flex-col gap-4">
        <Breadcrumb items={["Katalog", product.name]} />
        <Gallery product={product} />
      </div>

      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
            SKU: {product.sku}
          </p>
          <h1 className="font-[family-name:var(--font-newsreader)] text-[32px] leading-10 text-foreground">
            {product.name}
          </h1>
        </div>

        <PriceBlock product={product} />

        <section className="flex flex-col gap-3 rounded-sm border border-hairline bg-card p-4">
          <h2 className="text-sm font-semibold text-foreground">
            Technické parametry
          </h2>
          <Specs
            rows={[
              { label: "Rozměr", value: product.width },
              { label: "Gramáž", value: product.weight },
              { label: "Složení", value: product.composition },
              { label: "EAN", value: product.ean },
            ]}
          />
        </section>
      </div>
    </div>
  );
}
