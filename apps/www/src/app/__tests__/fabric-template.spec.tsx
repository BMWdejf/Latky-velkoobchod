import { fireEvent, render, screen, waitFor } from "@testing-library/react";

// sanitize-html ships ES modules that jest does not transform; the description is not under test.
jest.mock("@/lib/product-description", () => ({
  sanitizeDescription: (html: string) => html,
}));

import type { ProductDetail } from "@/lib/products";

const addToCartAction = jest.fn();
jest.mock("../kosik/actions", () => ({
  addToCartAction: (...args: unknown[]) => addToCartAction(...args),
}));

import { FabricTemplate } from "../_product-templates/fabric-template";
import { tierRanges } from "../_product-templates/fabric-tiers";

const product: ProductDetail = {
  id: "1",
  sku: "LAT-1",
  name: "Len pratý",
  unitPrice: 185,
  currency: "CZK",
  unit: "m",
  stock: 420,
  stockStatus: "in_stock",
  minOrder: 10,
  width: "145 cm",
  weight: "170 g/m²",
  composition: "100 % len",
  imageUrl: null,
  notice: null,
  slug: "len-praty",
  hasVariants: false,
  fromPrice: null,
  ean: "8591234567890",
  template: "fabric",
  description: null,
  shortDescription: null,
  imageUrls: [],
  labels: [],
  usps: [],
  details: [],
  categoryPath: [],
  turnstileSiteKey: null,
  setItems: [],
  tiers: [
    { from: 50, price: 170 },
    { from: 100, price: 155 },
  ],
  viewer: "approved",
};

describe("tierRanges", () => {
  it("builds ranges with the saving against the base price", () => {
    expect(tierRanges(185, product.tiers, "m", 10)).toEqual([
      { label: "10–49 m", price: 185, discount: 0 },
      { label: "50–99 m", price: 170, discount: 8 },
      { label: "100+ m", price: 155, discount: 16 },
    ]);
  });
});

describe("FabricTemplate", () => {
  beforeEach(() => addToCartAction.mockReset());

  it("shows parameters, identity and quantity discounts to an approved customer", () => {
    const { container } = render(<FabricTemplate product={product} />);
    expect(container.textContent).toContain("100 % len");
    expect(container.textContent).toContain("EAN: 8591234567890");
    expect(screen.getByText("Množstevní slevy")).toBeTruthy();
    expect(container.textContent).toContain("100+ m");
  });

  it("hides prices, stock and discounts from an anonymous visitor", () => {
    const { container } = render(
      <FabricTemplate
        product={{
          ...product,
          unitPrice: null,
          stock: null,
          stockStatus: null,
          tiers: [],
          viewer: "anonymous",
        }}
      />,
    );
    expect(screen.queryByText("Množstevní slevy")).toBeNull();
    expect(container.textContent).not.toMatch(/Skladem|Kč/);
  });

  it("adds the chosen quantity in steps of the minimum order", async () => {
    addToCartAction.mockResolvedValue({ status: "ok" });
    render(<FabricTemplate product={product} />);
    fireEvent.click(screen.getByLabelText("Přidat Len pratý"));
    fireEvent.click(screen.getByLabelText("Přidat Len pratý"));
    fireEvent.click(
      screen.getByRole("button", { name: /Přidat do objednávky \(20 m/ }),
    );
    await waitFor(() =>
      expect(addToCartAction).toHaveBeenCalledWith([
        { productId: "1", quantity: 20, step: 10 },
      ]),
    );
  });

  it("cannot order while the account is pending", () => {
    render(<FabricTemplate product={{ ...product, viewer: "pending" }} />);
    expect(screen.queryByLabelText("Přidat Len pratý")).toBeNull();
    expect(screen.getByText(/po schválení účtu/)).toBeTruthy();
  });
});
