"use client";

import { usePathname } from "next/navigation";
import { showPreferences } from "vanilla-cookieconsent";
import { isUntracked } from "./cookie-consent";

/** Footer link to change or withdraw the consent. */
export function CookieSettingsButton() {
  if (isUntracked(usePathname())) {
    return null;
  }
  return (
    <button
      type="button"
      onClick={() => showPreferences()}
      className="font-semibold text-primary-foreground hover:underline"
    >
      Nastavení cookies
    </button>
  );
}
