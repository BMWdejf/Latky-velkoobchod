export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { AuthShell } from "../_auth/auth-shell";
import { ResetPasswordForm } from "../_auth/forms";

export const metadata: Metadata = {
  title: "Nové heslo | Látky Velkoobchod",
  robots: { index: false },
};

/** The link in the e-mail leads here with `?token=` (valid for one hour). */
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { token, error } = await searchParams;

  if (!token || error) {
    return (
      <AuthShell
        title="Odkaz není platný"
        intro="Odkaz pro nastavení hesla je neplatný nebo mu vypršela platnost (platí 1 hodinu)."
      >
        <a
          href="/zapomenute-heslo"
          className="text-sm text-[#1e3f35] underline"
        >
          Požádat o nový odkaz
        </a>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Nové heslo"
      intro="Zvolte si nové heslo, alespoň 10 znaků."
    >
      <ResetPasswordForm token={token} />
    </AuthShell>
  );
}
