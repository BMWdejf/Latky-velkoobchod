import Image from "next/image";
import { formatCzk, formatQuantity } from "@/lib/format";
import { imageAlt } from "@/lib/image-alt";
import { sanitizeDescription } from "@/lib/product-description";
import type { ProductDetail, ProductLabel } from "@/lib/products";

/** Shared pieces of the detail templates. Each template arranges them differently. */

/** Stock text, or null when the visitor may not see the stock (anonymous). */
export const stockText = (product: ProductDetail): string | null => {
  const unit = product.unit ?? "ks";
  if (product.stockStatus === null || product.stock === null) {
    return null;
  }
  switch (product.stockStatus) {
    case "out_of_stock":
      return "Vyprodáno";
    case "low_stock":
      return `Nízký stav (${formatQuantity(product.stock)} ${unit})`;
    case "in_stock":
      return `Skladem (${formatQuantity(product.stock)} ${unit})`;
  }
};

export function Gallery({ product }: { product: ProductDetail }) {
  return (
    <div className="relative flex aspect-square items-end overflow-hidden rounded-sm bg-[#f5f5f5] p-3">
      {product.imageUrl ? (
        <Image
          src={product.imageUrl}
          alt={imageAlt(product.imageUrl, product.name)}
          fill
          sizes="(min-width: 1024px) 50vw, 100vw"
          unoptimized
          className="object-cover"
          priority
        />
      ) : null}
      {product.weight ? (
        <span className="absolute right-3 top-3 rounded-sm bg-card px-2 py-1 text-[11px] font-semibold text-foreground">
          {product.weight}
        </span>
      ) : null}
    </div>
  );
}

/** Shown instead of price and stock to a visitor who is not signed in. */
export function PriceHidden({ className }: { className?: string }) {
  return (
    <p
      className={
        className ??
        "rounded-[8px] bg-[#052920] px-4 py-3 text-center text-sm text-white"
      }
    >
      Ceny a skladovou dostupnost uvidíte po{" "}
      <a href="/prihlaseni" className="font-semibold underline">
        přihlášení
      </a>{" "}
      nebo{" "}
      <a href="/registrace" className="font-semibold underline">
        registraci
      </a>
      .
    </p>
  );
}

export function PriceBlock({ product }: { product: ProductDetail }) {
  if (product.unitPrice === null) {
    return <PriceHidden />;
  }
  return (
    <div className="flex flex-col gap-1">
      <p className="text-2xl font-semibold text-foreground">
        {formatCzk(product.unitPrice)}
        <span className="text-sm font-normal text-ink-muted">
          {" "}
          / {product.unit ?? "ks"}
        </span>
      </p>
      <p className="text-sm text-ink-muted">{stockText(product)}</p>
      {product.minOrder ? (
        <p className="text-sm text-ink-muted">
          Minimální odběr: {product.minOrder} {product.unit ?? "ks"}
        </p>
      ) : null}
    </div>
  );
}

export function Specs({
  rows,
}: {
  rows: Array<{ label: string; value: string | null }>;
}) {
  const visible = rows.filter((row) => row.value !== null);
  if (visible.length === 0) {
    return null;
  }
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
      {visible.map((row) => (
        <div key={row.label} className="contents">
          <dt className="text-ink-muted">{row.label}</dt>
          <dd className="text-foreground">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Labels (štítky) of the product as small tags. */
export function LabelChips({ labels }: { labels: ProductLabel[] }) {
  if (labels.length === 0) {
    return null;
  }
  return (
    <ul className="flex flex-wrap gap-1.5">
      {labels.map((label) => (
        <li
          key={label.code}
          className="rounded-sm bg-[#f4ece8] px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#052920]"
        >
          {label.name}
        </li>
      ))}
    </ul>
  );
}

/**
 * Markup written in the template code (the design placeholders), not from the
 * API. Use only with constants defined in this repo.
 */
export function StaticHtml({
  html,
  className,
}: {
  html: string;
  className?: string;
}) {
  return (
    // biome-ignore lint/security/noDangerouslySetInnerHtml: trusted constant markup from this repo
    <div className={className} dangerouslySetInnerHTML={{ __html: html }} />
  );
}

/** Long description. The HTML is sanitized on the server before it is shown. */
export function Description({ html }: { html: string | null }) {
  if (!html) {
    return null;
  }
  return (
    <div
      className="flex flex-col gap-2 text-sm leading-6 text-[#414845] [&_a]:underline [&_h2]:text-lg [&_h2]:text-[#052920] [&_h3]:text-base [&_h3]:text-[#052920] [&_li]:ml-5 [&_li]:list-disc [&_ol_li]:list-decimal"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: sanitized by sanitizeDescription on the server
      dangerouslySetInnerHTML={{ __html: sanitizeDescription(html) }}
    />
  );
}

/** Breadcrumb: Katalog, the categories from the Flexibee tree, then the product name. */
export function Breadcrumb({
  categories,
  name,
  separatorClassName,
}: {
  categories: string[];
  name: string;
  separatorClassName?: string;
}) {
  const items = ["Katalog", ...categories];
  return (
    <nav
      aria-label="Drobečková navigace"
      className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase leading-[14px] tracking-[0.55px] text-[#414845]"
    >
      {items.map((item, index) => (
        <span key={`${index}-${item}`} className="flex items-center gap-2">
          {index > 0 ? <span className={separatorClassName}>/</span> : null}
          <span>{item}</span>
        </span>
      ))}
      <span className={separatorClassName}>/</span>
      <span className="font-bold text-[#052920]">{name}</span>
    </nav>
  );
}
