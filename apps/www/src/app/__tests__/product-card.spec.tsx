import { fireEvent, render, screen } from "@testing-library/react";
import type { Product } from "@/lib/products";

jest.mock("../kosik/actions", () => ({
  addToCartAction: jest.fn(),
  setCartQuantityAction: jest.fn(),
  removeFromCartAction: jest.fn(),
}));
import { ProductCard } from "../_components/product-card";

const product: Product = {
  id: "10",
  sku: "TEP-010",
  name: "Teplákovina Hořčicová",
  unitPrice: 185,
  currency: "CZK",
  unit: "m",
  stock: 1240,
  stockStatus: "in_stock",
  minOrder: 10,
  width: "160",
  weight: "240 g/m²",
  composition: "100% Bavlna",
  imageUrl: null,
  notice: null,
  slug: "teplakovina-horcicova",
};

describe("ProductCard", () => {
  it("renders the product details and stock status", () => {
    render(<ProductCard product={product} />);

    expect(screen.getByRole("heading", { name: product.name })).toBeVisible();
    expect(screen.getByText("SKU: TEP-010")).toBeVisible();
    expect(screen.getByText("Skladem (1 240 m)")).toBeVisible();
    expect(screen.getByText("Min. odběr: 10 m")).toBeVisible();
    expect(screen.getByText("Šíře: 160")).toBeVisible();
  });

  it("shows the low-stock label", () => {
    render(
      <ProductCard
        product={{ ...product, stock: 85, stockStatus: "low_stock" }}
      />,
    );

    expect(screen.getByText("Nízký stav (85 m)")).toBeVisible();
  });

  it("shows sold-out state and the restock action", () => {
    render(
      <ProductCard
        product={{ ...product, stock: 0, stockStatus: "out_of_stock" }}
      />,
    );

    expect(screen.getByText("Vyprodáno")).toBeVisible();
  });

  it("lets an approved customer order even sold-out goods (pre-order)", () => {
    render(
      <ProductCard
        product={{ ...product, stock: 0, stockStatus: "out_of_stock" }}
        canOrder
      />,
    );

    expect(screen.getByRole("button", { name: "Do objednávky" })).toBeEnabled();
  });

  it("tells a customer who cannot order yet why", () => {
    render(<ProductCard product={product} />);

    expect(screen.getByText(/po schválení účtu/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Do objednávky" })).toBeNull();
  });

  it("changes the quantity by the minimum order and never goes below it", () => {
    render(<ProductCard product={product} canOrder />);

    const quantity = screen.getByRole("status");
    const decrease = screen.getByRole("button", { name: /Snížit množství/ });

    expect(quantity.textContent).toBe("10 m");
    expect(decrease).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: /Zvýšit množství/ }));
    expect(quantity.textContent).toBe("20 m");

    fireEvent.click(decrease);
    expect(quantity.textContent).toBe("10 m");
    expect(decrease).toBeDisabled();
  });
});

describe("ProductCard photo", () => {
  it("shows the product photo when the product has one", () => {
    render(
      <ProductCard
        product={{
          ...product,
          imageUrl: "https://lh3.googleusercontent.com/d/abc=w600",
        }}
      />,
    );

    const image = screen.getByRole("img", { name: product.name });
    expect(image.getAttribute("src")).toContain(
      "lh3.googleusercontent.com/d/abc",
    );
  });

  it("renders no image without a photo", () => {
    render(<ProductCard product={product} />);

    expect(screen.queryByRole("img")).toBeNull();
  });
});
