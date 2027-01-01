import { expect, test } from "@playwright/test";
import { CHEAPEST_FABRIC } from "./support/catalog";
import { addFromSearch, signInAs, summaryValue } from "./support/shop";

const SUBMIT = /Odeslat velkoobchodní objednávku/;

test.describe("Order", () => {
  test("is sent from the cart and kept in the account", async ({ page }) => {
    const email = await signInAs(page, "approved");
    await addFromSearch(page, CHEAPEST_FABRIC.name);
    await page.goto("/kosik");

    await test.step("sends the chosen delivery, payment and note", async () => {
      await page.getByRole("radio", { name: /Osobní odběr/ }).click();
      await expect(page).toHaveURL(/doprava=OSOBNE/);
      await page.getByRole("radio", { name: "Dobírka" }).click();
      await expect(page).toHaveURL(/platba=DOBIRKA/);
      await expect(page.getByRole("radio", { name: "Dobírka" })).toBeChecked();
      await page.getByLabel("Poznámka k objednávce").fill("Zavolat předem");
      await page.getByRole("button", { name: SUBMIT }).click();
    });

    // `?nova=1` counts the purchase once; the page then takes it off the address.
    await expect(page).toHaveURL(/\/objednavky\/VO-\d{4}-\d{4,}$/);
    const main = page.getByRole("main");
    const number = /VO-\d{4}-\d{4,}/.exec(page.url())?.[0] ?? "";

    await test.step("confirms the order", async () => {
      await expect(
        main.getByRole("heading", { name: `#${number}` }),
      ).toBeVisible();
      await expect(main).toContainText(`Potvrzení jsme poslali na ${email}.`);
      await expect(main).toContainText(CHEAPEST_FABRIC.name);
      await expect(summaryValue(page, "Doprava: Osobní odběr")).toHaveText(
        "Zdarma",
      );
      await expect(summaryValue(page, "Platba")).toHaveText("Dobírka");
      await expect(summaryValue(page, "Poznámka")).toHaveText("Zavolat předem");
      await expect(summaryValue(page, "Celkem s DPH")).toHaveText("121 Kč");
    });

    await test.step("empties the cart", async () => {
      await page.goto("/kosik");
      await expect(page.getByText("Váš košík je prázdný.")).toBeVisible();
    });

    await test.step("lists the order in the account", async () => {
      await page.goto("/ucet");
      await main.getByRole("link", { name: `#${number}` }).click();
      await expect(page).toHaveURL(new RegExp(`/objednavky/${number}$`));
    });
  });

  test("is refused when the cart was emptied in another tab", async ({
    page,
    context,
  }) => {
    await signInAs(page, "approved");
    await addFromSearch(page, CHEAPEST_FABRIC.name);
    await page.goto("/kosik");

    const otherTab = await context.newPage();
    await otherTab.goto("/kosik");
    await otherTab.getByRole("button", { name: "Odebrat" }).click();
    await expect(otherTab.getByText("Váš košík je prázdný.")).toBeVisible();

    await page.getByRole("button", { name: SUBMIT }).click();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "Košík je prázdný.",
    );
  });

  test("of another customer cannot be opened", async ({ page, browser }) => {
    await signInAs(page, "approved");
    await addFromSearch(page, CHEAPEST_FABRIC.name);
    await page.goto("/kosik");
    await page.getByRole("button", { name: SUBMIT }).click();
    await expect(page).toHaveURL(/\/objednavky\/VO-/);

    const stranger = await browser.newContext();
    const strangerPage = await stranger.newPage();
    await signInAs(strangerPage, "approved");
    const response = await strangerPage.goto(page.url());

    expect(response?.status()).toBe(404);
    await stranger.close();
  });
});
