import { ShoppingBag } from "lucide-react";
import { fetchCartCount } from "@/lib/cart";

/** Cart icon with the number of lines (only an approved customer has a cart). */
export async function CartLink() {
  const count = await fetchCartCount();

  return (
    <a
      href="/kosik"
      aria-label={count > 0 ? `Košík (${count})` : "Košík"}
      className="relative flex size-9 items-center justify-center rounded-sm text-foreground"
    >
      <ShoppingBag className="size-5" aria-hidden="true" />
      {count > 0 ? (
        <span className="absolute -right-1 -top-1 flex size-[18px] items-center justify-center rounded-full bg-brand text-[10px] font-bold text-primary-foreground">
          {count}
        </span>
      ) : null}
    </a>
  );
}
