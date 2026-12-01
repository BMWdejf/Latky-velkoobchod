import {
  Body,
  Controller,
  Logger,
  Get,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { AdminGuard } from "../admin/admin.guard";
import { effectiveInquiryConfig } from "../inquiries/inquiry-settings";
import { SettingsService } from "../settings/settings.service";
import { loadApprovalEmailConfig, sendApprovalEmail } from "./approval-email";
import {
  type ApprovalChoice,
  CustomersService,
  type StoredCustomer,
} from "./customers.service";

/** Registrations of new customers for the admin: list, approve, reject. */
@Controller("admin/customers")
@UseGuards(AdminGuard)
export class CustomersAdminController {
  private readonly logger = new Logger(CustomersAdminController.name);

  constructor(
    private readonly customers: CustomersService,
    private readonly settings: SettingsService,
  ) {}

  @Get()
  list(): Promise<StoredCustomer[]> {
    return this.customers.list();
  }

  /**
   * Approves and links the customer to Flexibee. The body confirms the link
   * when it is not safe on its own: `{ flexibeeId }` or `{ createNew: true }`.
   */
  @Post(":id/approve")
  async approve(
    @Param("id") id: string,
    @Body() body: unknown,
  ): Promise<StoredCustomer & { emailSent: boolean }> {
    const customer = await this.customers.approve(
      validId(id),
      parseChoice(body),
    );
    return { ...customer, emailSent: await this.notifyApproved(customer) };
  }

  /**
   * Tells the customer the account was approved. The approval stands even
   * when this fails (Resend not set up, address refused): the admin is told.
   */
  private async notifyApproved(customer: StoredCustomer): Promise<boolean> {
    const config = loadApprovalEmailConfig(
      effectiveInquiryConfig((await this.settings.get()).inquiry),
    );
    if (!config) {
      this.logger.warn(
        "E-mail is not configured: the approval was not announced",
      );
      return false;
    }
    const site = process.env.PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
    const sent = await sendApprovalEmail(
      config,
      customer.account?.email ?? customer.email,
      customer,
      site ? `${site}/prihlaseni` : null,
    );
    if (!sent) {
      this.logger.error("The approval e-mail was not sent");
    }
    return sent;
  }

  @Post(":id/reject")
  reject(@Param("id") id: string): Promise<StoredCustomer> {
    return this.customers.reject(validId(id));
  }
}

const parseChoice = (body: unknown): ApprovalChoice => {
  const source = (typeof body === "object" && body !== null ? body : {}) as {
    flexibeeId?: unknown;
    createNew?: unknown;
  };
  const flexibeeId =
    typeof source.flexibeeId === "string" &&
    /^\d{1,18}$/.test(source.flexibeeId)
      ? source.flexibeeId
      : undefined;
  return { flexibeeId, createNew: source.createNew === true };
};

const validId = (id: string): string => {
  if (!/^\d{1,18}$/.test(id)) {
    throw new NotFoundException();
  }
  return id;
};
