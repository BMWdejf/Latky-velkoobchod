import { BadGatewayException, ConflictException } from "@nestjs/common";
import type { Pool } from "pg";
import type { FlexibeeClient } from "../flexibee/flexibee.client";
import {
  addressBookRecord,
  CustomersService,
  type StoredCustomer,
} from "./customers.service";

const row = (overrides: Record<string, unknown> = {}) => ({
  id: "1",
  created_at: new Date("2026-11-29T18:25:29Z"),
  approved_at: null,
  status: "pending",
  verification: "verified",
  company_name: "Auto Palace Butovice s.r.o.",
  company_address: "Bucharova 1186/16, Praha 5",
  ico: "25689401",
  vat_id: "CZ25689401",
  country_code: "CZ",
  delivery_address: "",
  contact_name: "Eliška Dvořáková",
  position: "Nákupčí",
  email: "nakup@firma.cz",
  phone: "+420777456123",
  activity: "custom_tailoring",
  annual_volume: "500_2000",
  wants_samples: true,
  flexibee_id: null,
  flexibee_match: "none",
  has_account: true,
  ...overrides,
});

const setup = (customer: Record<string, unknown>, updatedRows = 1) => {
  const updates: unknown[][] = [];
  const pool = {
    query: jest.fn(async (sql: string, params?: unknown[]) => {
      if (sql.startsWith("UPDATE customers SET status")) {
        updates.push(params ?? []);
        return { rows: [], rowCount: updatedRows };
      }
      if (sql.includes("FROM customers WHERE id")) {
        return { rows: [customer], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    }),
  };
  const create = jest.fn();
  const service = new CustomersService(
    pool as unknown as Pool,
    { create } as unknown as FlexibeeClient,
  );
  return { service, create, updates };
};

beforeAll(() => {
  process.env.DATABASE_URL = "postgres://test";
});

describe("CustomersService.approve", () => {
  it("links to the Flexibee company found at registration without creating anything", async () => {
    const { service, create, updates } = setup(
      row({ flexibee_id: "13494", flexibee_match: "email_claimed" }),
    );
    await service.approve("1");
    expect(create).not.toHaveBeenCalled();
    expect(updates[0]).toEqual(["1", "13494"]);
  });

  it("creates the company in Flexibee when it is new and links to it", async () => {
    const { service, create, updates } = setup(row());
    create.mockResolvedValue("777");
    await service.approve("1");
    expect(create).toHaveBeenCalledWith(
      "adresar",
      expect.objectContaining({
        kod: "25689401",
        nazev: "Auto Palace Butovice s.r.o.",
        ic: "25689401",
      }),
    );
    expect(updates[0]).toEqual(["1", "777"]);
  });

  it("stays pending when Flexibee refuses the record", async () => {
    const { service, create, updates } = setup(row());
    create.mockRejectedValue(new BadGatewayException());
    await expect(service.approve("1")).rejects.toBeInstanceOf(
      BadGatewayException,
    );
    expect(updates).toHaveLength(0);
  });

  it("does not decide a registration twice", async () => {
    const { service, create } = setup(row({ status: "approved" }));
    await expect(service.approve("1")).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(create).not.toHaveBeenCalled();
  });

  it("does not approve a customer who has no account", async () => {
    const { service } = setup(row({ has_account: false }));
    await expect(service.approve("1")).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it("loses a race with another admin without a second change", async () => {
    const { service } = setup(row({ flexibee_id: "5" }), 0);
    await expect(service.approve("1")).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});

describe("CustomersService.reject", () => {
  it("rejects a waiting registration only", async () => {
    const { service, updates } = setup(row());
    await service.reject("1");
    expect(updates).toHaveLength(1);
    const { service: decided } = setup(row({ status: "rejected" }));
    await expect(decided.reject("1")).rejects.toBeInstanceOf(ConflictException);
  });
});

describe("addressBookRecord", () => {
  it("uses a generated code when the company has no IČO", () => {
    const record = addressBookRecord({
      id: "9",
      ico: null,
      vatId: "SK2023456789",
      companyName: "Nordic",
      companyAddress: "Bratislava",
      email: "a@b.sk",
      phone: "+421",
      contactName: "X",
      position: "",
    } as unknown as StoredCustomer);
    expect(record).toMatchObject({ kod: "B2B9", dic: "SK2023456789" });
    expect(record).not.toHaveProperty("ic");
  });
});
