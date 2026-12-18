import "server-only";

import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { apiBaseUrl } from "./internal-api";
import type { SiteContent } from "./site-content";
import { readSnapshot, saveSnapshotLater } from "./snapshot-store";

const SNAPSHOT = "content";

/**
 * Footer and legal pages as edited in the admin. While the API is down the
 * last saved copy is used; null only when there is none either.
 */
export const fetchSiteContent = cache(async (): Promise<SiteContent | null> => {
  try {
    const response = await fetch(`${apiBaseUrl()}/content`, {
      cache: "no-store",
    });
    if (response.ok) {
      const content = (await response.json()) as SiteContent;
      saveSnapshotLater(SNAPSHOT, content);
      return content;
    }
  } catch (error) {
    // Next signals with a throw that the page cannot be built ahead of time.
    unstable_rethrow(error);
  }
  return (await readSnapshot<SiteContent>(SNAPSHOT))?.data ?? null;
});
