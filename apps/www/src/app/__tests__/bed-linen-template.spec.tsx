import { render, screen } from "@testing-library/react";

jest.mock("../_product-templates/inquiry-actions", () => ({
  submitInquiryAction: jest.fn(),
}));

// sanitize-html ships ES modules that jest does not transform; the description is not under test.
jest.mock("@/lib/product-description", () => ({
  sanitizeDescription: (html: string) => html,
}));

import type { ProductDetail } from "@/lib/products";

jest.mock("../kosik/actions", () => ({
  addToCartAction: jest.fn(),
  setCartQuantityAction: jest.fn(),
  removeFromCartAction: jest.fn(),
}));
import { BedLinenTemplate } from "../_product-templates/bed-linen-template";

const product: ProductDetail = {
  id: "1",
  sku: "BAT-1",
  name: "Baterie sprchová",
  unitPrice: null,
  currency: "CZK",
  unit: "ks",
  stock: null,
  stockStatus: null,
  minOrder: null,
  width: null,
  weight: null,
  composition: null,
  imageUrl: null,
  notice: null,
  slug: "baterie-sprchova",
  hasVariants: false,
  fromPrice: null,
  ean: null,
  template: "bed-linen",
  description: null,
  shortDescription: null,
  imageUrls: [],
  labels: [],
  usps: [],
  details: [],
  categoryPath: [],
  turnstileSiteKey: null,
  setItems: [],
  tiers: [],
  viewer: "anonymous",
};

describe("BedLinenTemplate without a set", () => {
  it("never shows invented prices or stock from the design to anyone", () => {
    const { container } = render(<BedLinenTemplate product={product} />);
    expect(container.textContent).not.toMatch(/690 Kč|745 Kč|180 sad|Skladem/);
  });

  it("shows the real price and stock of a signed-in customer", () => {
    const { container } = render(
      <BedLinenTemplate
        product={{
          ...product,
          unitPrice: 1234,
          stock: 7,
          stockStatus: "low_stock",
          viewer: "approved",
        }}
      />,
    );
    expect(container.textContent).toMatch(/1\s234/);
    expect(container.textContent).toMatch(/Nízký stav \(7 ks\)/);
    expect(container.textContent).not.toMatch(/690 Kč|180 sad/);
  });

  it("shows the notice for a visitor who is not signed in in a green block", () => {
    render(<BedLinenTemplate product={product} />);
    const notice = screen.getByText(/Ceny a skladovou dostupnost uvidíte po/);
    expect(notice.className).toContain("bg-[#052920]");
    expect(notice.className).toContain("text-white");
  });
});

describe("BedLinenTemplate of a variant", () => {
  const variant = {
    ...product,
    name: "Prodloužená 140×220 + 70×90 cm",
    slug: "prodlouzena-140-220-70-90-cm",
    setItems: [
      {
        id: "3",
        name: "Prodloužená 140×220 + 70×90 cm",
        unit: "ks",
        stock: null,
        moq: 5,
        unitPrice: null,
        tiers: [],
      },
    ],
  };

  it("shows the configurator with the variant itself and its minimum order", () => {
    const { container } = render(<BedLinenTemplate product={variant} />);
    expect(screen.getByText("Konfigurace rozměrů a kusů")).toBeTruthy();
    expect(container.textContent).toMatch(/Minimální odběr celkem: 5 ks/);
    expect(container.textContent).toMatch(/MOQ: 5 ks/);
    expect(
      screen.getAllByText("Prodloužená 140×220 + 70×90 cm").length,
    ).toBeGreaterThan(0);
  });

  it("shows a visitor who is not signed in the green notice and no price or stock", () => {
    const { container } = render(<BedLinenTemplate product={variant} />);
    const notice = screen.getByText(
      /Ceny, skladovou dostupnost a objednávání uvidíte po/,
    );
    expect(notice.className).toContain("bg-[#052920]");
    expect(container.textContent).not.toMatch(/Kč|Skladem/);
  });

  it("lets an approved customer order the variant", () => {
    const { container } = render(
      <BedLinenTemplate
        product={{
          ...variant,
          viewer: "approved",
          unitPrice: 745,
          stock: 4,
          stockStatus: "low_stock",
          setItems: [
            {
              id: "3",
              name: "Prodloužená 140×220 + 70×90 cm",
              unit: "ks",
              stock: 4,
              moq: 5,
              unitPrice: 745,
              tiers: [],
            },
          ],
        }}
      />,
    );
    expect(
      screen.getByLabelText("Přidat Prodloužená 140×220 + 70×90 cm"),
    ).toBeEnabled();
    expect(container.textContent).toMatch(/745\sKč/);
    expect(container.textContent).toMatch(/Skladem: 4 sad/);
  });
});
