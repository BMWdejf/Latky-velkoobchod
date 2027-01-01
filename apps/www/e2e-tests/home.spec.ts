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

  test("opens a main category from the menu and then a subcategory", async ({
    page,
  }) => {
    await page.goto("/prihlaseni");
    const menu = page.getByRole("navigation", { name: "Hlavní navigace" });
    await expect(menu.getByRole("link")).toHaveText([
      "Vše v katalogu",
      "Látky",
    ]);
    await menu.getByRole("link", { name: "Látky" }).click();

    await expect(page).toHaveURL(/\/latky$/);
    await expect(page).toHaveTitle("Látky | Látky Velkoobchod");
    await expect(
      page.getByRole("heading", { name: "Látky", level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByText("Zobrazeno 8 výsledků", { exact: true }),
    ).toBeVisible();

    await page
      .getByRole("navigation", { name: "Podkategorie" })
      .getByRole("link", { name: SWEATSHIRT_FABRICS.label })
      .click();

    await expect(page).toHaveURL(/\/latky\/teplakoviny$/);
    await expect(
      page.getByRole("heading", { name: SWEATSHIRT_FABRICS.label, level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByText("Zobrazeno 7 výsledků", { exact: true }),
    ).toBeVisible();

    // Paging stays on the page of the category.
    await page.getByRole("link", { name: "Další" }).click();
    await expect(page).toHaveURL(/\/latky\/teplakoviny\?strana=2$/);
    await expect(page.getByRole("article")).toHaveCount(1);
  });

  test("opens a category from the catalog and returns to the main one", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("#katalog")).toHaveCount(1);
    await page
      .getByRole("navigation", { name: "Kategorie katalogu" })
      .getByRole("link", { name: "Úplety" })
      .click();

    await expect(page).toHaveURL(/\/latky\/uplety$/);
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(productCard(page, KNIT_FABRIC.name)).toBeVisible();

    await page
      .getByRole("navigation", { name: "Drobečková navigace" })
      .getByRole("link", { name: "Látky" })
      .click();
    await expect(page).toHaveURL(/\/latky$/);
  });

  test("leads old category links to the new address", async ({ page }) => {
    await page.goto("/hledat?category=latky-teplakoviny&sort=name_asc");
    await expect(page).toHaveURL(/\/latky\/teplakoviny\?sort=name_asc$/);

    await page.goto("/latky/neexistuje");
    await expect(
      page.getByRole("heading", { name: SWEATSHIRT_FABRICS.label }),
    ).toHaveCount(0);
    await expect(page.getByText("404")).toBeVisible();
  });
});
