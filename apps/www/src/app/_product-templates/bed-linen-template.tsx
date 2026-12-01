import type { ProductDetail, ProductLabel } from "@/lib/products";
import {
  Breadcrumb,
  Description,
  LabelChips,
  PriceBlock,
  stockText,
} from "./detail-parts";
import { InquiryButton } from "./inquiry-button";
import { ProductGallery } from "./product-gallery";
import { SetConfigurator } from "./set-configurator";

/**
 * Bed linen detail template, 1:1 with the design (Figma export and the
 * approved screenshot). Texts that the export contains are used as they are.
 * Product data replaces them where the API has the value. Blocks without a
 * data source yet (configurator, spec boxes) are plain HTML.
 */
export function BedLinenTemplate({ product }: { product: ProductDetail }) {
  const badges = product.labels.filter((label) => label.defined);
  const usps = product.usps.length > 0 ? product.usps : FALLBACK_USPS;

  return (
    <div className="w-full bg-[#fff8f5]">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-4 py-8 sm:px-8 lg:px-12">
        <Breadcrumb
          categories={product.categoryPath}
          name={product.name}
          separatorClassName="text-[#c1c8c4]"
        />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[568px_568px] lg:gap-x-12">
          <div className="flex flex-col gap-5">
            <ProductGallery
              name={product.name}
              imageUrls={product.imageUrls}
              mainClassName="aspect-[568/426] lg:h-[426px] lg:aspect-auto"
              thumbsClassName="grid grid-cols-4 gap-[10px]"
              thumbClassName="aspect-square"
              overlay={
                <PhotoBadges
                  stock={availabilityText(product)}
                  stockCount={product.stock}
                  labels={badges}
                />
              }
            />

            <ul className="grid grid-cols-1 gap-3 rounded-[8px] bg-[#faf2ee] p-4 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] sm:grid-cols-3">
              {usps.map((usp) => (
                <li
                  key={usp.code}
                  className="flex items-start gap-3 text-sm text-[#052920]"
                >
                  {usp.iconDataUrl ? (
                    // biome-ignore lint/performance/noImgElement: icon is a data URL from the API
                    <img
                      src={usp.iconDataUrl}
                      alt=""
                      className="mt-0.5 h-4 w-4"
                    />
                  ) : null}
                  <span>{usp.name}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <p className="flex flex-wrap items-center gap-x-2 text-[11px] font-semibold uppercase tracking-[0.55px] text-[#414845]">
                <span>SKU: {product.sku}</span>
                {product.ean ? (
                  <>
                    <span>•</span>
                    <span>EAN: {product.ean}</span>
                  </>
                ) : null}
              </p>
              <h1 className="font-[family-name:var(--font-newsreader)] text-[32px] leading-10 text-[#052920]">
                {product.name}
              </h1>
              <p className="text-base leading-6 text-[#414845]">
                {product.shortDescription ??
                  "Luxusní ložní souprava z vysoce jakostní 100% česané bavlny s hladkou saténovou úpravou."}
              </p>
              <LabelChips
                labels={product.labels.filter((label) => !label.defined)}
              />
            </div>

            <dl className="grid grid-cols-2 gap-3">
              {specBoxes(product).map((box) => (
                <div
                  key={box.label}
                  className="flex flex-col gap-1 rounded-[8px] bg-[#faf2ee] p-3"
                >
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.55px] text-[#414845]">
                    {box.label}
                  </dt>
                  <dd className="text-sm text-[#052920]">{box.value}</dd>
                </div>
              ))}
            </dl>

            {product.setItems.length > 0 ? (
              <SetConfigurator
                items={product.setItems}
                productSlug={product.slug}
                productName={product.name}
                turnstileSiteKey={product.turnstileSiteKey}
                viewer={product.viewer}
              />
            ) : (
              // No set: the real price and stock (hidden for a visitor who is
              // not signed in) and an inquiry. Ordering a single product comes with the cart.
              <section className="flex flex-col gap-3 rounded-[16px] bg-white p-5">
                <PriceBlock product={product} />
                <InquiryButton
                  productSlug={product.slug}
                  productName={product.name}
                  siteKey={product.turnstileSiteKey}
                  kind={
                    product.stockStatus === "out_of_stock"
                      ? "poptavka"
                      : "dotaz"
                  }
                />
              </section>
            )}
          </div>
        </div>

        {product.description ? (
          <div className="rounded-[16px] bg-white p-5">
            <Description html={product.description} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Sold-out goods are pre-orders, so the page invites an enquiry instead of saying "Vyprodáno". */
const availabilityText = (product: ProductDetail): string | null =>
  product.stockStatus === "out_of_stock" ? "Na dotaz" : stockText(product);

const PhotoBadges = ({
  stock,
  stockCount,
  labels,
}: {
  /** Null when the visitor may not see the stock. */
  stock: string | null;
  stockCount: number | null;
  labels: ProductLabel[];
}) => (
  <div className="absolute left-4 top-4 flex flex-col items-start gap-2">
    {stock === null ? null : (
      <span className="rounded-sm bg-[#052920] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-white">
        {stock.startsWith("Skladem")
          ? `Skladem: ${stockCount} balení / sad`
          : stock}
      </span>
    )}
    {labels.map((label) => (
      <span
        key={label.code}
        className="flex items-center gap-2 rounded-sm bg-white/90 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#052920]"
      >
        {label.iconDataUrl ? (
          // biome-ignore lint/performance/noImgElement: icon is a data URL from the API
          <img src={label.iconDataUrl} alt="" className="h-3.5 w-3.5" />
        ) : null}
        {label.name}
      </span>
    ))}
  </div>
);

/** Used until the USP labels are set in Flexibee. Texts come from the design. */
const FALLBACK_USPS: ProductLabel[] = [
  "Vzorky pro vzorové pokoje zdarma",
  "Paletová expedice do 24 h",
  "Náhradní díly trvale skladem",
].map((name) => ({
  code: name,
  name,
  description: null,
  iconDataUrl: null,
  defined: false,
}));

/**
 * Spec boxes: the `DETAIL_*` labels of the product (name = title, description
 * = value). Gramáž falls back to the product weight; without labels the texts
 * from the design are shown.
 */
const specBoxes = (product: ProductDetail): SpecBox[] =>
  product.details.length > 0
    ? product.details.map((detail) => ({
        label: detail.name,
        value: detail.description ?? "—",
      }))
    : SPEC_BOXES.map((box) =>
        box.label === "Gramáž" && product.weight
          ? { ...box, value: product.weight }
          : box,
      );

type SpecBox = { label: string; value: string };

const SPEC_BOXES: SpecBox[] = [
  { label: "Materiál", value: "100% Česaná bavlna (Mako-satén)" },
  { label: "Gramáž", value: "145 g/m² (Hustota TC 220)" },
  { label: "Zapínání", value: "Hotelová kapsa / Skrytý zip" },
  { label: "Údržba", value: "Praní 60–95 °C / Mandlování" },
];

/** Static HTML from the design. Replace with data when the source exists. */
