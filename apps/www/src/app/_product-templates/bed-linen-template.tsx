import { formatCzk } from "@/lib/format";
import type { ProductDetail, ProductLabel } from "@/lib/products";
import { Description, LabelChips, StaticHtml, stockText } from "./detail-parts";
import { ProductGallery } from "./product-gallery";

/**
 * Bed linen detail template, 1:1 with the design (Figma export and the
 * approved screenshot). Texts that the export contains are used as they are.
 * Product data replaces them where the API has the value. Blocks without a
 * data source yet (pricing tiers, configurator, dezény) are plain HTML.
 */
export function BedLinenTemplate({ product }: { product: ProductDetail }) {
  const unit = product.unit ?? "ks";
  const badges = product.labels.filter((label) => label.defined);
  const usps = product.usps.length > 0 ? product.usps : FALLBACK_USPS;

  return (
    <div className="w-full bg-[#fff8f5]">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-4 py-8 sm:px-8 lg:px-12">
        <nav
          aria-label="Drobečková navigace"
          className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase leading-[14px] tracking-[0.55px] text-[#414845]"
        >
          <span>Katalog</span>
          <span className="text-[#c1c8c4]">/</span>
          <span>Ložní prádlo &amp; povlečení</span>
          <span className="text-[#c1c8c4]">/</span>
          <span>Hotelová a ateliérová kolekce</span>
          <span className="text-[#c1c8c4]">/</span>
          <span className="font-bold text-[#052920]">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[568px_568px] lg:gap-x-12">
          <div className="flex flex-col gap-5">
            <ProductGallery
              name={product.name}
              imageUrls={product.imageUrls}
              mainClassName="aspect-[568/426] lg:h-[426px] lg:aspect-auto"
              thumbsClassName="grid grid-cols-4 gap-[10px]"
              overlay={
                <PhotoBadges
                  stock={stockText(product)}
                  stockCount={product.stock}
                  labels={badges}
                />
              }
            />

            <div className="flex flex-col gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.55px] text-[#414845]">
                Dostupné dezény a vzory metráže
              </p>
              <StaticHtml
                html={PATTERN_VARIANTS_HTML}
                className="grid grid-cols-3 gap-3"
              />
            </div>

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
                <span>•</span>
                <span>Původ: Portugalsko / česká dílna</span>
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

            <StaticHtml
              html={PRICE_TIERS_HTML}
              className="flex flex-col gap-3"
            />

            <StaticHtml
              html={CONFIGURATOR_HTML}
              className="flex flex-col gap-3 rounded-[16px] bg-white p-5"
            />

            <p className="text-sm text-[#414845]">
              {formatCzk(product.unitPrice)} / {unit} bez DPH ·{" "}
              {stockText(product)}
              {product.minOrder
                ? ` · Minimální odběr: ${product.minOrder} ${unit}`
                : ""}
            </p>
          </div>
        </div>

        <Description html={product.description} />
      </div>
    </div>
  );
}

const PhotoBadges = ({
  stock,
  stockCount,
  labels,
}: {
  stock: string;
  stockCount: number;
  labels: ProductLabel[];
}) => (
  <div className="absolute left-4 top-4 flex flex-col items-start gap-2">
    <span className="rounded-sm bg-[#052920] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-white">
      {stock.startsWith("Skladem")
        ? `Skladem: ${stockCount} balení / sad`
        : stock}
    </span>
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
const PATTERN_VARIANTS_HTML = `
<a href="#" class="flex flex-col gap-2 rounded-[8px] border-2 border-[#052920] bg-white p-2">
  <span class="h-[120px] rounded-[4px] bg-[#f4ece8]"></span>
  <span class="text-sm font-semibold text-[#052920]">Luční květy</span>
  <span class="text-xs text-[#414845]">Skladem: 340 sad</span>
</a>
<a href="#" class="flex flex-col gap-2 rounded-[8px] bg-white p-2">
  <span class="h-[120px] rounded-[4px] bg-[#f4ece8]"></span>
  <span class="text-sm font-semibold text-[#052920]">Šedý proužek</span>
  <span class="text-xs text-[#414845]">Skladem: 195 sad</span>
</a>
<a href="#" class="flex flex-col gap-2 rounded-[8px] bg-white p-2">
  <span class="h-[120px] rounded-[4px] bg-[#f4ece8]"></span>
  <span class="text-sm font-semibold text-[#052920]">Modrá klasika</span>
  <span class="text-xs text-[#414845]">Skladem: 220 sad</span>
</a>`;

const PRICE_TIERS_HTML = `
<div class="flex items-baseline justify-between">
  <p class="text-[11px] font-semibold uppercase tracking-[0.55px] text-[#052920]">Velkoobchodní cenové hladiny</p>
  <p class="text-xs text-[#414845]">Bez DPH / za soupravu</p>
</div>
<div class="grid grid-cols-3 gap-3">
  <div class="rounded-[8px] bg-white p-4 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)]">
    <p class="text-xs text-[#414845]">5–19 sad</p>
    <p class="text-base font-semibold text-[#052920]">690 Kč</p>
    <p class="text-xs text-[#414845]">Základní velkoobchod</p>
  </div>
  <div class="rounded-[8px] bg-white p-4 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)]">
    <p class="text-xs text-[#414845]">20–49 sad</p>
    <p class="text-base font-semibold text-[#052920]">625 Kč</p>
    <p class="text-xs text-[#414845]">Úspora 9 %</p>
  </div>
  <div class="rounded-[8px] bg-[#d6f0e4] p-4">
    <p class="flex items-center justify-between text-xs text-[#414845]">50+ sad <span class="rounded-sm bg-[#052920] px-1.5 py-0.5 text-[10px] font-bold text-white">NET 60</span></p>
    <p class="text-base font-semibold text-[#052920]">565 Kč</p>
    <p class="text-xs text-[#414845]">Úspora 18 %</p>
  </div>
</div>`;

const CONFIGURATOR_HTML = `
<div class="flex items-baseline justify-between">
  <p class="text-[11px] font-semibold uppercase tracking-[0.55px] text-[#052920]">Konfigurace rozměrů a kusů</p>
  <p class="text-xs text-[#414845]">Minimální odběr celkem: 5 ks</p>
</div>
<div class="flex flex-col gap-2">
  <div class="flex items-center justify-between rounded-[8px] bg-[#faf2ee] p-3">
    <div><p class="text-sm font-semibold text-[#052920]">Standard 140×200 + 70×90 cm</p><p class="text-xs text-[#414845]">Skladem: 180 sad · MOQ: 5 ks</p></div>
    <div class="flex items-center gap-3"><span class="text-sm font-semibold text-[#052920]">690 Kč</span><span class="rounded-sm bg-white px-3 py-1 text-sm">− 10 +</span></div>
  </div>
  <div class="flex items-center justify-between rounded-[8px] bg-[#faf2ee] p-3">
    <div><p class="text-sm font-semibold text-[#052920]">Prodloužená 140×220 + 70×90 cm</p><p class="text-xs text-[#414845]">Skladem: 95 sad · MOQ: 5 ks</p></div>
    <div class="flex items-center gap-3"><span class="text-sm font-semibold text-[#052920]">745 Kč</span><span class="rounded-sm bg-white px-3 py-1 text-sm">− 0 +</span></div>
  </div>
  <div class="flex items-center justify-between rounded-[8px] bg-[#faf2ee] p-3">
    <div><p class="text-sm font-semibold text-[#052920]">Francouzské 200×220 + 2× 70×90 cm</p><p class="text-xs text-[#414845]">Skladem: 65 sad · MOQ: 2 ks</p></div>
    <div class="flex items-center gap-3"><span class="text-sm font-semibold text-[#052920]">1 190 Kč</span><span class="rounded-sm bg-white px-3 py-1 text-sm">− 0 +</span></div>
  </div>
  <div class="flex items-center justify-between rounded-[8px] bg-[#faf2ee] p-3">
    <div><p class="text-sm font-semibold text-[#052920]">Polštář navíc 50×70 cm</p><p class="text-xs text-[#414845]">Skladem: 210 ks · MOQ: 10 ks</p></div>
    <div class="flex items-center gap-3"><span class="text-sm font-semibold text-[#052920]">195 Kč</span><span class="rounded-sm bg-white px-3 py-1 text-sm">− 0 +</span></div>
  </div>
</div>
<p class="rounded-[8px] bg-[#052920] px-4 py-3 text-center text-sm font-semibold text-white">Přidat do velkoobchodní objednávky (10 sad · 6 900 Kč bez DPH)</p>
<div class="grid grid-cols-2 gap-3">
  <span class="rounded-[8px] bg-[#f4ece8] px-3 py-2 text-center text-sm text-[#052920]">Technický &amp; prací list (PDF)</span>
  <span class="rounded-[8px] bg-[#f4ece8] px-3 py-2 text-center text-sm text-[#052920]">Poptat vzorový set na testování</span>
</div>`;
