import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  fetchCategories,
  type ProductCategory,
  type SearchParamValues,
  searchProducts,
} from "@/lib/products";
import { getViewerTier } from "@/lib/viewer";
import { AutoRetry } from "../_components/auto-retry";
import { SiteFooter } from "../_components/site-footer";
import { SiteHeader } from "../_components/site-header";
import { ProductListing } from "./product-listing";
import { ProductListingSkeleton } from "./search-skeleton";
import {
  categoryHref,
  readSearchState,
  type SearchState,
  toApiParams,
} from "./search-state";

/** The category with this address, or undefined. */
export const findCategory = async (
  path: string,
): Promise<ProductCategory | undefined> =>
  (await fetchCategories()).find((category) => categoryHref(category) === path);

/** Filtered and sorted variants of the page stay out of search engines. */
export const categoryMetadata = (
  category: ProductCategory,
  searchParams: SearchParamValues,
): Metadata => ({
  title: `${category.label} | Látky Velkoobchod`,
  ...(Object.keys(searchParams).length > 0
    ? { robots: { index: false, follow: true } }
    : {}),
});

/** Page of one category: the categories below it, then its products. */
export async function CategoryPage({
  category,
  searchParams,
}: {
  category: ProductCategory;
  searchParams: SearchParamValues;
}) {
  const categories = await fetchCategories();
  const parent = categories.find((item) => item.key === category.parentKey);
  const children = categories.filter((item) => item.parentKey === category.key);
  const state: SearchState = {
    ...readSearchState(searchParams),
    q: "",
    path: categoryHref(category),
    category: category.key,
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <nav
          aria-label="Drobečková navigace"
          className="text-xs text-ink-muted"
        >
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="hover:text-brand">
                Domů
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            {parent ? (
              <>
                <li>
                  <Link
                    href={categoryHref(parent)}
                    className="hover:text-brand"
                  >
                    {parent.label}
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
              </>
            ) : null}
            <li aria-current="page" className="text-foreground">
              {category.label}
            </li>
          </ol>
        </nav>

        <h1 className="font-serif text-[28px] leading-9 text-foreground">
          {category.label}
        </h1>

        {children.length > 0 ? <Subcategories categories={children} /> : null}

        <Suspense fallback={<ProductListingSkeleton />}>
          <CategoryProducts state={state} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

export function Subcategories({
  categories,
}: {
  categories: ProductCategory[];
}) {
  return (
    <nav aria-label="Podkategorie">
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {categories.map((category) => (
          <li key={category.key}>
            <Link
              href={categoryHref(category)}
              className="flex h-full items-center justify-between gap-3 rounded-sm border border-hairline bg-card px-4 py-3 text-sm font-semibold text-foreground hover:border-brand hover:text-brand"
            >
              {category.label}
              <span className="text-xs font-normal text-ink-muted">
                ({category.count})
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

async function CategoryProducts({ state }: { state: SearchState }) {
  const [result, tier] = await Promise.all([
    searchProducts(toApiParams(state)),
    getViewerTier(),
  ]);
  if (result.status !== "ok") {
    return (
      <AutoRetry
        placeholder={<ProductListingSkeleton />}
        message="Produkty se nepodařilo načíst. Zkuste to prosím znovu."
      />
    );
  }
  return (
    <>
      {result.stale ? (
        // The saved catalogue does not know categories.
        <p className="text-sm text-ink-muted">
          Kategorie teď nejde načíst, zobrazujeme celý katalog.
        </p>
      ) : null}
      <ProductListing
        state={state}
        result={result.result}
        showPrices={tier !== "anonymous"}
        canOrder={tier === "approved"}
      />
    </>
  );
}
