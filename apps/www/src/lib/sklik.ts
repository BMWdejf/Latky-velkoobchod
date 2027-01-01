/**
 * Sklik API Drak (JSON): signs in with the API token of the Sklik account and
 * lists its conversions, so their IDs do not have to be copied by hand.
 * The retargeting ID is not offered by the API. Read-only.
 */
import { type ApiResult, isRecord, records } from "./api-result";

export const SKLIK_SESSION_COOKIE = "sklik_session";

const API = "https://api.sklik.cz/drak/json/v5";

/** `userId` is empty for the signed-in account itself. */
export type SklikAccount = { userId: string; name: string };
export type SklikConversion = { id: string; name: string };

/** Own account and the foreign ones with a working connection. */
export const parseSklikAccounts = (data: unknown): SklikAccount[] => {
  if (!isRecord(data)) {
    return [];
  }
  const own = isRecord(data.user) ? data.user.username : null;
  const foreign = records(data.foreignAccounts).flatMap((account) => {
    const userId = String(account.userId ?? "");
    return /^\d+$/.test(userId) && account.relationStatus === "live"
      ? [{ userId, name: String(account.username || userId) }]
      : [];
  });
  return [{ userId: "", name: String(own || "Můj účet") }, ...foreign];
};

export const parseSklikConversions = (data: unknown): SklikConversion[] =>
  records(isRecord(data) ? data.conversions : null).flatMap((conversion) => {
    const id = String(conversion.id ?? "");
    return /^\d+$/.test(id) && conversion.removed !== true
      ? [{ id, name: String(conversion.name || id) }]
      : [];
  });

const call = async (
  method: string,
  body: unknown,
): Promise<ApiResult<Record<string, unknown>>> => {
  try {
    const response = await fetch(`${API}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const data: unknown = await response.json();
    if (!isRecord(data)) {
      return { status: "error", message: "Sklik neodpověděl." };
    }
    // Sklik puts its own status in the body.
    const status = Number(data.status);
    if (status === 401) {
      return { status: "expired" };
    }
    if (status !== 200 && status !== 206) {
      return {
        status: "error",
        message: `Sklik požadavek odmítl (kód ${status}).`,
      };
    }
    return { status: "ok", data };
  } catch {
    return { status: "error", message: "Sklik není dostupný." };
  }
};

/** Swaps the API token for a short-lived session string. */
export const loginSklik = async (token: string): Promise<ApiResult<string>> => {
  const result = await call("client.loginByToken", token);
  if (result.status !== "ok") {
    return {
      status: "error",
      message: "Sklik token nepřijal. Zkontrolujte, že je zkopírovaný celý.",
    };
  }
  return typeof result.data.session === "string"
    ? { status: "ok", data: result.data.session }
    : { status: "error", message: "Sklik neodpověděl." };
};

export const listSklikAccounts = async (
  session: string,
): Promise<ApiResult<SklikAccount[]>> => {
  const result = await call("client.get", [{ session }]);
  return result.status === "ok"
    ? { status: "ok", data: parseSklikAccounts(result.data) }
    : result;
};

export const listSklikConversions = async (
  session: string,
  userId: string,
): Promise<ApiResult<SklikConversion[]>> => {
  if (userId && !/^\d+$/.test(userId)) {
    return { status: "error", message: "Neplatný účet." };
  }
  const result = await call("conversions.list", [
    { session, ...(userId && { userId: Number(userId) }) },
  ]);
  return result.status === "ok"
    ? { status: "ok", data: parseSklikConversions(result.data) }
    : result;
};
