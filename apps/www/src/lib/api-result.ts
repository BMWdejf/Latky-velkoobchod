/** Answer of a call to a measuring service on behalf of the signed-in admin. */
export type ApiResult<T> =
  | { status: "ok"; data: T }
  | { status: "expired" }
  | { status: "error"; message: string };

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export const records = (value: unknown): Array<Record<string, unknown>> =>
  Array.isArray(value) ? value.filter(isRecord) : [];
