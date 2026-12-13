import { apiBaseUrl, internalHeaders } from "@/lib/internal-api";

/**
 * Passes the choice made in the cookie bar to the API. A route and not a server
 * action: the browser must be able to send it while the page is reloading.
 */
export async function POST(request: Request): Promise<Response> {
  const body = await request.text();
  if (body.length > 500) {
    return new Response(null, { status: 413 });
  }
  try {
    const response = await fetch(`${apiBaseUrl()}/consents`, {
      method: "POST",
      headers: await internalHeaders(),
      body,
      cache: "no-store",
    });
    return new Response(null, { status: response.status });
  } catch {
    return new Response(null, { status: 502 });
  }
}
