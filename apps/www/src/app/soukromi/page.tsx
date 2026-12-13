export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { LegalPageView } from "../_components/legal-page";

export const metadata: Metadata = {
  title: "Zásady zpracování osobních údajů | Látky Velkoobchod",
};

export default function PrivacyPage() {
  return <LegalPageView part="privacy" />;
}
