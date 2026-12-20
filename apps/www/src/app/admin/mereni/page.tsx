export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import { requireAdminUser } from "@/lib/admin-session";
import { fetchSiteContent } from "@/lib/content";
import {
  GA_TOKEN_COOKIE,
  gaCredentials,
  listAccounts,
} from "@/lib/google-analytics";
import type { GoogleState } from "./google-picker";
import { TrackingForm } from "./tracking-form";

const NOTICES: Record<string, string> = {
  zruseno: "Přihlášení ke Googlu se nezdařilo nebo bylo zrušeno.",
  chyba: "Google nepotvrdil přihlášení. Zkontrolujte údaje OAuth.",
};

const googleState = async (
  result: string | undefined,
): Promise<GoogleState> => {
  if (!gaCredentials()) {
    return { status: "not-configured" };
  }
  const token = (await cookies()).get(GA_TOKEN_COOKIE)?.value;
  if (!token) {
    return { status: "disconnected", notice: result && NOTICES[result] };
  }
  const accounts = await listAccounts(token);
  if (accounts.status === "ok") {
    return { status: "connected", accounts: accounts.data };
  }
  return accounts.status === "expired"
    ? { status: "disconnected", notice: "Přihlášení ke Googlu vypršelo." }
    : { status: "error", message: accounts.message };
};

export default async function AdminTrackingPage({
  searchParams,
}: {
  searchParams: Promise<{ google?: string }>;
}) {
  await requireAdminUser();
  const [content, { google }] = await Promise.all([
    fetchSiteContent(),
    searchParams,
  ]);
  const googleStatus = await googleState(google);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header>
        <h1 className="font-[family-name:var(--font-newsreader)] text-[26px] leading-8 text-[#1c1917]">
          Měření a cookies
        </h1>
        <p className="mt-1 text-sm text-[#57534e]">
          Vyplňte jen nástroje, které používáte. Cookie lišta se na webu ukáže,
          jakmile je vyplněný aspoň jeden, a skripty se spustí až po souhlasu.
        </p>
      </header>

      {content ? (
        <TrackingForm tracking={content.tracking} google={googleStatus} />
      ) : (
        <p
          role="alert"
          className="rounded-[4px] border border-[#e2ddd5] bg-white p-3 text-sm"
        >
          Obsah se nepodařilo načíst. Zkontrolujte, že API běží.
        </p>
      )}
    </div>
  );
}
