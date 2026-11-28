export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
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
          <ProductDetailView product={result.product} />
        ) : (
          <p role="alert" className="mx-auto max-w-6xl px-4 py-8 text-sm">
            Produkt se nepodařilo načíst. Zkuste to prosím později.
          </p>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
