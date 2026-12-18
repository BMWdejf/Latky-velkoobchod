export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { AutoRetry } from "@/app/_components/auto-retry";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { ProductDetailSkeleton } from "@/app/_components/skeleton";
import { StaleNotice } from "@/app/_components/stale-notice";
import { TrackEvent } from "@/app/_components/track-event";
import { fetchProductDetail } from "@/lib/products";
import { ProductDetailView } from "../_product-templates/product-detail-view";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export default async function ProductDetailPage({ params }: PageProps) {
  const { slug } = await params;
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
            {result.stale ? (
              <div className="mx-auto max-w-[1280px] px-4 pt-6 md:px-6 lg:px-8">
                <StaleNotice />
              </div>
            ) : null}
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
