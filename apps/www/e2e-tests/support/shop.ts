import { randomUUID } from "node:crypto";
import { expect, type Locator, type Page } from "@playwright/test";
import { backendPort } from "./env";
import { type AccountKind, PASSWORD } from "./fake-backend";

const SESSION_COOKIE = "customer_session";

/** A new account for every test, so tests never share a cart or orders. */
export const newAccount = (kind: AccountKind): string =>
  `${kind}-${randomUUID()}@e2e.test`;

/** The value is stored the way the web reads it back. */
const addSessionCookie = (page: Page, value: string): Promise<void> =>
  page.context().addCookies([
    {
      name: SESSION_COOKIE,
      value,
      url: process.env.E2E_APP_BASE_URL,
      httpOnly: true,
      sameSite: "Lax",
      secure: false,
    },
  ]);

/** Signs in without the form, for tests of something else. Returns the e-mail. */
export const signInAs = async (
  page: Page,
  kind: Exclude<AccountKind, "unverified">,
): Promise<string> => {
  const email = newAccount(kind);
  const response = await fetch(
    `http://127.0.0.1:${backendPort()}/auth/sign-in/email`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: PASSWORD }),
    },
  );
  const session = response.headers.getSetCookie()[0]?.split(";")[0] ?? "";
  await addSessionCookie(page, encodeURIComponent(session));
  return email;
};

/**
 * The production build marks the session cookie `Secure`, and browsers refuse
 * such a cookie from the plain http address used in the tests. This hands the
 * cookie of the sign-in answer to the browser without that flag.
 */
export const keepSessionOverHttp = (page: Page): Promise<void> =>
  page.route("**/prihlaseni", async (route) => {
    if (route.request().method() !== "POST") {
      return route.fallback();
    }
    const response = await route.fetch({ maxRedirects: 0 });
    const session = response
      .headersArray()
      .filter((header) => header.name.toLowerCase() === "set-cookie")
      .map((header) => header.value.split(";")[0] ?? "")
      .find((pair) => pair.startsWith(`${SESSION_COOKIE}=`));
    if (session) {
      await addSessionCookie(page, session.slice(SESSION_COOKIE.length + 1));
    }
    return route.fulfill({ response });
  });

/** The card of a product in the catalogue or the search results. */
export const productCard = (page: Page, name: string): Locator =>
  page.getByRole("article").filter({
    has: page.getByRole("heading", { name, exact: true }),
  });

/** A value of a summary list (`<dt>` label, `<dd>` value) on the cart and order pages. */
export const summaryValue = (page: Page, label: string): Locator =>
  page
    .getByRole("main")
    .locator("dl > div")
    .filter({ has: page.getByText(label, { exact: true }) })
    .locator("dd");

/** Puts one unit of a product in the cart from its card in the search results. */
export const addFromSearch = async (
  page: Page,
  name: string,
): Promise<void> => {
  await page.goto(`/hledat?q=${encodeURIComponent(name)}`);
  const card = productCard(page, name);
  await card.getByRole("button", { name: "Přidat do objednávky" }).click();
  await expect(card.getByRole("status")).toContainText("Přidáno do košíku.");
};
