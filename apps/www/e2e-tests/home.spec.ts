import { expect, test } from "@playwright/test";
import { KNIT_FABRIC, SWEATSHIRT_FABRICS } from "./support/catalog";
import { productCard } from "./support/shop";

test.describe("Home Page", () => {
  test("renders the header, hero, value propositions and footer", async ({
    page,
  }) => {
    await page.goto("/");

    // While the page streams, the DOM holds a Suspense fallback next to the
    // hidden content that will replace it. Wait until only one of each is left.
    await expect(page.locator("#katalog")).toHaveCount(1);
    await expect(page.locator("footer")).toHaveCount(1);

    await test.step("renders header and hero", async () => {
      await expect(page.locator("header")).toBeVisible();
      await expect(
        page.getByRole("heading", {
          name: "Velkoobchodní dodávky prémiových textilií & ložního prádla",
        }),
      ).toBeVisible();
    });

    await test.step("renders value propositions and catalog", async () => {
      await expect(
        page.getByRole("region", { name: "Výhody pro velkoobchod" }),
      ).toBeVisible();
      await expect(page.locator("#katalog")).toBeVisible();
    });

    await test.step("renders footer", async () => {
      await expect(page.locator("footer")).toBeVisible();
    });
  });

  test("shows the product catalog or an error state", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#katalog")).toHaveCount(1);

    const catalog = page.locator("#katalog");
    const cards = catalog.getByRole("article");
    const status = catalog.getByRole("status");

    await expect(cards.first().or(status)).toBeVisible();
  });

  test("opens a category from the main menu, also from another page", async ({
    page,
  }) => {
    await page.goto("/prihlaseni");
    await page
      .getByRole("navigation", { name: "Hlavní navigace" })
      .getByRole("link", { name: SWEATSHIRT_FABRICS.label })
      .click();

    await expect(page).toHaveURL(/\/hledat\?category=latky-teplakoviny$/);
    await expect(
      page.getByRole("heading", { name: SWEATSHIRT_FABRICS.label, level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByText("Nalezeno 7 položek", { exact: true }),
    ).toBeVisible();
  });

  test("opens a category from the catalog and returns to all products", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("#katalog")).toHaveCount(1);
    await page
      .getByRole("navigation", { name: "Kategorie katalogu" })
      .getByRole("link", { name: "Úplety" })
      .click();

    await expect(page).toHaveURL(/\/hledat\?category=latky-uplety$/);
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(productCard(page, KNIT_FABRIC.name)).toBeVisible();

    await page
      .getByRole("navigation", { name: "Kategorie", exact: true })
      .getByRole("link", { name: "Všechny výsledky (8)" })
      .click();
    await expect(page.getByText("Nalezeno 8 položek")).toBeVisible();
  });
});
