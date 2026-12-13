/** Grey animated block shown in place of content that is still loading. */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`skeleton rounded-sm ${className}`} />
  );
}

/**
 * Placeholder with the same box model as `ProductCard`, so the page does not
 * jump when the real card replaces it. Heights match the card's text lines.
 */
export function ProductCardSkeleton({
  anonymous = false,
}: {
  /** An anonymous visitor sees a notice box instead of price and button. */
  anonymous?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col overflow-hidden rounded-sm border border-hairline bg-card"
    >
      <Skeleton className="aspect-square w-full rounded-none" />
      <div className="flex flex-col gap-5 p-6">
        <div className="flex flex-col gap-1">
          <Skeleton className="h-[15px] w-20" />
          <Skeleton className="h-[25px] w-3/4" />
        </div>
        {/* The spec chips row (min. order, width, composition) is empty for most products, so it takes no height. */}
        <div className="h-0" />
        <div className="flex flex-col gap-3 border-t border-hairline pt-4">
          {anonymous ? (
            <Skeleton className="h-9 w-full" />
          ) : (
            <>
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-10 w-full" />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProductGridSkeleton({
  count = 6,
  className = "mt-8",
  anonymous = false,
}: {
  anonymous?: boolean;
  count?: number;
  /** Outer spacing; the catalog adds a top margin, the search page does not. */
  className?: string;
}) {
  return (
    <ul
      className={`grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-3 lg:gap-6 ${className}`}
    >
      {Array.from({ length: count }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders, never reordered
        <li key={index}>
          <ProductCardSkeleton anonymous={anonymous} />
        </li>
      ))}
    </ul>
  );
}

/** Placeholder with the layout and fixed heights of the product detail page. */
export function ProductDetailSkeleton() {
  return (
    <div className="w-full bg-[#fff8f5]">
      <div
        aria-hidden="true"
        className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-4 py-8 sm:px-8 lg:px-12"
      >
        <Skeleton className="h-5 w-64" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[576px_576px] lg:gap-x-8">
          <div className="flex flex-col gap-3">
            <Skeleton className="aspect-square w-full rounded-[8px] lg:aspect-auto lg:h-[576px]" />
            <div className="grid grid-cols-4 gap-3 lg:h-[184px]">
              {Array.from({ length: 4 }, (_, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
                <Skeleton key={index} className="aspect-square rounded-[8px]" />
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-5">
            <Skeleton className="h-40 w-full lg:h-[164px]" />
            <Skeleton className="h-36 w-full rounded-[8px] lg:h-[150px]" />
            <Skeleton className="h-36 w-full rounded-[8px] lg:h-[154px]" />
            <Skeleton className="h-60 w-full rounded-[8px] lg:h-[254px]" />
          </div>
        </div>
      </div>
    </div>
  );
}
