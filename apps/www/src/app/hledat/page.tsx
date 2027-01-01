import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  fetchCategories,
  type SearchParamValues,
  type SearchResult,
  searchProducts,
} from "@/lib/products";
import { getViewerTier } from "@/lib/viewer";
import { AutoRetry } from "../_components/auto-retry";
import { SiteFooter } from "../_components/site-footer";
import { SiteHeader } from "../_components/site-header";
import { ProductListing } from "./product-listing";
import { SearchResultsSkeleton } from "./search-skeleton";
import {
  buildHref,
  categoryHref,
  readSearchState,
  type SearchState,
  toApiParams,
} from "./search-state";

export const dynamic = "force-dynamic";

// Search result pages are not indexed: they repeat the catalog with many variants.
export const metadata: Metadata = {
  title: "Výsledky vyhledávání",
  robots: { index: false, follow: true },
};

type PageProps = {
  searchParams: Promise<SearchParamValues>;
};

/** Czech locative: "v 1 kategorii", "ve 3 kategoriích". */
const categoriesPhrase = (count: number): string =>
  count === 1 ? "v 1 kategorii" : `ve ${count} kategoriích`;

export default async function SearchPage({ searchParams }: PageProps) {
  const state: SearchState = readSearchState(await searchParams);
  // A category without a query has its own page; old links lead there.
  if (state.category && !state.q) {
    const category = (await fetchCategories()).find(
      (item) => item.key === state.category,
    );
    if (category) {
      redirect(buildHref({ ...state, path: categoryHref(category) }));
    }
  }
  const result = await searchProducts(toApiParams(state));
  // Price and stock filters and sorts only make sense for a signed-in customer.
  const tier = await getViewerTier();
  const showPrices = tier !== "anonymous";
  const canOrder = tier === "approved";

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader query={state.q} />
      <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <Breadcrumbs state={state} />

        {result.status === "ok" ? (
          <Results
            state={state}
            result={result.result}
            showPrices={showPrices}
            canOrder={canOrder}
          />
        ) : (
          <AutoRetry
            placeholder={<SearchResultsSkeleton />}
            message="Výsledky se nepodařilo načíst. Zkuste to prosím znovu."
          />
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

function Breadcrumbs({ state }: { state: SearchState }) {
  return (
    <nav aria-label="Drobečková navigace" className="text-xs text-ink-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        <li>
          <Link href="/" className="hover:text-brand">
            Domů
          </Link>
        </li>
        <li aria-hidden="true">/</li>
        <li>
          <Link href="/hledat" className="hover:text-brand">
            Výsledky vyhledávání
          </Link>
        </li>
        {state.q ? (
          <>
            <li aria-hidden="true">/</li>
            <li className="text-foreground">„{state.q}“</li>
          </>
        ) : null}
      </ol>
    </nav>
  );
}

function Results({
  state,
  result,
  showPrices,
  canOrder,
}: {
  state: SearchState;
  result: SearchResult;
  showPrices: boolean;
  canOrder: boolean;
}) {
  // A category with others below it only groups them, so it is not counted.
  const categoryCount = result.categories.filter(
    (category) =>
      category.key !== "all" &&
      category.count > 0 &&
      !result.categories.some((other) => other.parentKey === category.key),
  ).length;
  const category = result.categories.find(
    (item) => item.key === state.category,
  );
  const heading = state.q
    ? `Výsledky vyhledávání pro „${state.q}“`
    : (category?.label ?? "Všechny produkty");

  return (
    <>
      <header className="flex flex-col gap-2">
        <h1 className="font-serif text-[28px] leading-9 text-foreground">
          {heading}
        </h1>
        <p className="text-sm text-ink-muted">
          Nalezeno {result.total} položek
          {categoryCount > 0 && !state.category
            ? ` ${categoriesPhrase(categoryCount)}`
            : ""}
        </p>
      </header>

      <nav aria-label="Kategorie" className="flex flex-wrap gap-2">
        {result.categories.map((category) => {
          const active =
            category.key === "all"
              ? state.category === ""
              : state.category === category.key;
          return (
            <Link
              key={category.key}
              href={buildHref({
                ...state,
                category: category.key === "all" ? "" : category.key,
                page: 1,
              })}
              aria-current={active ? "true" : undefined}
              className={`rounded-sm border px-3 py-1.5 text-xs font-semibold ${
                active
                  ? "border-brand bg-brand text-primary-foreground"
                  : "border-hairline bg-card text-foreground hover:border-brand"
              }`}
            >
              {category.label} ({category.count})
            </Link>
          );
        })}
      </nav>

      <ProductListing
        state={state}
        result={result}
        showPrices={showPrices}
        canOrder={canOrder}
      />
    </>
  );
}
