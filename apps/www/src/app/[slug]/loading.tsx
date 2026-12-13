import { SiteFooter } from "@/app/_components/site-footer";
import { SiteHeader } from "@/app/_components/site-header";
import { ProductDetailSkeleton } from "@/app/_components/skeleton";

export default function Loading() {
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
