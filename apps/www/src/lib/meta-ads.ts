/**
 * Meta Marketing API: lists the pixels of the ad accounts the signed-in Facebook
 * user can read, so the pixel ID does not have to be copied by hand. Read-only.
 */
import { type ApiResult, isRecord, records } from "./api-result";

export const META_TOKEN_COOKIE = "meta_access_token";
export const META_STATE_COOKIE = "meta_oauth_state";
export const META_CALLBACK_PATH = "/admin/mereni/meta/prihlaseni";

const VERSION = "v27.0";
const GRAPH = `https://graph.facebook.com/${VERSION}`;

export type MetaPixel = { id: string; name: string };
export type MetaAccount = { id: string; name: string; pixels: MetaPixel[] };
export type MetaCredentials = { appId: string; appSecret: string };

/** The Meta app from the environment, or null when it is not configured. */
export const metaCredentials = (
  env: Record<string, string | undefined> = process.env,
): MetaCredentials | null => {
  const appId = env.META_APP_ID?.trim();
  const appSecret = env.META_APP_SECRET?.trim();
  return appId && appSecret ? { appId, appSecret } : null;
};

export const buildMetaAuthUrl = (
  appId: string,
  redirectUri: string,
  state: string,
): string => {
  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "ads_read",
    state,
  });
  return `https://www.facebook.com/${VERSION}/dialog/oauth?${params.toString()}`;
};

export const exchangeMetaCode = async (
  credentials: MetaCredentials,
  code: string,
  redirectUri: string,
): Promise<{ accessToken: string; expiresIn: number } | null> => {
  const params = new URLSearchParams({
    client_id: credentials.appId,
    client_secret: credentials.appSecret,
    redirect_uri: redirectUri,
    code,
  });
  try {
    const response = await fetch(
      `${GRAPH}/oauth/access_token?${params.toString()}`,
      { cache: "no-store" },
    );
    if (!response.ok) {
      return null;
    }
    const data: unknown = await response.json();
    if (!isRecord(data) || typeof data.access_token !== "string") {
      return null;
    }
    return { accessToken: data.access_token, expiresIn: 3600 };
  } catch {
    return null;
  }
};

/** Ad accounts that have at least one pixel, from a `me/adaccounts` answer. */
export const parseAdAccounts = (data: unknown): MetaAccount[] =>
  records(isRecord(data) ? data.data : null).flatMap((account) => {
    const nested = isRecord(account.adspixels) ? account.adspixels.data : null;
    const pixels = records(nested).flatMap((pixel) => {
      const id = String(pixel.id ?? "");
      return /^\d+$/.test(id) ? [{ id, name: String(pixel.name || id) }] : [];
    });
    const id = String(account.id ?? "");
    return id && pixels.length > 0
      ? [{ id, name: String(account.name || id), pixels }]
      : [];
  });

export const listMetaAccounts = async (
  accessToken: string,
): Promise<ApiResult<MetaAccount[]>> => {
  try {
    const response = await fetch(
      `${GRAPH}/me/adaccounts?fields=name,adspixels{id,name}&limit=100`,
      {
        headers: { authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      },
    );
    const data: unknown = await response.json();
    if (!response.ok) {
      const code =
        isRecord(data) && isRecord(data.error) ? data.error.code : null;
      // 190 is Meta's "invalid or expired token".
      return code === 190
        ? { status: "expired" }
        : {
            status: "error",
            message:
              "Meta odmítla přístup. Zkontrolujte, že má aplikace produkt „Marketing API“ a vy v ní roli správce.",
          };
    }
    return { status: "ok", data: parseAdAccounts(data) };
  } catch {
    return { status: "error", message: "Meta není dostupná." };
  }
};
