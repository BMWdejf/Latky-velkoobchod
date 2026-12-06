import { apiBaseUrl } from "@/lib/internal-api";

export const dynamic = "force-dynamic";

/** Product photos under our own domain: `/images/<name>.jpg`, served by apps/api. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  const source = await fetch(
    `${apiBaseUrl()}/images/${encodeURIComponent(file)}`,
    { cache: "no-store" },
  ).catch(() => null);

  if (!source?.ok) {
    return new Response(null, { status: source?.status ?? 502 });
  }

  const headers = new Headers();
  for (const name of [
    "content-type",
    "content-disposition",
    "cache-control",
    "x-content-type-options",
    "content-security-policy",
  ]) {
    const value = source.headers.get(name);
    if (value) {
      headers.set(name, value);
    }
  }
  return new Response(source.body, { status: 200, headers });
}
