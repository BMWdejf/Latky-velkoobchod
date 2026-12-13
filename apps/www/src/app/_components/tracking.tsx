import { fetchSiteContent } from "@/lib/content";
import { usesAnalytics, usesMarketing } from "@/lib/site-content";
import { CookieBar } from "./cookie-consent";

/** Cookie bar, only when at least one measuring tool is set in the admin. */
export async function Tracking() {
  const tracking = (await fetchSiteContent())?.tracking;
  if (!tracking || !(usesAnalytics(tracking) || usesMarketing(tracking))) {
    return null;
  }
  return <CookieBar tracking={tracking} />;
}
