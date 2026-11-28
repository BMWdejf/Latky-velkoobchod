import type { ProductDetail } from "@/lib/products";
import { BedLinenTemplate } from "./bed-linen-template";
import { FabricTemplate } from "./fabric-template";

/** Picks the template the API chose for the product's stock type. */
export function ProductDetailView({ product }: { product: ProductDetail }) {
  switch (product.template) {
    case "fabric":
      return <FabricTemplate product={product} />;
    case "bed-linen":
      return <BedLinenTemplate product={product} />;
  }
}
