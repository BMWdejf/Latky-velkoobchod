import { Injectable } from "@nestjs/common";
import { FlexibeeClient } from "../flexibee/flexibee.client";

/** Flexibee evidences with the forms of transport and of payment. */
export const SHIPPING_FORMS_ENTITY = "forma-dopravy";
export const PAYMENT_FORMS_ENTITY = "forma-uhrady";
export const ORDER_TYPES_ENTITY = "typ-objednavky-prijate";

export type FlexibeeForm = { code: string; name: string };

export type FlexibeeForms = {
  shipping: FlexibeeForm[];
  payment: FlexibeeForm[];
  /** Document types of a received order. */
  orderTypes: FlexibeeForm[];
};

/** The forms of transport and payment kept in Flexibee, for the admin to choose from. */
@Injectable()
export class FlexibeeFormsService {
  constructor(private readonly flexibee: FlexibeeClient) {}

  private async read(entity: string): Promise<FlexibeeForm[]> {
    const rows = await this.flexibee.list(entity, {
      detail: "custom:id,kod,nazev",
      limit: "0",
    });
    return rows
      .map((row) => ({
        code: String(row.kod ?? "").trim(),
        name: String(row.nazev ?? "").trim(),
      }))
      .filter((form) => form.code !== "")
      .sort((a, b) => a.name.localeCompare(b.name, "cs-CZ"));
  }

  async list(): Promise<FlexibeeForms> {
    const [shipping, payment, orderTypes] = await Promise.all([
      this.read(SHIPPING_FORMS_ENTITY),
      this.read(PAYMENT_FORMS_ENTITY),
      this.read(ORDER_TYPES_ENTITY),
    ]);
    return { shipping, payment, orderTypes };
  }
}
