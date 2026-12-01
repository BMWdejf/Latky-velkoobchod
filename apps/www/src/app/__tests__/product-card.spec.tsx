import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Product } from "@/lib/products";

const addToCartAction = jest.fn();
jest.mock("../kosik/actions", () => ({
  addToCartAction: (...args: unknown[]) => addToCartAction(...args),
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
  hasVariants: false,
  fromPrice: null,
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

    expect(
      screen.getByRole("button", { name: "Přidat do objednávky" }),
    ).toBeEnabled();
  });

  it("tells a customer who cannot order yet why", () => {
    render(<ProductCard product={product} />);

    expect(screen.getByText(/po schválení účtu/)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Přidat do objednávky" }),
    ).toBeNull();
  });

  it("has no quantity stepper on the card", () => {
    render(<ProductCard product={product} canOrder />);

    expect(
      screen.queryByRole("button", { name: /Zvýšit množství/ }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Snížit množství/ }),
    ).toBeNull();
  });

  it("adds one piece of a product without variants to the cart", async () => {
    addToCartAction.mockResolvedValue({ status: "ok" });
    render(<ProductCard product={product} canOrder />);

    fireEvent.click(
      screen.getByRole("button", { name: "Přidat do objednávky" }),
    );

    await waitFor(() => expect(addToCartAction).toHaveBeenCalled());
    expect(addToCartAction).toHaveBeenCalledWith([
      { productId: "10", quantity: 1, step: 1 },
    ]);
    expect(await screen.findByText(/Přidáno do košíku/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Zobrazit košík" })).toBeVisible();
  });

  it("shows why the product could not be added", async () => {
    addToCartAction.mockResolvedValue({
      status: "error",
      message: "Tento produkt už není v nabídce.",
    });
    render(<ProductCard product={product} canOrder />);

    fireEvent.click(
      screen.getByRole("button", { name: "Přidat do objednávky" }),
    );

    expect(
      await screen.findByText("Tento produkt už není v nabídce."),
    ).toBeVisible();
  });
});

describe("ProductCard with variants", () => {
  const set = { ...product, hasVariants: true };

  it("offers to choose a variant on the detail page instead of adding", () => {
    render(<ProductCard product={set} canOrder />);

    const link = screen.getByRole("link", { name: "Vybrat variantu" });
    expect(link.getAttribute("href")).toBe("/teplakovina-horcicova");
    expect(
      screen.queryByRole("button", { name: "Přidat do objednávky" }),
    ).toBeNull();
  });

  it("shows a visitor who is not signed in only the notice, no button", () => {
    render(
      <ProductCard
        product={{
          ...set,
          unitPrice: null,
          stock: null,
          stockStatus: null,
          fromPrice: null,
        }}
      />,
    );

    expect(screen.getByRole("link", { name: "přihlášení" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Vybrat variantu" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Přidat do objednávky" }),
    ).toBeNull();
  });

  it("still offers to choose a variant to a customer waiting for approval", () => {
    render(<ProductCard product={{ ...set, fromPrice: 450 }} />);

    expect(screen.getByRole("link", { name: "Vybrat variantu" })).toBeVisible();
  });

  it("keeps the product reachable for a visitor who is not signed in through its name", () => {
    render(
      <ProductCard
        product={{
          ...set,
          unitPrice: null,
          stock: null,
          stockStatus: null,
          fromPrice: null,
        }}
      />,
    );

    const link = screen.getByRole("link", { name: product.name });
    expect(link.getAttribute("href")).toBe("/teplakovina-horcicova");
  });

  it("shows the lowest price of the variants as 'od … Kč / ks bez DPH'", () => {
    const { container } = render(
      <ProductCard
        product={{ ...set, unitPrice: 900, fromPrice: 450 }}
        canOrder
      />,
    );

    expect(container.textContent).toMatch(/od\s450\sKč\s\/\sks bez DPH/);
    // Never the price of the set itself.
    expect(container.textContent).not.toMatch(/900/);
  });

  it("shows the price of a normal product as it is, without 'od'", () => {
    const { container } = render(<ProductCard product={product} canOrder />);

    expect(container.textContent).toMatch(/185\sKč\s\/\sm bez DPH/);
    expect(container.textContent).not.toMatch(/\bod\s/);
  });

  it("shows no price to a visitor who is not signed in, also not the lowest one", () => {
    const { container } = render(
      <ProductCard
        product={{
          ...set,
          unitPrice: null,
          stock: null,
          stockStatus: null,
          fromPrice: null,
        }}
      />,
    );

    expect(container.textContent).not.toMatch(/Kč|\bod\s\d/);
  });

  it("does not add the set itself to the cart", () => {
    render(<ProductCard product={set} canOrder />);

    expect(addToCartAction).not.toHaveBeenCalled();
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
