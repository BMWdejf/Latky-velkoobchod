import type { Metadata } from "next";
import { AuthShell } from "../_auth/auth-shell";
import { VerifyEmailForm } from "../_auth/forms";

export const metadata: Metadata = {
  title: "Ověření e-mailu | Látky Velkoobchod",
  robots: { index: false },
};

export default function VerifyEmailPage() {
  return (
    <AuthShell
      title="Ověření e-mailu"
      intro="Poslali jsme vám e-mail s ověřovacím kódem. Opište ho sem, abychom věděli, že e-mail patří vám."
    >
      <VerifyEmailForm />
      <a href="/prihlaseni" className="text-sm text-[#1e3f35] underline">
        Zpět na přihlášení
      </a>
    </AuthShell>
  );
}
