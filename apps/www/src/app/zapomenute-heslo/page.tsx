export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { AuthShell } from "../_auth/auth-shell";
import { ForgotPasswordForm } from "../_auth/forms";
import { fetchRegistrationConfig } from "../registrace/config";

export const metadata: Metadata = {
  title: "Zapomenuté heslo | Látky Velkoobchod",
  robots: { index: false },
};

export default async function ForgotPasswordPage() {
  const { turnstileSiteKey } = await fetchRegistrationConfig();
  return (
    <AuthShell
      title="Zapomenuté heslo"
      intro="Zadejte e-mail účtu a pošleme vám odkaz pro nastavení nového hesla."
    >
      <ForgotPasswordForm siteKey={turnstileSiteKey} />
      <a href="/prihlaseni" className="text-sm text-[#1e3f35] underline">
        Zpět na přihlášení
      </a>
    </AuthShell>
  );
}
