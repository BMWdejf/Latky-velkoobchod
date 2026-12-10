import { render, screen } from "@testing-library/react";

const redirectCalls: string[] = [];
// The footer is an async server component that loads its texts; it is tested on its own.
jest.mock("../_components/site-footer", () => ({ SiteFooter: () => null }));

jest.mock("next/navigation", () => ({
  redirect: (url: string) => {
    redirectCalls.push(url);
    throw new Error(`REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
jest.mock("next/cache", () => ({ revalidatePath: () => undefined }));
jest.mock("../_components/cart-link", () => ({ CartLink: () => null }));
let customerId: string | null = "7";
jest.mock("@/lib/cart", () => ({
  getApprovedCustomerId: async () => customerId,
}));
jest.mock("@/lib/internal-api", () => ({
  internalHeaders: async () => ({ "x-admin-token": "t" }),
}));
let tier = "approved";
jest.mock("@/lib/viewer", () => ({ getViewerTier: async () => tier }));
let order: unknown = null;
jest.mock("@/lib/orders", () => ({
  ordersUrl: (id: string, path = "") =>
    `http://api.test/customers/${id}/orders${path}`,
  fetchOrder: async () => order,
}));

import { placeOrderAction } from "../kosik/order-actions";
import OrderPage from "../objednavky/[number]/page";

const form = (values: Record<string, string>): FormData => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }
  return data;
};
const idle = { status: "idle" } as const;
const reply = (status: number, body: unknown = {}) => ({
  ok: status < 300,
  status,
  json: async () => body,
});
const fetchMock = jest.fn();

beforeEach(() => {
  customerId = "7";
  tier = "approved";
  redirectCalls.length = 0;
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("placeOrderAction", () => {
  it("is only for an approved customer", async () => {
    customerId = null;
    expect((await placeOrderAction(idle, form({}))).status).toBe("error");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends only the delivery, the payment and the note, then opens the order", async () => {
    fetchMock.mockResolvedValue(reply(201, { number: "VO-2026-0007" }));
    await expect(
      placeOrderAction(
        idle,
        form({
          shipping: "PPL",
          payment: "PREVOD",
          note: " Zavolat ",
          price: "1",
        }),
      ),
    ).rejects.toThrow("REDIRECT /objednavky/VO-2026-0007");

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("http://api.test/customers/7/orders");
    expect(JSON.parse(init.body)).toEqual({
      shipping: "PPL",
      payment: "PREVOD",
      note: "Zavolat",
    });
  });

  it.each([
    [409, { code: "cart_empty" }, /prázdný/],
    [409, { code: "unavailable_items" }, /už není v nabídce/],
    [400, {}, /poznámku/],
    [500, {}, /nepodařilo/],
  ])("explains a refusal with status %p", async (status, body, message) => {
    fetchMock.mockResolvedValue(reply(status, body));
    const result = await placeOrderAction(idle, form({}));
    expect(result.status).toBe("error");
    expect(result.message).toMatch(message);
    expect(redirectCalls).toHaveLength(0);
  });

  it("does not claim success when the API cannot be reached", async () => {
    fetchMock.mockRejectedValue(new Error("down"));
    const result = await placeOrderAction(idle, form({}));
    expect(result.status).toBe("error");
    expect(redirectCalls).toHaveLength(0);
  });
});

describe("OrderPage", () => {
  const stored = {
    id: "7",
    number: "VO-2026-0007",
    createdAt: "2026-11-29T18:00:00.000Z",
    net: 3700,
    shippingNet: 0,
    vat: 777,
    gross: 4477,
    vatRate: 21,
    shippingLabel: "PPL Firemní",
    paymentLabel: "Převodem",
    note: "Zavolat",
    companyName: "Firma",
    contactName: "Eliška",
    email: "nakup@firma.cz",
    phone: "+420",
    deliveryAddress: "Bucharova 1186/16, Praha 5",
    items: [
      {
        productId: "168",
        slug: "teplakovina",
        imageUrl: "https://lh3.googleusercontent.com/d/abc=w200",
        sku: "TEP-010",
        name: "Teplákovina",
        unit: "m",
        quantity: 20,
        unitPrice: 185,
        lineTotal: 3700,
      },
      {
        productId: "999",
        slug: null,
        imageUrl: null,
        sku: "STARY",
        name: "Produkt, který už není na webu",
        unit: "ks",
        quantity: 1,
        unitPrice: 100,
        lineTotal: 100,
      },
    ],
  };
  const params = { params: Promise.resolve({ number: "VO-2026-0007" }) };

  it("shows the order with the items, the delivery and the totals", async () => {
    order = stored;
    const { container } = render(await OrderPage(params));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "#VO-2026-0007",
    );
    // The header menu has a link with the same name, so look in the list of items.
    expect(screen.getByRole("main").textContent).toMatch(/Teplákovina/);
    expect(container.textContent).toMatch(/Doprava: PPL Firemní.*Zdarma/);
    expect(container.textContent).toMatch(/4\s477\sKč/);
    expect(container.textContent).toMatch(/nakup@firma\.cz/);
    expect(screen.getByText("Zavolat")).toBeTruthy();
  });

  it("shows the photo of each product and links its name to the product detail", async () => {
    order = stored;
    render(await OrderPage(params));
    const main = screen.getByRole("main");

    const photo = screen.getByRole("img", { name: "Teplákovina" });
    expect(photo.getAttribute("src")).toContain(
      "lh3.googleusercontent.com/d/abc",
    );

    const link = Array.from(main.querySelectorAll("a")).find(
      (a) => a.textContent === "Teplákovina",
    );
    expect(link?.getAttribute("href")).toBe("/teplakovina");
  });

  it("keeps the name of a product that is gone from the web, without a link or a photo", async () => {
    order = stored;
    render(await OrderPage(params));
    const main = screen.getByRole("main");

    expect(main.textContent).toMatch(/Produkt, který už není na webu/);
    const links = Array.from(main.querySelectorAll("a")).map(
      (a) => a.textContent,
    );
    expect(links).not.toContain("Produkt, který už není na webu");
    expect(
      screen.queryByRole("img", { name: "Produkt, který už není na webu" }),
    ).toBeNull();
  });

  it("tells nothing about an order that is not the customer's", async () => {
    order = null;
    await expect(OrderPage(params)).rejects.toThrow("NOT_FOUND");
  });

  it("sends anybody who is not an approved customer to the sign-in", async () => {
    tier = "pending";
    await expect(OrderPage(params)).rejects.toThrow("REDIRECT /prihlaseni");
  });
});
