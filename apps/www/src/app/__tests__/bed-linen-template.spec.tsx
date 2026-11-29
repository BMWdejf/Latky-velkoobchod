import { render } from "@testing-library/react";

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
});
