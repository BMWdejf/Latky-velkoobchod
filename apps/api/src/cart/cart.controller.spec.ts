import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import type { CustomersService } from "../customers/customers.service";
import type {
  CartProduct,
  ProductsService,
} from "../products/products.service";
import { CartController } from "./cart.controller";
import type { CartService } from "./cart.service";

const product: CartProduct = {
  id: "10",
  slug: "teplakovina",
  sku: "TEP-010",
  name: "Teplákovina",
  unit: "m",
  imageUrl: null,
  unitPrice: 185,
  tiers: [],
};

// Plain functions: the jest config resets the implementation of jest.fn() mocks.
const setup = (approved: boolean) => {
  const added: unknown[][] = [];
  const cart = {
    add: async (...args: unknown[]) => {
      added.push(args);
    },
    view: async () => ({ items: [] }),
    count: async () => 2,
    setQuantity: async () => undefined,
    remove: async () => undefined,
    clear: async () => undefined,
  };
  const customers = {
    findApproved: async (id: string) =>
      approved && id === "1"
        ? { id: "1", countryCode: "CZ", vatId: null }
        : null,
  };
  const products = {
    cartProducts: async (ids: string[]) =>
      new Map(ids.filter((id) => id === "10").map((id) => [id, product])),
  };
  const controller = new CartController(
    cart as unknown as CartService,
    customers as unknown as CustomersService,
    products as unknown as ProductsService,
  );
  return { controller, added };
};

describe("CartController", () => {
  it("is only for an approved customer", async () => {
    const { controller } = setup(false);
    await expect(controller.view("1")).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(controller.count("1")).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      controller.add("1", { productId: "10", quantity: 5 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("rejects an id that is not a number", async () => {
    const { controller } = setup(true);
    await expect(controller.view("1; DROP")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("adds a visible product with a whole quantity", async () => {
    const { controller, added } = setup(true);
    await controller.add("1", { productId: "10", quantity: 20, step: 10 });
    expect(added).toEqual([["1", "10", 20, 10]]);
  });

  it("does not add a product that is not offered on the web", async () => {
    const { controller, added } = setup(true);
    await expect(
      controller.add("1", { productId: "99", quantity: 5 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(added).toHaveLength(0);
  });

  it.each([[0], [-3], [1.5], ["5"], [1_000_000], [null]])(
    "rejects the quantity %p",
    async (quantity) => {
      const { controller, added } = setup(true);
      await expect(
        controller.add("1", { productId: "10", quantity }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(added).toHaveLength(0);
    },
  );

  it("does not take a price from the caller", async () => {
    const { controller, added } = setup(true);
    await controller.add("1", { productId: "10", quantity: 5, unitPrice: 1 });
    expect(added[0]).toEqual(["1", "10", 5, 1]);
  });

  it("rejects a product id that is not a number", async () => {
    const { controller } = setup(true);
    await expect(
      controller.add("1", { productId: "10 OR 1=1", quantity: 5 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(controller.remove("1", "x")).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
