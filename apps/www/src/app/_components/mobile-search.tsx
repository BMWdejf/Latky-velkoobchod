"use client";

import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * Phone-only search: a magnifier button next to cart and profile that opens a
 * search field under the header. The form is a plain GET to /hledat, like the
 * desktop one. The panel is positioned against the sticky header.
 */
export function MobileSearch({ query = "" }: { query?: string }) {
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    input.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-label={open ? "Zavřít vyhledávání" : "Hledat"}
        aria-expanded={open}
        aria-controls="mobile-search-panel"
        onClick={() => setOpen((value) => !value)}
        className="flex size-9 items-center justify-center rounded-sm text-foreground"
      >
        {open ? (
          <X className="size-5" aria-hidden="true" />
        ) : (
          <Search className="size-5" aria-hidden="true" />
        )}
      </button>

      {open ? (
        <form
          id="mobile-search-panel"
          action="/hledat"
          method="get"
          className="absolute inset-x-0 top-full border-b border-hairline bg-card px-4 py-3 shadow-sm"
        >
          <label className="relative block">
            <span className="sr-only">Hledat podle názvu, SKU nebo EAN</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
            />
            <input
              ref={input}
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Hledat podle názvu, SKU nebo EAN…"
              className="h-10 w-full rounded-sm border border-hairline bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-ink-muted"
            />
          </label>
        </form>
      ) : null}
    </div>
  );
}
