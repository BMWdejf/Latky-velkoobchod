import { fireEvent, render, screen, waitFor } from "@testing-library/react";

// The footer is an async server component that loads its texts; it is tested on its own.
jest.mock("../_components/site-footer", () => ({ SiteFooter: () => null }));

jest.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
  usePathname: () => "/kosik",
  useRouter: () => ({ replace: () => undefined }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock("../_components/cart-link", () => ({ CartLink: () => null }));
let tier = "approved";
let cart: unknown = null;
jest.mock("@/lib/viewer", () => ({ getViewerTier: async () => tier }));
jest.mock("@/lib/cart", () => ({ fetchCart: async () => cart }));
jest.mock("../kosik/order-actions", () => ({ placeOrderAction: jest.fn() }));
const setCartQuantityAction = jest.fn();
const removeFromCartAction = jest.fn();
jest.mock("../kosik/actions", () => ({
  setCartQuantityAction: (...args: unknown[]) => setCartQuantityAction(...args),
  removeFromCartAction: (...args: unknown[]) => removeFromCartAction(...args),
}));

import type { CartLine } from "@/lib/cart";
import { CartItem } from "../kosik/cart-item";
import CartPage from "../kosik/page";

const page = { searchParams: Promise.resolve({}) };

const line: CartLine = {
  productId: "10",
  slug: "teplakovina",
  sku: "TEP-010",
  name: "Teplákovina Hořčicová",
  unit: "m",
  imageUrl: null,
  quantity: 20,
  step: 10,
  unitPrice: 185,
  basePrice: 185,
  lineTotal: 3700,
  available: true,
};

const full = {
  items: [
    line,
    {
      ...line,
      productId: "46",
      sku: "POV-046",
      name: "Povlečení Luční květy",
      unit: "ks",
      quantity: 10,
      step: 5,
      unitPrice: 690,
      basePrice: 690,
      lineTotal: 6900,
    },
  ],
  pieces: 30,
  net: 10600,
  shippingNet: 0,
  shippingOptions: [] as unknown[],
  selectedShipping: null as string | null,
  freeShippingFrom: null as number | null,
  freeShippingMissing: null as number | null,
  paymentOptions: [] as unknown[],
  selectedPayment: null as string | null,
  vat: 2226,
  gross: 12826,
  vatRate: 21,
  currency: "CZK",
};

beforeEach(() => {
  tier = "approved";
  cart = full;
  setCartQuantityAction.mockReset();
  removeFromCartAction.mockReset();
});

describe("CartPage", () => {
  it("sends a visitor who is not signed in to the sign-in page", async () => {
    tier = "anonymous";
    await expect(CartPage(page)).rejects.toThrow("REDIRECT /prihlaseni");
  });

  it("tells a customer waiting for approval that the cart opens later", async () => {
    tier = "pending";
    render(await CartPage(page));
    expect(screen.getByText(/čeká na schválení/)).toBeTruthy();
    expect(screen.queryByText("Souhrn objednávky")).toBeNull();
  });

  it("shows an empty cart", async () => {
    cart = { ...full, items: [], pieces: 0, net: 0, vat: 0, gross: 0 };
    render(await CartPage(page));
    expect(screen.getByText("Váš košík je prázdný.")).toBeTruthy();
  });

  it("shows the lines and the recap with VAT", async () => {
    const { container } = render(await CartPage(page));
    expect(screen.getByText("Teplákovina Hořčicová")).toBeTruthy();
    expect(screen.getByText("Povlečení Luční květy")).toBeTruthy();
    expect(screen.getByText("(2 položky)")).toBeTruthy();
    expect(container.textContent).toMatch(/30 jednotek/);
    expect(container.textContent).toMatch(/10\s600\sKč/);
    expect(container.textContent).toMatch(/DPH 21 %/);
    expect(container.textContent).toMatch(/12\s826\sKč/);
    expect(
      screen.getByRole("button", { name: /Odeslat velkoobchodní objednávku/ }),
    ).toBeEnabled();
  });

  it("says delivery is arranged later when the shop offers none", async () => {
    render(await CartPage(page));
    expect(screen.getByText(/upřesníme/)).toBeTruthy();
    expect(screen.queryByText("Doprava")).toBeNull();
  });

  it("shows the offered deliveries, the price of the chosen one and how far free delivery is", async () => {
    cart = {
      ...full,
      shippingNet: 149,
      vat: 2257.29,
      gross: 12906.29,
      shippingOptions: [
        {
          code: "PPL",
          label: "PPL Firemní",
          description: "Do 48 hod.",
          price: 149,
        },
        { code: "OSOBNE", label: "Vlastní odběr", description: "", price: 0 },
      ],
      selectedShipping: "PPL",
      freeShippingFrom: 15000,
      freeShippingMissing: 4400,
      paymentOptions: [
        { code: "PREVOD", label: "Převodem", description: "Faktura" },
      ],
      selectedPayment: "PREVOD",
    };
    const { container } = render(await CartPage(page));
    expect(screen.getByLabelText(/PPL Firemní/)).toBeChecked();
    expect(screen.getByLabelText(/Vlastní odběr/)).not.toBeChecked();
    expect(container.textContent).toMatch(/149\sKč bez DPH/);
    expect(container.textContent).toMatch(
      /Do dopravy zdarma vám chybí 4\s400\sKč/,
    );
    expect(screen.getByLabelText(/Převodem/)).toBeChecked();
    expect(container.textContent).toMatch(/12\s906\sKč/);
  });

  it("shows free delivery in the recap", async () => {
    cart = {
      ...full,
      shippingOptions: [
        { code: "PPL", label: "PPL Firemní", description: "", price: 0 },
      ],
      selectedShipping: "PPL",
      freeShippingFrom: 5000,
    };
    const { container } = render(await CartPage(page));
    expect(container.textContent).toMatch(/Zdarma/);
    expect(container.textContent).toMatch(/Doprava je zdarma od 5\s000\sKč/);
  });

  it("sends the chosen delivery and payment with the order, and offers a note", async () => {
    cart = {
      ...full,
      shippingOptions: [
        { code: "PPL", label: "PPL Firemní", description: "", price: 149 },
      ],
      selectedShipping: "PPL",
      paymentOptions: [{ code: "PREVOD", label: "Převodem", description: "" }],
      selectedPayment: "PREVOD",
    };
    const { container } = render(await CartPage(page));
    const hidden = (name: string) =>
      (
        container.querySelector(
          `input[type="hidden"][name="${name}"]`,
        ) as HTMLInputElement
      ).value;
    expect(hidden("shipping")).toBe("PPL");
    expect(hidden("payment")).toBe("PREVOD");
    expect(screen.getByLabelText(/Poznámka k objednávce/)).toBeTruthy();
  });

  it("names the reverse charge when no VAT is charged", async () => {
    cart = { ...full, vat: 0, gross: 10600, vatRate: 0 };
    const { container } = render(await CartPage(page));
    expect(container.textContent).toMatch(/přenesená daňová povinnost/);
  });
});

describe("CartItem", () => {
  it("changes the quantity by one step", async () => {
    setCartQuantityAction.mockResolvedValue({ status: "ok" });
    render(
      <ul>
        <CartItem line={line} />
      </ul>,
    );
    fireEvent.click(screen.getByLabelText(`Přidat ${line.name}`));
    expect(setCartQuantityAction).toHaveBeenCalledWith("10", 30);

    // The buttons are locked while the change is being saved.
    await waitFor(() =>
      expect(screen.getByLabelText(`Ubrat ${line.name}`)).toBeEnabled(),
    );
    fireEvent.click(screen.getByLabelText(`Ubrat ${line.name}`));
    expect(setCartQuantityAction).toHaveBeenCalledWith("10", 10);
  });

  it("cannot go below one step", () => {
    render(
      <ul>
        <CartItem line={{ ...line, quantity: 10 }} />
      </ul>,
    );
    expect(screen.getByLabelText(`Ubrat ${line.name}`)).toBeDisabled();
  });

  it("removes the line", () => {
    removeFromCartAction.mockResolvedValue({ status: "ok" });
    render(
      <ul>
        <CartItem line={line} />
      </ul>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Odebrat" }));
    expect(removeFromCartAction).toHaveBeenCalledWith("10");
  });

  it("only lets a product that is gone be removed", () => {
    render(
      <ul>
        <CartItem
          line={{
            ...line,
            available: false,
            name: "Produkt už není v nabídce",
          }}
        />
      </ul>,
    );
    expect(screen.queryByLabelText(/Přidat/)).toBeNull();
    expect(screen.getByRole("button", { name: "Odebrat" })).toBeTruthy();
  });
});
