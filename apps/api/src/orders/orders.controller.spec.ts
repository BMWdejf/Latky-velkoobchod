import { ForbiddenException, NotFoundException } from "@nestjs/common";
import type { CustomersService } from "../customers/customers.service";
import type { OrderSubmissionService } from "./order-submission.service";
import { OrdersController } from "./orders.controller";
import { type OrdersService, type StoredOrder, orderNumber } from "./orders.service";

const order: StoredOrder = {
  id: "7",
  number: "VO-2026-0007",
  customerId: "1",
  createdAt: "2026-11-29T18:00:00.000Z",
  net: 3700,
  shippingNet: 0,
  vat: 777,
  gross: 4477,
  vatRate: 21,
  shippingCode: "PPL",
  shippingLabel: "PPL Firemní",
  paymentCode: "PREVOD",
  paymentLabel: "Převodem",
  note: "",
  companyName: "Firma",
  contactName: "Eliška",
  email: "a@firma.cz",
  phone: "+420",
  deliveryAddress: "Praha",
  flexibeeStatus: "failed",
  flexibeeId: null,
  flexibeeError: "Pro ceníkovou položku neexistuje skladová karta",
  items: [],
};

const setup = (approved: boolean) => {
  const submitted: unknown[] = [];
  const controller = new OrdersController(
    {
      submit: async (_id: string, choice: unknown) => {
        submitted.push(choice);
        return order;
      },
    } as unknown as OrderSubmissionService,
    {
      listForCustomer: async () => ({ orders: [order], turnover6m: 3700 }),
      findForCustomer: async (_id: string, number: string) =>
        number === order.number ? order : null,
    } as unknown as OrdersService,
    {
      findApproved: async (id: string) => (approved && id === "1" ? { id } : null),
    } as unknown as CustomersService,
  );
  return { controller, submitted };
};

describe("OrdersController", () => {
  it("is only for an approved customer", async () => {
    const { controller } = setup(false);
    await expect(controller.list("1")).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.place("1", {})).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("never tells the customer how the write to Flexibee went", async () => {
    const { controller } = setup(true);
    const placed = await controller.place("1", { shipping: "PPL", payment: "PREVOD" });
    expect(placed).not.toHaveProperty("flexibeeStatus");
    expect(placed).not.toHaveProperty("flexibeeError");
    expect(placed).not.toHaveProperty("customerId");
    expect(placed.number).toBe("VO-2026-0007");

    const { orders, turnover6m } = await controller.list("1");
    expect(orders[0]).not.toHaveProperty("flexibeeError");
    expect(turnover6m).toBe(3700);
  });

  it("passes only the delivery, the payment and the note, never a price", async () => {
    const { controller, submitted } = setup(true);
    await controller.place("1", {
      shipping: "PPL",
      payment: "PREVOD",
      note: " Zavolat ",
      unitPrice: 1,
      gross: 1,
    });
    expect(submitted).toEqual([{ shipping: "PPL", payment: "PREVOD", note: "Zavolat" }]);
  });

  it.each([
    [{ note: "x".repeat(501) }],
    [{ shipping: 5 }],
    [{ payment: "p".repeat(41) }],
  ])("rejects the input %p", async (body) => {
    const { controller } = setup(true);
    await expect(controller.place("1", body)).rejects.toThrow();
  });

  it("finds an order by its number and rejects anything else", async () => {
    const { controller } = setup(true);
    expect((await controller.detail("1", "VO-2026-0007")).number).toBe("VO-2026-0007");
    await expect(controller.detail("1", "VO-2026-9999")).rejects.toBeInstanceOf(NotFoundException);
    await expect(controller.detail("1", "1; DROP")).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe("orderNumber", () => {
  it("is the year and the running number", () => {
    expect(orderNumber("42", new Date("2026-11-29T10:00:00"))).toBe("VO-2026-0042");
    expect(orderNumber("12345", new Date("2027-01-02T10:00:00"))).toBe("VO-2027-12345");
  });
});
