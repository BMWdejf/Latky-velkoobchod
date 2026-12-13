import "server-only";

import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { apiBaseUrl } from "./internal-api";
import type { SiteContent } from "./site-content";

/** Footer and legal pages as edited in the admin; null when the API is down. */
export const fetchSiteContent = cache(async (): Promise<SiteContent | null> => {
  try {
    const response = await fetch(`${apiBaseUrl()}/content`, {
      cache: "no-store",
    });
    return response.ok ? ((await response.json()) as SiteContent) : null;
  } catch (error) {
    // Next signals with a throw that the page cannot be built ahead of time.
    unstable_rethrow(error);
    return null;
  }
});
