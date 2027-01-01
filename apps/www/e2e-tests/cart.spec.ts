import { expect, test } from "@playwright/test";
import { CHEAPEST_FABRIC, KNIT_FABRIC, ROLL_FABRIC } from "./support/catalog";
import { addFromSearch, signInAs, summaryValue } from "./support/shop";

test.describe("Cart", () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, "approved");
  });

  test("is empty at first", async ({ page }) => {
    await page.goto("/kosik");

    await expect(page.getByText("Váš košík je prázdný.")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Odeslat velkoobchodní objednávku/ }),
    ).toHaveCount(0);
  });

  test("adds a product from the search and counts it in the header", async ({
    page,
  }) => {
    await addFromSearch(page, CHEAPEST_FABRIC.name);
    await expect(page.getByRole("link", { name: "Košík (1)" })).toBeVisible();

    await page.getByRole("link", { name: "Zobrazit košík" }).click();
    await expect(page).toHaveURL(/\/kosik$/);
    await expect(
      page.getByRole("heading", { name: CHEAPEST_FABRIC.name }),
    ).toBeVisible();
    await expect(summaryValue(page, "Cena bez DPH")).toHaveText("100 Kč");
  });

  test("steps by the minimum order and applies the quantity price", async ({
    page,
  }) => {
    await page.goto(`/${ROLL_FABRIC.slug}`);
    const main = page.getByRole("main");
    const more = main.getByRole("button", {
      name: `Přidat ${ROLL_FABRIC.name}`,
    });

    await test.step("orders 40 m on the product page", async () => {
      for (const quantity of [10, 20, 30, 40]) {
        await more.click();
        await expect(main.locator("output")).toHaveText(`${quantity} m`);
      }
      await main
        .getByRole("button", { name: /Přidat do objednávky \(40 m/ })
        .click();
      await expect(main.getByText("Přidáno do košíku.")).toBeVisible();
    });

    await test.step("gets the lower price from 50 m in the cart", async () => {
      await page.goto("/kosik");
      await expect(summaryValue(page, "Cena bez DPH")).toHaveText("8 000 Kč");

      await more.click();
      await expect(summaryValue(page, "Celkem položek")).toHaveText(
        "50 jednotek",
      );
      await expect(summaryValue(page, "Cena bez DPH")).toHaveText("7 500 Kč");
      await expect(main).toContainText("150 Kč/m");
    });
  });

  test("does not go under one step and removes products", async ({ page }) => {
    await addFromSearch(page, CHEAPEST_FABRIC.name);
    await addFromSearch(page, KNIT_FABRIC.name);
    await page.goto("/kosik");
    await expect(summaryValue(page, "Cena bez DPH")).toHaveText("350 Kč");
    await expect(
      page.getByRole("button", { name: `Ubrat ${KNIT_FABRIC.name}` }),
    ).toBeDisabled();

    const line = (name: string) =>
      page
        .getByRole("listitem")
        .filter({ has: page.getByRole("heading", { name }) });
    await line(KNIT_FABRIC.name)
      .getByRole("button", { name: "Odebrat" })
      .click();
    await expect(line(KNIT_FABRIC.name)).toHaveCount(0);
    await expect(summaryValue(page, "Cena bez DPH")).toHaveText("100 Kč");

    await line(CHEAPEST_FABRIC.name)
      .getByRole("button", { name: "Odebrat" })
      .click();
    await expect(page.getByText("Váš košík je prázdný.")).toBeVisible();
  });

  test("adds the chosen delivery to the total", async ({ page }) => {
    await addFromSearch(page, CHEAPEST_FABRIC.name);
    await page.goto("/kosik");
    // (100 + 150) * 1.21
    await expect(summaryValue(page, "Doprava")).toHaveText("150 Kč");
    await expect(summaryValue(page, "Celkem s DPH")).toHaveText("303 Kč");

    await page.getByRole("radio", { name: /Osobní odběr/ }).click();

    await expect(page).toHaveURL(/doprava=OSOBNE/);
    await expect(summaryValue(page, "Doprava")).toHaveText("Zdarma");
    await expect(summaryValue(page, "Celkem s DPH")).toHaveText("121 Kč");
  });
});
