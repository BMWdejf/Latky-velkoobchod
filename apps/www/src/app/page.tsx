export const dynamic = "force-dynamic";

import { Suspense } from "react";
import { getCustomerSessionCookie } from "@/lib/customer-session";
import { Hero } from "./_components/hero";
import {
  ProductCatalog,
  ProductCatalogSkeleton,
} from "./_components/product-catalog";
import { SiteFooter } from "./_components/site-footer";
import { SiteHeader } from "./_components/site-header";
import { ValuePropsBar } from "./_components/value-props-bar";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="flex flex-1 flex-col">
        <Hero />
        <ValuePropsBar />
        <Suspense fallback={<CatalogFallback />}>
          <ProductCatalog />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

/** Skeleton shaped for the visitor: only a cookie check, never the slow API. */
async function CatalogFallback() {
  const cookie = await getCustomerSessionCookie();
  return <ProductCatalogSkeleton anonymous={!cookie} />;
}
