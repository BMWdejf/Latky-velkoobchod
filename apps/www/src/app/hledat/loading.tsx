import { SiteFooter } from "../_components/site-footer";
import { SiteHeader } from "../_components/site-header";
import { SearchResultsSkeleton } from "./search-skeleton";

export default function Loading() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main
        aria-busy="true"
        className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-6 px-4 py-6 md:px-6 lg:px-8"
      >
        <span className="sr-only">Načítám výsledky…</span>
        <SearchResultsSkeleton />
      </main>
      <SiteFooter />
    </div>
  );
}
