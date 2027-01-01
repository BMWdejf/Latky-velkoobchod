import { expect, test } from "@playwright/test";
import { CHEAPEST_FABRIC, KNIT_FABRIC, ROLL_FABRIC } from "./support/catalog";
import { productCard, signInAs } from "./support/shop";

test.describe("Search", () => {
  test("finds products from the header, also without diacritics", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/");
    await expect(page.locator("#katalog")).toHaveCount(1);
    const header = page.locator("header").first();
    if (isMobile) {
      await header.getByRole("button", { name: "Hledat" }).click();
    }
    const field = header.getByRole("searchbox", {
      name: "Hledat podle názvu, SKU nebo EAN",
    });
    await field.fill("uplet");
    await field.press("Enter");

    await expect(page).toHaveURL(/\/hledat\?q=uplet$/);
    await expect(
      page.getByRole("heading", { name: "Výsledky vyhledávání pro „uplet“" }),
    ).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(productCard(page, KNIT_FABRIC.name)).toBeVisible();
  });

  test("narrows the results with a filter and cancels it", async ({ page }) => {
    await page.goto("/hledat?q=teplakovina");
    const filters = page.getByRole("complementary", { name: "Filtry" });
    await expect(page.getByText("Nalezeno 7 položek")).toBeVisible();

    await filters.getByRole("link", { name: "320 g/m²" }).click();
    await expect(page).toHaveURL(/gsm=320/);
    await expect(page.getByText("Nalezeno 2 položek")).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(2);
    await expect(productCard(page, CHEAPEST_FABRIC.name)).toHaveCount(0);

    await filters.getByRole("link", { name: "Zrušit filtry" }).click();
    await expect(page).not.toHaveURL(/gsm=/);
    await expect(page.getByText("Nalezeno 7 položek")).toBeVisible();
  });

  test("splits the results into pages", async ({ page }) => {
    await page.goto("/hledat?q=teplakovina");
    await expect(page.getByRole("article")).toHaveCount(6);

    const pagination = page.getByRole("navigation", { name: "Stránkování" });
    await pagination.getByRole("link", { name: "Další" }).click();

    await expect(page).toHaveURL(/strana=2/);
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(pagination.getByText("Zobrazeno 7–7 z 7")).toBeVisible();
  });

  test("says when nothing was found", async ({ page }) => {
    await page.goto("/hledat?q=neexistuje");

    await expect(
      page.getByRole("heading", { name: "Nic jsme nenašli" }),
    ).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);
  });

  test("offers no prices, price sorting or ordering to an anonymous visitor", async ({
    page,
  }) => {
    await page.goto("/hledat?q=teplakovina");
    const card = productCard(page, ROLL_FABRIC.name);

    await expect(card).toContainText("Ceny a skladovou dostupnost uvidíte po");
    await expect(card).not.toContainText("Kč");
    await expect(card.getByRole("button")).toHaveCount(0);
    await expect(
      page.getByLabel("Řadit:").getByRole("option", { name: /Cena/ }),
    ).toHaveCount(0);
  });

  test("sorts by price for an approved customer", async ({ page }) => {
    await signInAs(page, "approved");
    await page.goto("/hledat?q=teplakovina");
    await expect(page.getByRole("article").first()).toContainText(
      ROLL_FABRIC.name,
    );

    await page.getByLabel("Řadit:").selectOption("price_asc");
    await page.getByRole("button", { name: "Použít" }).click();

    await expect(page).toHaveURL(/sort=price_asc/);
    const first = page.getByRole("article").first();
    await expect(first).toContainText(CHEAPEST_FABRIC.name);
    await expect(first).toContainText("100 Kč / m bez DPH");
  });
});
