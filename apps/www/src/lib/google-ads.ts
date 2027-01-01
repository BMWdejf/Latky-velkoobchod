/**
 * Google Ads API (REST): lists the ad accounts of the signed-in Google user and
 * their website conversions, so the conversion ID and labels do not have to be
 * copied by hand. Read-only; nothing is created or changed in Google Ads.
 */
import { type ApiResult, isRecord, records } from "./api-result";

export const ADS_SCOPE = "https://www.googleapis.com/auth/adwords";
export const ADS_TOKEN_COOKIE = "gads_access_token";

const API = "https://googleads.googleapis.com/v26";
/** Each accessible account costs one request, so the list is capped. */
const MAX_ROOTS = 20;

/** `loginId` is the account through which this one is accessed. */
export type AdsAccount = { id: string; loginId: string; name: string };
export type AdsConversion = {
  name: string;
  conversionId: string;
  label: string;
};

const ACCOUNTS_QUERY =
  "SELECT customer_client.id, customer_client.descriptive_name, customer_client.manager, customer_client.status FROM customer_client WHERE customer_client.level <= 1";
const CONVERSIONS_QUERY =
  "SELECT conversion_action.name, conversion_action.tag_snippets FROM conversion_action WHERE conversion_action.status = 'ENABLED' AND conversion_action.type = 'WEBPAGE'";

/** Ids from a `customers:listAccessibleCustomers` answer. */
export const parseAccessibleCustomers = (data: unknown): string[] => {
  const names = isRecord(data) ? data.resourceNames : null;
  if (!Array.isArray(names)) {
    return [];
  }
  return names.flatMap((name) => {
    const match =
      typeof name === "string" ? name.match(/^customers\/(\d+)$/) : null;
    return match?.[1] ? [match[1]] : [];
  });
};

/** Advertising (not manager) accounts from a `customer_client` query. */
export const parseClientAccounts = (
  data: unknown,
  loginId: string,
): AdsAccount[] =>
  records(isRecord(data) ? data.results : null).flatMap((row) => {
    const client = row.customerClient;
    if (!isRecord(client) || client.manager === true) {
      return [];
    }
    const id = String(client.id ?? "");
    if (!/^\d+$/.test(id) || client.status !== "ENABLED") {
      return [];
    }
    return [{ id, loginId, name: String(client.descriptiveName || id) }];
  });

/** Conversions whose event snippet carries an `AW-…/label` pair. */
export const parseConversions = (data: unknown): AdsConversion[] =>
  records(isRecord(data) ? data.results : null).flatMap((row) => {
    const action = row.conversionAction;
    if (!isRecord(action)) {
      return [];
    }
    for (const snippet of records(action.tagSnippets)) {
      const match = String(snippet.eventSnippet ?? "").match(
        /send_to['"]?\s*:\s*['"](AW-\d+)\/([A-Za-z0-9_-]+)['"]/,
      );
      if (match?.[1] && match[2]) {
        return [
          {
            name: String(action.name ?? match[2]),
            conversionId: match[1],
            label: match[2],
          },
        ];
      }
    }
    return [];
  });

const call = async (
  path: string,
  accessToken: string,
  search?: { query: string; loginId: string },
): Promise<ApiResult<unknown>> => {
  try {
    const response = await fetch(`${API}${path}`, {
      method: search ? "POST" : "GET",
      headers: {
        authorization: `Bearer ${accessToken}`,
        ...(search && {
          "content-type": "application/json",
          "login-customer-id": search.loginId,
        }),
      },
      body: search ? JSON.stringify({ query: search.query }) : undefined,
      cache: "no-store",
    });
    if (response.status === 401) {
      return { status: "expired" };
    }
    if (!response.ok) {
      return {
        status: "error",
        message:
          response.status === 403
            ? "Google Ads odmítl přístup. Projekt v Google Cloud musí mít zapnuté „Google Ads API“ a schválený přístup k němu (stačí úroveň Explorer)."
            : "Google Ads neodpověděl.",
      };
    }
    return { status: "ok", data: await response.json() };
  } catch {
    return { status: "error", message: "Google Ads není dostupný." };
  }
};

export const listAdsAccounts = async (
  accessToken: string,
): Promise<ApiResult<AdsAccount[]>> => {
  const roots = await call("/customers:listAccessibleCustomers", accessToken);
  if (roots.status !== "ok") {
    return roots;
  }
  const answers = await Promise.all(
    parseAccessibleCustomers(roots.data)
      .slice(0, MAX_ROOTS)
      .map(async (loginId) => ({
        loginId,
        result: await call(
          `/customers/${loginId}/googleAds:search`,
          accessToken,
          { query: ACCOUNTS_QUERY, loginId },
        ),
      })),
  );
  const accounts = new Map<string, AdsAccount>();
  for (const { loginId, result } of answers) {
    if (result.status === "ok") {
      for (const account of parseClientAccounts(result.data, loginId)) {
        accounts.set(account.id, account);
      }
    }
  }
  // One closed account must not hide the others; fail only when all failed.
  const failed = answers.find(({ result }) => result.status !== "ok");
  if (accounts.size === 0 && failed && failed.result.status !== "ok") {
    return failed.result;
  }
  return { status: "ok", data: [...accounts.values()] };
};

export const listAdsConversions = async (
  accessToken: string,
  account: { id: string; loginId: string },
): Promise<ApiResult<AdsConversion[]>> => {
  if (!/^\d+$/.test(account.id) || !/^\d+$/.test(account.loginId)) {
    return { status: "error", message: "Neplatný účet." };
  }
  const result = await call(
    `/customers/${account.id}/googleAds:search`,
    accessToken,
    { query: CONVERSIONS_QUERY, loginId: account.loginId },
  );
  return result.status === "ok"
    ? { status: "ok", data: parseConversions(result.data) }
    : result;
};
