export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AutoRetry } from "@/app/_components/auto-retry";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { ProductDetailSkeleton } from "@/app/_components/skeleton";
import { TrackEvent } from "@/app/_components/track-event";
import { fetchProductDetail, type SearchParamValues } from "@/lib/products";
import { ProductDetailView } from "../_product-templates/product-detail-view";
import {
  CategoryPage,
  categoryMetadata,
  findCategory,
} from "../hledat/category-page";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParamValues>;
};

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const category = await findCategory(`/${(await params).slug}`);
  return category ? categoryMetadata(category, await searchParams) : {};
}

/** `/<slug>` is a main category (`/latky`) or a product. */
export default async function SlugPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const category = await findCategory(`/${slug}`);
  if (category) {
    return (
      <CategoryPage category={category} searchParams={await searchParams} />
    );
  }
  return (
    <Suspense fallback={<ProductDetailLoading />}>
      <ProductDetailPage slug={slug} />
    </Suspense>
  );
}

function ProductDetailLoading() {
  return (
    <>
      <SiteHeader />
      <main aria-busy="true" className="flex-1">
        <span className="sr-only">Načítám produkt…</span>
        <ProductDetailSkeleton />
      </main>
      <SiteFooter />
    </>
  );
}

async function ProductDetailPage({ slug }: { slug: string }) {
  const result = await fetchProductDetail(slug);

  if (result.status === "notFound") {
    notFound();
  }

  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        {result.status === "ok" ? (
          <>
            <TrackEvent
              key={result.product.id}
              event={{
                name: "view_item",
                items: [{ id: result.product.id, name: result.product.name }],
              }}
            />
            <ProductDetailView product={result.product} />
          </>
        ) : (
          <AutoRetry
            placeholder={<ProductDetailSkeleton />}
            message="Produkt se nepodařilo načíst. Zkuste to prosím znovu."
          />
        )}
      </main>
      <SiteFooter />
    </>
  );
}
