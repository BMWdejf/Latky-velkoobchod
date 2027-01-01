import type { SearchResult } from "@/lib/products";
import { SearchFilters } from "./search-filters";
import {
  SearchEmpty,
  SearchGrid,
  SearchPagination,
  SearchSortBar,
} from "./search-results";
import type { SearchState } from "./search-state";

/** Filters, sorting and products; the same on the search and category pages. */
export function ProductListing({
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
  return (
    <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <SearchFilters
        state={state}
        facets={result.facets}
        showPrices={showPrices}
      />

      <section
        aria-labelledby="vysledky-nadpis"
        className="flex min-w-0 flex-col gap-6"
      >
        <h2 id="vysledky-nadpis" className="sr-only">
          Produkty
        </h2>
        <SearchSortBar
          state={state}
          total={result.total}
          showPrices={showPrices}
        />
        {result.items.length > 0 ? (
          <SearchGrid items={result.items} canOrder={canOrder} />
        ) : (
          <SearchEmpty state={state} />
        )}
        <SearchPagination state={state} total={result.total} />
      </section>
    </div>
  );
}
