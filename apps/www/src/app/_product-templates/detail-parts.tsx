import Image from "next/image";
import { formatCzk, formatQuantity } from "@/lib/format";
import type { ProductDetail } from "@/lib/products";

/** Shared pieces of the detail templates. Each template arranges them differently. */

export const stockText = (product: ProductDetail): string => {
  const unit = product.unit ?? "ks";
  switch (product.stockStatus) {
    case "out_of_stock":
      return "Vyprodáno";
    case "low_stock":
      return `Nízký stav (${formatQuantity(product.stock)} ${unit})`;
    case "in_stock":
      return `Skladem (${formatQuantity(product.stock)} ${unit})`;
  }
};

export function Breadcrumb({ items }: { items: string[] }) {
  return (
    <nav
      aria-label="Drobečková navigace"
      className="text-[11px] uppercase tracking-[0.04em] text-ink-muted"
    >
      {items.map((item, index) => (
        <span key={item}>
          {index > 0 ? <span className="px-1.5">/</span> : null}
          {item}
        </span>
      ))}
    </nav>
  );
}

export function Gallery({ product }: { product: ProductDetail }) {
  return (
    <div className="relative flex aspect-square items-end overflow-hidden rounded-sm bg-[#f5f5f5] p-3">
      {product.imageUrl ? (
        <Image
          src={product.imageUrl}
          alt={product.name}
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

export function PriceBlock({ product }: { product: ProductDetail }) {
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
