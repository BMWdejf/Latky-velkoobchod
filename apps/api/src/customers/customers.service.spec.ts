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

const setup = (
  customer: Record<string, unknown>,
  updatedRows = 1,
  account: { email: string; verified: boolean } | null = null,
) => {
  const updates: unknown[][] = [];
  const pool = {
    query: jest.fn(async (sql: string, params?: unknown[]) => {
      if (sql.startsWith("UPDATE customers SET status")) {
        updates.push(params ?? []);
        return { rows: [], rowCount: updatedRows };
      }
      if (sql.includes("neon_auth")) {
        return {
          rows: account ? [{ customer_id: "1", ...account }] : [],
          rowCount: account ? 1 : 0,
        };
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
  const found = { flexibee_id: "13494", flexibee_match: "email_claimed" };
  const verified = { email: "nakup@firma.cz", verified: true };

  it("links on its own only when the match is safe: verified account e-mail equal to the typed one", async () => {
    const { service, create, updates } = setup(row(found), 1, verified);
    await service.approve("1");
    expect(create).not.toHaveBeenCalled();
    expect(updates[0]).toEqual(["1", "13494"]);
  });

  it("asks for a confirmation when the account e-mail is not verified", async () => {
    const { service, create, updates } = setup(row(found), 1, {
      ...verified,
      verified: false,
    });
    await expect(service.approve("1")).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(create).not.toHaveBeenCalled();
    expect(updates).toHaveLength(0);
  });

  it("asks for a confirmation when the account e-mail differs from the typed one", async () => {
    const { service } = setup(row(found), 1, {
      ...verified,
      email: "jiny@firma.cz",
    });
    await expect(service.approve("1")).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it("never links a company found by e-mail only (review) without a confirmation", async () => {
    const { service, updates } = setup(
      row({ flexibee_id: "99", flexibee_match: "review" }),
      1,
      verified,
    );
    await expect(service.approve("1")).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(updates).toHaveLength(0);
  });

  it("links after the admin confirms exactly that Flexibee id", async () => {
    const { service, updates } = setup(
      row({ flexibee_id: "99", flexibee_match: "review" }),
    );
    await service.approve("1", { flexibeeId: "99" });
    expect(updates[0]).toEqual(["1", "99"]);
  });

  it("refuses a confirmation of a different Flexibee id", async () => {
    const { service, updates } = setup(
      row({ flexibee_id: "99", flexibee_match: "review" }),
    );
    await expect(
      service.approve("1", { flexibeeId: "5" }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(updates).toHaveLength(0);
  });

  it("creates a new record when the admin asks for it, even if a company was found", async () => {
    const { service, create, updates } = setup(
      row({ flexibee_id: "99", flexibee_match: "review" }),
    );
    create.mockResolvedValue("800");
    await service.approve("1", { createNew: true });
    expect(updates[0]).toEqual(["1", "800"]);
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
    const { service } = setup(row(), 0);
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
