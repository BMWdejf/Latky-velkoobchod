/**
 * Google Analytics Admin API: lists the accounts, properties and web streams of
 * the signed-in Google user, so the admin can pick a measurement ID instead of
 * copying it by hand. Read-only; nothing is created or changed in Google.
 */
export const GA_SCOPE = "https://www.googleapis.com/auth/analytics.readonly";
export const GA_TOKEN_COOKIE = "ga_access_token";
export const GA_STATE_COOKIE = "ga_oauth_state";
export const GA_CALLBACK_PATH = "/admin/mereni/google/prihlaseni";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const ADMIN_API = "https://analyticsadmin.googleapis.com/v1beta";

export type GaProperty = { id: string; name: string };
export type GaAccount = { id: string; name: string; properties: GaProperty[] };
export type GaStream = { measurementId: string; name: string; url: string };

export type GaCredentials = { clientId: string; clientSecret: string };

/** The OAuth client from the environment, or null when it is not configured. */
export const gaCredentials = (
  env: Record<string, string | undefined> = process.env,
): GaCredentials | null => {
  const clientId = env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
};

export const buildAuthUrl = (
  clientId: string,
  redirectUri: string,
  state: string,
): string => {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GA_SCOPE,
    state,
    prompt: "select_account",
  });
  return `${AUTH_URL}?${params.toString()}`;
};

export type TokenResult = { accessToken: string; expiresIn: number };

/** Swaps the one-time code for a short-lived access token; null on failure. */
export const exchangeCode = async (
  credentials: GaCredentials,
  code: string,
  redirectUri: string,
): Promise<TokenResult | null> => {
  try {
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
      cache: "no-store",
    });
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as {
      access_token?: unknown;
      expires_in?: unknown;
    };
    if (typeof data.access_token !== "string" || !data.access_token) {
      return null;
    }
    const expiresIn = Number(data.expires_in);
    return {
      accessToken: data.access_token,
      expiresIn: Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 3600,
    };
  } catch {
    return null;
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const idFromResource = (resource: unknown, prefix: string): string | null => {
  if (typeof resource !== "string" || !resource.startsWith(prefix)) {
    return null;
  }
  const id = resource.slice(prefix.length);
  return /^\d+$/.test(id) ? id : null;
};

/** Accounts with their properties from an `accountSummaries` answer. */
export const parseAccountSummaries = (data: unknown): GaAccount[] => {
  const summaries = isRecord(data) ? data.accountSummaries : null;
  if (!Array.isArray(summaries)) {
    return [];
  }
  const accounts: GaAccount[] = [];
  for (const summary of summaries) {
    if (!isRecord(summary)) {
      continue;
    }
    const id = idFromResource(summary.account, "accounts/");
    if (!id) {
      continue;
    }
    const properties: GaProperty[] = [];
    if (Array.isArray(summary.propertySummaries)) {
      for (const property of summary.propertySummaries) {
        const propertyId = isRecord(property)
          ? idFromResource(property.property, "properties/")
          : null;
        if (isRecord(property) && propertyId) {
          properties.push({
            id: propertyId,
            name: String(property.displayName ?? propertyId),
          });
        }
      }
    }
    accounts.push({
      id,
      name: String(summary.displayName ?? id),
      properties,
    });
  }
  return accounts;
};

/** Web streams (with measurement IDs) from a `dataStreams` answer. */
export const parseWebStreams = (data: unknown): GaStream[] => {
  const streams = isRecord(data) ? data.dataStreams : null;
  if (!Array.isArray(streams)) {
    return [];
  }
  const result: GaStream[] = [];
  for (const stream of streams) {
    if (!isRecord(stream) || !isRecord(stream.webStreamData)) {
      continue;
    }
    const measurementId = stream.webStreamData.measurementId;
    if (
      typeof measurementId !== "string" ||
      !/^G-[A-Z0-9]+$/.test(measurementId)
    ) {
      continue;
    }
    result.push({
      measurementId,
      name: String(stream.displayName ?? measurementId),
      url: String(stream.webStreamData.defaultUri ?? ""),
    });
  }
  return result;
};

export type GaResult<T> =
  | { status: "ok"; data: T }
  | { status: "expired" }
  | { status: "error"; message: string };

const adminGet = async (
  path: string,
  accessToken: string,
): Promise<GaResult<unknown>> => {
  try {
    const response = await fetch(`${ADMIN_API}${path}`, {
      headers: { authorization: `Bearer ${accessToken}` },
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
            ? "Google odmítl přístup. Zkontrolujte, že je v Google Cloud zapnuté „Google Analytics Admin API“."
            : "Google Analytics neodpověděl.",
      };
    }
    return { status: "ok", data: await response.json() };
  } catch {
    return { status: "error", message: "Google Analytics není dostupný." };
  }
};

export const listAccounts = async (
  accessToken: string,
): Promise<GaResult<GaAccount[]>> => {
  const result = await adminGet("/accountSummaries?pageSize=200", accessToken);
  return result.status === "ok"
    ? { status: "ok", data: parseAccountSummaries(result.data) }
    : result;
};

export const listWebStreams = async (
  accessToken: string,
  propertyId: string,
): Promise<GaResult<GaStream[]>> => {
  if (!/^\d+$/.test(propertyId)) {
    return { status: "error", message: "Neplatná vlastnost." };
  }
  const result = await adminGet(
    `/properties/${propertyId}/dataStreams?pageSize=200`,
    accessToken,
  );
  return result.status === "ok"
    ? { status: "ok", data: parseWebStreams(result.data) }
    : result;
};
