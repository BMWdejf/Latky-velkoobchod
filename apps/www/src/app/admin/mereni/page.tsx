export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import { requireAdminUser } from "@/lib/admin-session";
import type { ApiResult } from "@/lib/api-result";
import { fetchSiteContent } from "@/lib/content";
import { ADS_TOKEN_COOKIE, listAdsAccounts } from "@/lib/google-ads";
import {
  GA_TOKEN_COOKIE,
  gaCredentials,
  listAccounts,
} from "@/lib/google-analytics";
import {
  listMetaAccounts,
  META_TOKEN_COOKIE,
  metaCredentials,
} from "@/lib/meta-ads";
import { listSklikAccounts, SKLIK_SESSION_COOKIE } from "@/lib/sklik";
import type { ConnectState } from "./connect-panel";
import { TrackingForm } from "./tracking-form";

const NOTICES: Record<string, string> = {
  zruseno: "Přihlášení se nezdařilo nebo bylo zrušeno.",
  chyba: "Přihlášení nebylo potvrzeno. Zkontrolujte údaje OAuth.",
};

const connectState = async <T,>({
  configured,
  cookie,
  result,
  list,
}: {
  configured: boolean;
  cookie: string;
  result?: string;
  list: (token: string) => Promise<ApiResult<T[]>>;
}): Promise<ConnectState<T>> => {
  if (!configured) {
    return { status: "not-configured" };
  }
  const token = (await cookies()).get(cookie)?.value;
  if (!token) {
    return { status: "disconnected", notice: result && NOTICES[result] };
  }
  const accounts = await list(token);
  if (accounts.status === "ok") {
    return { status: "connected", accounts: accounts.data };
  }
  return accounts.status === "expired"
    ? { status: "disconnected", notice: "Přihlášení vypršelo." }
    : { status: "error", message: accounts.message };
};

export default async function AdminTrackingPage({
  searchParams,
}: {
  searchParams: Promise<{ google?: string; ads?: string; meta?: string }>;
}) {
  await requireAdminUser();
  const [content, params] = await Promise.all([
    fetchSiteContent(),
    searchParams,
  ]);
  const [google, ads, meta, sklik] = await Promise.all([
    connectState({
      configured: Boolean(gaCredentials()),
      cookie: GA_TOKEN_COOKIE,
      result: params.google,
      list: listAccounts,
    }),
    connectState({
      configured: Boolean(gaCredentials()),
      cookie: ADS_TOKEN_COOKIE,
      result: params.ads,
      list: listAdsAccounts,
    }),
    connectState({
      configured: Boolean(metaCredentials()),
      cookie: META_TOKEN_COOKIE,
      result: params.meta,
      list: listMetaAccounts,
    }),
    // Sklik needs no server setup: the admin brings the API token.
    connectState({
      configured: true,
      cookie: SKLIK_SESSION_COOKIE,
      list: listSklikAccounts,
    }),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header>
        <h1 className="font-[family-name:var(--font-newsreader)] text-[26px] leading-8 text-[#1c1917]">
          Měření a cookies
        </h1>
        <p className="mt-1 text-sm text-[#57534e]">
          Připojte jen nástroje, které používáte. Cookie lišta se na webu ukáže,
          jakmile je vyplněný aspoň jeden, a skripty se spustí až po souhlasu.
        </p>
      </header>

      {content ? (
        <TrackingForm
          tracking={content.tracking}
          connections={{ google, ads, meta, sklik }}
        />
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
