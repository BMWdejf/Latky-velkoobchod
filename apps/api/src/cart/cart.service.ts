import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { Pool } from "pg";
import { DATABASE_POOL } from "../database/database.module";
import { ProductsService } from "../products/products.service";
import { SettingsService } from "../settings/settings.service";
import {
  type CartChoice,
  type CartRow,
  type CartView,
  priceCart,
  vatRateFor,
} from "./cart-pricing";

/** The cart of an approved customer, kept in Postgres (`cart_items`): one row per product. */
@Injectable()
export class CartService {
  private schemaReady: Promise<void> | null = null;

  constructor(
    @Inject(DATABASE_POOL) private readonly pool: Pool,
    private readonly products: ProductsService,
    private readonly settings: SettingsService,
  ) {}

  private async rows(customerId: string): Promise<CartRow[]> {
    await this.ensureSchema();
    const result = await this.pool.query<{
      product_id: string;
      quantity: number;
      step: number;
    }>(
      `SELECT product_id, quantity, step FROM cart_items
        WHERE customer_id = $1::bigint ORDER BY created_at, product_id`,
      [customerId],
    );
    return result.rows.map((row) => ({
      productId: row.product_id,
      quantity: row.quantity,
      step: row.step,
    }));
  }

  /** The cart priced from the price list. `customer` decides the VAT rate. */
  async view(
    customerId: string,
    customer: { countryCode: string; vatId: string | null },
    choice: CartChoice = {},
    /** `fresh`: an order is priced from current data only. */
    options: { fresh?: boolean } = {},
  ): Promise<CartView> {
    const rows = await this.rows(customerId);
    const products = await this.products.cartProducts(
      rows.map((row) => row.productId),
      { fresh: options.fresh },
    );
    const { checkout } = await this.settings.get();
    return priceCart(rows, products, vatRateFor(customer), checkout, choice);
  }

  /** Number of lines, for the badge in the header. */
  async count(customerId: string): Promise<number> {
    await this.ensureSchema();
    const result = await this.pool.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM cart_items WHERE customer_id = $1::bigint",
      [customerId],
    );
    return Number(result.rows[0]?.count ?? 0);
  }

  /** Adds to the quantity already in the cart (a product is one line). */
  async add(
    customerId: string,
    productId: string,
    quantity: number,
    step: number,
  ): Promise<void> {
    await this.ensureSchema();
    await this.pool.query(
      `INSERT INTO cart_items (customer_id, product_id, quantity, step)
       VALUES ($1::bigint, $2, $3, $4)
       ON CONFLICT (customer_id, product_id)
       DO UPDATE SET quantity = LEAST(cart_items.quantity + EXCLUDED.quantity, $5),
                     step = EXCLUDED.step, updated_at = now()`,
      [customerId, productId, quantity, step, 100_000],
    );
  }

  /** Sets the quantity of a line that is already in the cart. */
  async setQuantity(
    customerId: string,
    productId: string,
    quantity: number,
  ): Promise<void> {
    await this.ensureSchema();
    await this.pool.query(
      `UPDATE cart_items SET quantity = $3, updated_at = now()
        WHERE customer_id = $1::bigint AND product_id = $2`,
      [customerId, productId, quantity],
    );
  }

  async remove(customerId: string, productId: string): Promise<void> {
    await this.ensureSchema();
    await this.pool.query(
      "DELETE FROM cart_items WHERE customer_id = $1::bigint AND product_id = $2",
      [customerId, productId],
    );
  }

  async clear(customerId: string): Promise<void> {
    await this.ensureSchema();
    await this.pool.query(
      "DELETE FROM cart_items WHERE customer_id = $1::bigint",
      [customerId],
    );
  }

  private ensureSchema(): Promise<void> {
    if (!process.env.DATABASE_URL) {
      throw new ServiceUnavailableException("Database is not configured");
    }

    this.schemaReady ??= this.pool
      .query(
        `CREATE TABLE IF NOT EXISTS cart_items (
           customer_id bigint NOT NULL,
           product_id text NOT NULL,
           quantity integer NOT NULL CHECK (quantity > 0),
           step integer NOT NULL DEFAULT 1 CHECK (step > 0),
           created_at timestamptz NOT NULL DEFAULT now(),
           updated_at timestamptz NOT NULL DEFAULT now(),
           PRIMARY KEY (customer_id, product_id)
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
