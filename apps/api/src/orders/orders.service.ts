import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { Pool } from "pg";
import type { CartView } from "../cart/cart-pricing";
import type { CustomerForOrder } from "../customers/customers.service";
import { DATABASE_POOL } from "../database/database.module";

export type FlexibeeStatus = "pending" | "sent" | "failed";

export type OrderItem = {
  productId: string;
  sku: string | null;
  name: string;
  unit: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

export type StoredOrder = {
  id: string;
  number: string;
  customerId: string;
  createdAt: string;
  net: number;
  shippingNet: number;
  vat: number;
  gross: number;
  vatRate: number;
  shippingCode: string | null;
  shippingLabel: string | null;
  paymentCode: string | null;
  paymentLabel: string | null;
  note: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  deliveryAddress: string;
  flexibeeStatus: FlexibeeStatus;
  flexibeeId: string | null;
  flexibeeError: string | null;
  items: OrderItem[];
};

type OrderRow = {
  id: string;
  number: string;
  customer_id: string;
  created_at: Date;
  net: string;
  shipping_net: string;
  vat: string;
  gross: string;
  vat_rate: string;
  shipping_code: string | null;
  shipping_label: string | null;
  payment_code: string | null;
  payment_label: string | null;
  note: string;
  company_name: string;
  contact_name: string;
  email: string;
  phone: string;
  delivery_address: string;
  flexibee_status: FlexibeeStatus;
  flexibee_id: string | null;
  flexibee_error: string | null;
};

const COLUMNS = `id::text, number, customer_id::text, created_at, net, shipping_net, vat,
  gross, vat_rate, shipping_code, shipping_label, payment_code, payment_label, note,
  company_name, contact_name, email, phone, delivery_address, flexibee_status,
  flexibee_id, flexibee_error`;

const toOrder = (row: OrderRow, items: OrderItem[]): StoredOrder => ({
  id: row.id,
  number: row.number,
  customerId: row.customer_id,
  createdAt: row.created_at.toISOString(),
  net: Number(row.net),
  shippingNet: Number(row.shipping_net),
  vat: Number(row.vat),
  gross: Number(row.gross),
  vatRate: Number(row.vat_rate),
  shippingCode: row.shipping_code,
  shippingLabel: row.shipping_label,
  paymentCode: row.payment_code,
  paymentLabel: row.payment_label,
  note: row.note,
  companyName: row.company_name,
  contactName: row.contact_name,
  email: row.email,
  phone: row.phone,
  deliveryAddress: row.delivery_address,
  flexibeeStatus: row.flexibee_status,
  flexibeeId: row.flexibee_id,
  flexibeeError: row.flexibee_error,
  items,
});

/** `VO-2026-0042`: the year and the running number of the order. */
export const orderNumber = (id: string, date: Date): string =>
  `VO-${date.getFullYear()}-${id.padStart(4, "0")}`;

/** Orders of the approved customers, kept in Postgres (`orders`, `order_items`). */
@Injectable()
export class OrdersService {
  private schemaReady: Promise<void> | null = null;

  constructor(@Inject(DATABASE_POOL) private readonly pool: Pool) {}

  /**
   * Stores the order with a snapshot of prices, delivery and the customer,
   * and empties the cart in the same transaction: either the order exists
   * and the cart is gone, or nothing changed.
   */
  async create(input: {
    customer: CustomerForOrder;
    cart: CartView;
    note: string;
    shipping: { code: string; label: string } | null;
    payment: { code: string; label: string } | null;
  }): Promise<StoredOrder> {
    await this.ensureSchema();
    const { customer, cart } = input;
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const inserted = await client.query<{ id: string; created_at: Date }>(
        `INSERT INTO orders
           (customer_id, net, shipping_net, vat, gross, vat_rate, shipping_code,
            shipping_label, payment_code, payment_label, note, company_name,
            contact_name, email, phone, delivery_address, number)
         VALUES ($1::bigint, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
                 $14, $15, $16, gen_random_uuid()::text)
         RETURNING id::text, created_at`,
        [
          customer.id,
          cart.net,
          cart.shippingNet,
          cart.vat,
          cart.gross,
          cart.vatRate,
          input.shipping?.code ?? null,
          input.shipping?.label ?? null,
          input.payment?.code ?? null,
          input.payment?.label ?? null,
          input.note,
          customer.companyName,
          customer.contactName,
          customer.email,
          customer.phone,
          customer.deliveryAddress,
        ],
      );
      const { id, created_at } = inserted.rows[0] as {
        id: string;
        created_at: Date;
      };
      // The number is only known with the id; until then it is a unique placeholder.
      const number = orderNumber(id, created_at);
      await client.query("UPDATE orders SET number = $2 WHERE id = $1::bigint", [
        id,
        number,
      ]);

      let line = 0;
      for (const item of cart.items) {
        line += 1;
        await client.query(
          `INSERT INTO order_items
             (order_id, line, product_id, sku, name, unit, quantity, unit_price, line_total)
           VALUES ($1::bigint, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            id,
            line,
            item.productId,
            item.sku,
            item.name,
            item.unit,
            item.quantity,
            item.unitPrice,
            item.lineTotal,
          ],
        );
      }
      await client.query(
        "DELETE FROM cart_items WHERE customer_id = $1::bigint",
        [customer.id],
      );
      await client.query("COMMIT");
      return this.get(id);
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async find(id: string): Promise<StoredOrder | null> {
    await this.ensureSchema();
    const result = await this.pool.query<OrderRow>(
      `SELECT ${COLUMNS} FROM orders WHERE id = $1::bigint`,
      [id],
    );
    const row = result.rows[0];
    return row ? toOrder(row, await this.items(row.id)) : null;
  }

  async get(id: string): Promise<StoredOrder> {
    const order = await this.find(id);
    if (!order) {
      throw new Error(`Order ${id} was not found`);
    }
    return order;
  }

  /** One order of the customer by its number, or null. */
  async findForCustomer(
    customerId: string,
    number: string,
  ): Promise<StoredOrder | null> {
    await this.ensureSchema();
    const result = await this.pool.query<OrderRow>(
      `SELECT ${COLUMNS} FROM orders WHERE customer_id = $1::bigint AND number = $2`,
      [customerId, number],
    );
    const row = result.rows[0];
    return row ? toOrder(row, await this.items(row.id)) : null;
  }

  /** The newest orders of a customer without their lines, and the turnover of the last six months (without VAT). */
  async listForCustomer(
    customerId: string,
    limit = 20,
  ): Promise<{ orders: StoredOrder[]; turnover6m: number }> {
    await this.ensureSchema();
    const result = await this.pool.query<OrderRow>(
      `SELECT ${COLUMNS} FROM orders WHERE customer_id = $1::bigint
        ORDER BY created_at DESC LIMIT $2`,
      [customerId, Math.min(Math.max(limit, 1), 100)],
    );
    const turnover = await this.pool.query<{ total: string | null }>(
      `SELECT sum(net + shipping_net) AS total FROM orders
        WHERE customer_id = $1::bigint AND created_at > now() - interval '6 months'`,
      [customerId],
    );
    return {
      orders: result.rows.map((row) => toOrder(row, [])),
      turnover6m: Number(turnover.rows[0]?.total ?? 0),
    };
  }

  /** Newest first, for the admin. */
  async listAll(limit = 100): Promise<StoredOrder[]> {
    await this.ensureSchema();
    const result = await this.pool.query<OrderRow>(
      `SELECT ${COLUMNS} FROM orders ORDER BY created_at DESC LIMIT $1`,
      [Math.min(Math.max(limit, 1), 500)],
    );
    return result.rows.map((row) => toOrder(row, []));
  }

  async markSent(id: string, flexibeeId: string): Promise<void> {
    await this.pool.query(
      `UPDATE orders SET flexibee_status = 'sent', flexibee_id = $2,
              flexibee_error = NULL, flexibee_sent_at = now()
        WHERE id = $1::bigint`,
      [id, flexibeeId],
    );
  }

  async markFailed(id: string, message: string): Promise<void> {
    await this.pool.query(
      `UPDATE orders SET flexibee_status = 'failed', flexibee_error = $2
        WHERE id = $1::bigint`,
      [id, message.slice(0, 500)],
    );
  }

  private async items(orderId: string): Promise<OrderItem[]> {
    const result = await this.pool.query<{
      product_id: string;
      sku: string | null;
      name: string;
      unit: string | null;
      quantity: number;
      unit_price: string;
      line_total: string;
    }>(
      `SELECT product_id, sku, name, unit, quantity, unit_price, line_total
         FROM order_items WHERE order_id = $1::bigint ORDER BY line`,
      [orderId],
    );
    return result.rows.map((row) => ({
      productId: row.product_id,
      sku: row.sku,
      name: row.name,
      unit: row.unit,
      quantity: row.quantity,
      unitPrice: Number(row.unit_price),
      lineTotal: Number(row.line_total),
    }));
  }

  private ensureSchema(): Promise<void> {
    if (!process.env.DATABASE_URL) {
      throw new ServiceUnavailableException("Database is not configured");
    }

    this.schemaReady ??= this.pool
      .query(
        `CREATE TABLE IF NOT EXISTS orders (
           id bigserial PRIMARY KEY,
           number text UNIQUE NOT NULL,
           customer_id bigint NOT NULL,
           created_at timestamptz NOT NULL DEFAULT now(),
           net numeric(14,2) NOT NULL,
           shipping_net numeric(14,2) NOT NULL DEFAULT 0,
           vat numeric(14,2) NOT NULL,
           gross numeric(14,2) NOT NULL,
           vat_rate numeric(5,2) NOT NULL,
           shipping_code text,
           shipping_label text,
           payment_code text,
           payment_label text,
           note text NOT NULL DEFAULT '',
           company_name text NOT NULL,
           contact_name text NOT NULL,
           email text NOT NULL,
           phone text NOT NULL,
           delivery_address text NOT NULL,
           flexibee_status text NOT NULL DEFAULT 'pending',
           flexibee_id text,
           flexibee_error text,
           flexibee_sent_at timestamptz
         );
         CREATE INDEX IF NOT EXISTS orders_customer_idx ON orders (customer_id, created_at DESC);
         CREATE TABLE IF NOT EXISTS order_items (
           order_id bigint NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
           line integer NOT NULL,
           product_id text NOT NULL,
           sku text,
           name text NOT NULL,
           unit text,
           quantity integer NOT NULL,
           unit_price numeric(14,2) NOT NULL,
           line_total numeric(14,2) NOT NULL,
           PRIMARY KEY (order_id, line)
         )`,
      )
      .then(() => undefined)
      .catch((error: unknown) => {
        this.schemaReady = null;
        throw error;
      });

    return this.schemaReady;
  }
}
