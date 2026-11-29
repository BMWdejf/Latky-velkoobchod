jest.mock("next/cache", () => ({ revalidatePath: () => undefined }));
jest.mock("@/lib/internal-api", () => ({
  internalHeaders: async () => ({ "x-admin-token": "t" }),
}));
let customerId: string | null = "7";
jest.mock("@/lib/cart", () => ({
  getApprovedCustomerId: async () => customerId,
  cartUrl: (id: string, path = "") =>
    `http://api.test/customers/${id}/cart${path}`,
}));

import {
  addToCartAction,
  removeFromCartAction,
  setCartQuantityAction,
} from "../kosik/actions";

const reply = (status: number) => ({ ok: status < 300, status });
const fetchMock = jest.fn();

beforeEach(() => {
  customerId = "7";
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("addToCartAction", () => {
  it("is only for an approved customer", async () => {
    customerId = null;
    const result = await addToCartAction([
      { productId: "10", quantity: 5, step: 5 },
    ]);
    expect(result.status).toBe("error");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends each product to the cart of the customer, without any price", async () => {
    fetchMock.mockResolvedValue(reply(200));
    const result = await addToCartAction([
      { productId: "10", quantity: 20, step: 10 },
      { productId: "46", quantity: 5, step: 5 },
    ]);
    expect(result).toEqual({ status: "ok" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("http://api.test/customers/7/cart/items");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({
      productId: "10",
      quantity: 20,
      step: 10,
    });
  });

  it.each([
    [{ productId: "10", quantity: 0, step: 1 }],
    [{ productId: "10", quantity: 1.5, step: 1 }],
    [{ productId: "10", quantity: 5, step: 0 }],
    [{ productId: "x'; --", quantity: 5, step: 1 }],
    [{ productId: "10", quantity: 1_000_000, step: 1 }],
  ])("rejects %p before calling the API", async (item) => {
    const result = await addToCartAction([item]);
    expect(result.status).toBe("error");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says when the product is no longer offered", async () => {
    fetchMock.mockResolvedValue(reply(404));
    const result = await addToCartAction([
      { productId: "10", quantity: 5, step: 5 },
    ]);
    expect(result).toMatchObject({ status: "error" });
  });
});

describe("setCartQuantityAction and removeFromCartAction", () => {
  it("changes and removes a line of the cart", async () => {
    fetchMock.mockResolvedValue(reply(200));
    expect(await setCartQuantityAction("10", 30)).toEqual({ status: "ok" });
    expect(await removeFromCartAction("10")).toEqual({ status: "ok" });
    expect(fetchMock.mock.calls.map((c) => `${c[1].method} ${c[0]}`)).toEqual([
      "PUT http://api.test/customers/7/cart/items/10",
      "DELETE http://api.test/customers/7/cart/items/10",
    ]);
  });

  it("validates the quantity and the product id", async () => {
    expect((await setCartQuantityAction("10", 0)).status).toBe("error");
    expect((await setCartQuantityAction("abc", 5)).status).toBe("error");
    expect((await removeFromCartAction("../x")).status).toBe("error");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
