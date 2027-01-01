import { expect, type Page, test } from "@playwright/test";
import { ROLL_FABRIC } from "./support/catalog";
import { PASSWORD } from "./support/fake-backend";
import {
  keepSessionOverHttp,
  newAccount,
  productCard,
  signInAs,
} from "./support/shop";

const submitSignIn = async (
  page: Page,
  email: string,
  password: string,
): Promise<void> => {
  const form = page.getByRole("main").locator("form");
  await form.getByLabel("E-mail").fill(email);
  await form.getByLabel("Heslo").fill(password);
  await form.getByRole("button", { name: "Přihlásit se" }).click();
};

test.describe("Sign-in", () => {
  test("signs an approved customer in and out", async ({ page }) => {
    await keepSessionOverHttp(page);
    const email = newAccount("approved");
    await page.goto("/prihlaseni");
    await submitSignIn(page, email, PASSWORD);

    await expect(page).toHaveURL(/\/ucet$/);
    const main = page.getByRole("main");
    await expect(
      main.getByRole("heading", { name: "E2E Textil s.r.o." }),
    ).toBeVisible();
    await expect(main).toContainText("Schválený partner");
    await expect(main).toContainText(email);

    await main.getByRole("button", { name: "Odhlásit se" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/ucet");
    await expect(page).toHaveURL(/\/prihlaseni$/);
  });

  test("refuses a wrong password", async ({ page }) => {
    await page.goto("/prihlaseni");
    await submitSignIn(page, newAccount("approved"), "spatne-heslo");

    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "Neplatné přihlašovací údaje.",
    );
    await expect(page).toHaveURL(/\/prihlaseni$/);
  });

  test("asks for the verification of the e-mail first", async ({ page }) => {
    await page.goto("/prihlaseni");
    await submitSignIn(page, newAccount("unverified"), PASSWORD);

    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "E-mail ještě není ověřen.",
    );
  });

  for (const path of ["/ucet", "/kosik", "/objednavky/VO-2026-0001"]) {
    test(`sends an anonymous visitor from ${path} to the sign-in`, async ({
      page,
    }) => {
      await page.goto(path);

      await expect(page).toHaveURL(/\/prihlaseni$/);
      await expect(
        page.getByRole("heading", { name: "Přihlášení do B2B účtu" }),
      ).toBeVisible();
    });
  }

  test("shows prices but no ordering to a customer waiting for approval", async ({
    page,
  }) => {
    await signInAs(page, "pending");

    await page.goto("/ucet");
    await expect(page.getByRole("main")).toContainText("Čeká na schválení");

    await page.goto("/hledat?q=antracit");
    const card = productCard(page, ROLL_FABRIC.name);
    await expect(card).toContainText("200 Kč / m bez DPH");
    await expect(card).toContainText("Objednávat můžete po schválení účtu.");
    await expect(card.getByRole("button")).toHaveCount(0);

    await page.goto("/kosik");
    await expect(page.getByRole("main")).toContainText(
      "Váš účet čeká na schválení.",
    );
  });
});
