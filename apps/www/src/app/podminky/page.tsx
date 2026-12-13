export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { LegalPageView } from "../_components/legal-page";

export const metadata: Metadata = {
  title: "Obchodní podmínky | Látky Velkoobchod",
};

export default function TermsPage() {
  return <LegalPageView part="terms" />;
}
