export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCustomerUser } from "@/lib/customer-session";
import { AuthShell } from "../_auth/auth-shell";
import { LoginForm } from "../_auth/forms";
import { fetchRegistrationConfig } from "../registrace/config";

export const metadata: Metadata = {
  title: "Přihlášení | Látky Velkoobchod",
  robots: { index: false },
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ obnoveno?: string; overeno?: string }>;
}) {
  if (await getCustomerUser()) {
    redirect("/ucet");
  }
  const { obnoveno, overeno } = await searchParams;
  const { turnstileSiteKey } = await fetchRegistrationConfig();

  return (
    <AuthShell
      title="Přihlášení do B2B účtu"
      intro={
        obnoveno
          ? "Heslo je změněno. Přihlaste se novým heslem."
          : overeno
            ? "E-mail je ověřen. Nyní se můžete přihlásit."
            : "Zadejte e-mail a heslo, které jste uvedli při registraci."
      }
    >
      <LoginForm siteKey={turnstileSiteKey} />
      <p className="flex flex-wrap justify-between gap-2 text-sm text-[#1e3f35]">
        <a href="/zapomenute-heslo" className="underline">
          Zapomenuté heslo
        </a>
        <a href="/registrace" className="underline">
          Nemáte účet? Zaregistrujte se
        </a>
      </p>
    </AuthShell>
  );
}
