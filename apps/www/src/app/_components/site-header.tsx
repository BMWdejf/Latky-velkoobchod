import { Search, User } from "lucide-react";
import { Suspense } from "react";
import { fetchCategories, type ProductCategory } from "@/lib/products";
import { categoryHref } from "../hledat/search-state";
import { CartLink } from "./cart-link";
import { MobileSearch } from "./mobile-search";

/**
 * Search is a plain GET form to /hledat, so it works without JavaScript.
 * The menu lists the main categories of the Flexibee price list tree that have
 * a product exported to the e-shop; the ones below them are on their pages.
 */
export function SiteHeader({ query = "" }: { query?: string }) {
  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-card/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1280px] items-center gap-6 px-4 py-[13px] md:px-6 lg:px-8">
        <a
          href="/"
          className="flex shrink-0 items-center gap-2 font-serif text-[19px] leading-[26px] text-brand"
        >
          <span
            aria-hidden="true"
            className="flex size-7 items-center justify-center rounded-sm bg-brand text-sm text-primary-foreground"
          >
            L
          </span>
          <span className="whitespace-nowrap">Látky Velkoobchod</span>
        </a>

        <form
          action="/hledat"
          method="get"
          className="relative hidden flex-1 md:block"
        >
          <label className="block">
            <span className="sr-only">Hledat podle názvu, SKU nebo EAN</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Hledat podle názvu, SKU nebo EAN…"
              className="h-[38px] w-full rounded-sm border border-hairline bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-ink-muted"
            />
          </label>
        </form>

        <div className="ml-auto flex items-center gap-2">
          <MobileSearch query={query} />
          <CartLink />
          <a
            href="/ucet"
            aria-label="Můj účet"
            className="flex size-9 items-center justify-center rounded-sm text-foreground"
          >
            <User className="size-5" aria-hidden="true" />
          </a>
        </div>
      </div>

      <nav aria-label="Hlavní navigace" className="border-t border-hairline">
        <Suspense fallback={<NavigationLinks categories={[]} />}>
          <CategoryNavigation />
        </Suspense>
      </nav>
    </header>
  );
}

/** Suspense around it keeps a slow API from holding back the page. */
async function CategoryNavigation() {
  return <NavigationLinks categories={await fetchCategories()} />;
}

export function NavigationLinks({
  categories,
}: {
  categories: ProductCategory[];
}) {
  const links = [
    { label: "Vše v katalogu", href: "/hledat" },
    ...categories
      .filter((category) => category.parentKey === null)
      .map((category) => ({
        label: category.label,
        href: categoryHref(category),
      })),
  ];
  return (
    <ul className="mx-auto flex max-w-[1280px] gap-6 overflow-x-auto px-4 py-2.5 text-xs font-semibold text-[#414845] md:px-6 lg:px-8">
      {links.map((link) => (
        <li key={link.href} className="shrink-0">
          <a href={link.href} className="hover:text-brand">
            {link.label}
          </a>
        </li>
      ))}
    </ul>
  );
}
