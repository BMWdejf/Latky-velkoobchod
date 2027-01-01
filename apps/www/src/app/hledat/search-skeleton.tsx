import { ProductGridSkeleton, Skeleton } from "../_components/skeleton";

/** Placeholder for the search page body, with the same row heights as the real one. */
export function SearchResultsSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-full max-w-md" />
        <Skeleton className="h-5 w-48" />
      </div>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 4 }, (_, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
          <Skeleton key={index} className="h-[30px] w-28" />
        ))}
      </div>
      <ProductListingSkeleton />
    </div>
  );
}

/** Placeholder for the filters and the products below the heading. */
export function ProductListingSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]"
    >
      <Skeleton className="hidden h-[520px] lg:block" />
      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex items-center justify-between border-b border-hairline pb-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-9 w-56" />
        </div>
        <ProductGridSkeleton count={6} className="" />
      </div>
    </div>
  );
}
