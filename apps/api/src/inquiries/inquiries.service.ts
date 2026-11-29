import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { Pool } from "pg";
import { DATABASE_POOL } from "../database/database.module";
import type { InquiryInput } from "./inquiry";

export type StoredInquiry = {
  id: string;
  createdAt: string;
  productId: string;
  productSlug: string;
  productName: string;
  kind: string;
  name: string;
  phone: string;
  email: string;
  message: string;
};

/** Customer inquiries from the product detail, stored in Postgres (`product_inquiries`). */
@Injectable()
export class InquiriesService {
  private schemaReady: Promise<void> | null = null;

  constructor(@Inject(DATABASE_POOL) private readonly pool: Pool) {}

  async create(
    inquiry: InquiryInput,
    product: { id: string; name: string },
    ip: string | null,
  ): Promise<string> {
    await this.ensureSchema();
    const result = await this.pool.query<{ id: string }>(
      `INSERT INTO product_inquiries
         (product_id, product_slug, product_name, kind, name, phone, email, message, ip)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id::text`,
      [
        product.id,
        inquiry.productSlug,
        product.name,
        inquiry.kind,
        inquiry.name,
        inquiry.phone,
        inquiry.email,
        inquiry.message,
        ip,
      ],
    );
    return result.rows[0]?.id ?? "";
  }

  /** Newest first, for the admin. */
  async list(limit = 100): Promise<StoredInquiry[]> {
    await this.ensureSchema();
    const result = await this.pool.query<{
      id: string;
      created_at: Date;
      product_id: string;
      product_slug: string;
      product_name: string;
      kind: string;
      name: string;
      phone: string;
      email: string;
      message: string;
    }>(
      `SELECT id::text, created_at, product_id, product_slug, product_name, kind,
              name, phone, email, message
         FROM product_inquiries ORDER BY created_at DESC LIMIT $1`,
      [Math.min(Math.max(limit, 1), 500)],
    );
    return result.rows.map((row) => ({
      id: row.id,
      createdAt: row.created_at.toISOString(),
      productId: row.product_id,
      productSlug: row.product_slug,
      productName: row.product_name,
      kind: row.kind,
      name: row.name,
      phone: row.phone,
      email: row.email,
      message: row.message,
    }));
  }

  private ensureSchema(): Promise<void> {
    if (!process.env.DATABASE_URL) {
      throw new ServiceUnavailableException("Database is not configured");
    }

    this.schemaReady ??= this.pool
      .query(
        `CREATE TABLE IF NOT EXISTS product_inquiries (
           id bigserial PRIMARY KEY,
           created_at timestamptz NOT NULL DEFAULT now(),
           product_id text NOT NULL,
           product_slug text NOT NULL,
           product_name text NOT NULL,
           kind text NOT NULL,
           name text NOT NULL,
           phone text NOT NULL,
           email text NOT NULL,
           message text NOT NULL,
           ip text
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
