import Link from "next/link";
import { fetchCategories, fetchProducts } from "@/lib/products";
import { getViewerTier } from "@/lib/viewer";
import { categoryHref } from "../hledat/search-state";
import { AutoRetry } from "./auto-retry";
import { ProductCard } from "./product-card";
import { ProductGridSkeleton, Skeleton } from "./skeleton";

const PAGE_SIZE = 6;

/** Server component: loads the catalog from apps/api and renders it. */
export async function ProductCatalog() {
  const [result, categories] = await Promise.all([
    fetchProducts(PAGE_SIZE),
    fetchCategories(),
  ]);
  const canOrder = (await getViewerTier()) === "approved";

  return (
    <section
      id="katalog"
      aria-labelledby="catalog-heading"
      className="mx-auto max-w-[1280px] scroll-mt-40 px-4 py-12 md:px-6 md:py-16 lg:px-8"
    >
      <div className="flex flex-col gap-4 border-b border-hairline lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-2">
          <h2
            id="catalog-heading"
            className="font-serif text-[26px] leading-8 text-foreground"
          >
            Aktuální skladové zásoby pro rychlý nákup
          </h2>
          <p className="text-sm text-ink-muted">
            {result.status === "ok"
              ? `Zobrazeno ${result.page.items.length} vybraných velkoobchodních artiklů ze skladu Praha – Horní Počernice`
              : "Načítám skladové zásoby…"}
          </p>
        </div>

        <nav
          aria-label="Kategorie katalogu"
          className="flex flex-wrap items-center gap-2"
        >
          <span className="mr-1 text-xs font-semibold text-ink-muted">
            Filtr:
          </span>
          <Link
            href="/hledat"
            className="rounded-sm border border-brand bg-brand px-3 py-1.5 text-xs font-semibold text-primary-foreground"
          >
            Všechny materiály
          </Link>
          {categories.map((category) => (
            <Link
              key={category.key}
              href={categoryHref(category.key)}
              className="rounded-sm border border-hairline bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:border-brand"
            >
              {category.label}
            </Link>
          ))}
        </nav>
      </div>

      {result.status === "ok" && result.page.items.length > 0 ? (
        <ul className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-3 lg:gap-6">
          {result.page.items.map((product) => (
            <li key={product.id}>
              <ProductCard product={product} canOrder={canOrder} />
            </li>
          ))}
        </ul>
      ) : result.status === "ok" ? (
        <p
          aria-live="polite"
          className="mt-8 rounded-sm border border-hairline bg-card p-6 text-sm text-foreground"
        >
          Momentálně nejsou k dispozici žádné položky.
        </p>
      ) : (
        <AutoRetry
          placeholder={
            <ProductGridSkeleton
              count={PAGE_SIZE}
              anonymous={(await getViewerTier()) === "anonymous"}
            />
          }
          message="Katalog se nepodařilo načíst. Zkuste to prosím znovu."
        />
      )}
    </section>
  );
}

/** Suspense fallback while the server component above waits for the API. */
export function ProductCatalogSkeleton({
  anonymous = false,
}: {
  anonymous?: boolean;
}) {
  return (
    <section
      id="katalog"
      aria-busy="true"
      className="mx-auto w-full max-w-[1280px] scroll-mt-40 px-4 py-12 md:px-6 md:py-16 lg:px-8"
    >
      <div className="flex flex-col gap-4 border-b border-hairline lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-full max-w-md" />
          <Skeleton className="h-5 w-full max-w-sm" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {["a", "b", "c", "d"].map((key) => (
            <Skeleton key={key} className="h-[30px] w-24" />
          ))}
        </div>
      </div>
      <span className="sr-only">Načítám skladové zásoby…</span>
      <ProductGridSkeleton count={PAGE_SIZE} anonymous={anonymous} />
    </section>
  );
}
