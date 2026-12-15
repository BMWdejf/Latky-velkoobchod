import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Put,
  Query,
  UseGuards,
} from "@nestjs/common";
import { CatalogCache } from "../catalog-cache/catalog-cache";
import { parseCheckoutSettings } from "../checkout/checkout-settings";
import {
  type FlexibeeForms,
  FlexibeeFormsService,
} from "../checkout/flexibee-forms.service";
import {
  InquiriesService,
  type StoredInquiry,
} from "../inquiries/inquiries.service";
import {
  effectiveInquiryConfig,
  type InquirySettingsView,
  mergeInquirySettings,
  toInquiryView,
} from "../inquiries/inquiry-settings";
import {
  listResendDomains,
  type ResendDomains,
} from "../inquiries/resend-domains";
import { parseRules } from "../products/product-rules";
import { parseProductTemplates } from "../products/product-templates";
import {
  ADMIN_PRODUCT_FILTERS,
  type AdminProductFilter,
  type AdminProductPage,
  type GroupOption,
  ProductsService,
  type ProductsSummary,
} from "../products/products.service";
import {
  SearchLogService,
  type SearchOverview,
} from "../products/search-log.service";
import { loadEncryptionKey } from "../settings/secret-box";
import {
  type AppSettings,
  SettingsService,
} from "../settings/settings.service";
import {
  type LogDirection,
  type LogPage,
  RequestLogService,
} from "../traffic/request-log.service";
import {
  type Warehouse,
  WarehousesService,
} from "../warehouses/warehouses.service";
import { AdminGuard } from "./admin.guard";

export type AdminOverview = ProductsSummary & {
  warehouseName: string | null;
  flexibeeOk: boolean;
  databaseOk: boolean;
};

export type UpdateSettingsBody = {
  warehouseId: string | null;
  rules?: unknown;
  productTemplates?: unknown;
  inquiry?: unknown;
  checkout?: unknown;
};

/** Settings as the admin sees them: the inquiry secrets are replaced by "is it set". */
export type AdminSettings = Omit<AppSettings, "inquiry"> & {
  inquiry: InquirySettingsView;
};

const toAdminSettings = (settings: AppSettings): AdminSettings => ({
  ...settings,
  inquiry: toInquiryView(settings.inquiry, loadEncryptionKey() !== null),
});

@Controller("admin")
@UseGuards(AdminGuard)
export class AdminController {
  constructor(
    private readonly settings: SettingsService,
    private readonly warehouses: WarehousesService,
    private readonly products: ProductsService,
    private readonly inquiries: InquiriesService,
    private readonly forms: FlexibeeFormsService,
    private readonly searchLog: SearchLogService,
    private readonly logs: RequestLogService,
    private readonly cache: CatalogCache,
  ) {}

  /** Forms of transport and payment from Flexibee, for the checkout settings. */
  @Get("flexibee-forms")
  listFlexibeeForms(): Promise<FlexibeeForms> {
    return this.forms.list();
  }

  @Get("warehouses")
  listWarehouses(): Promise<Warehouse[]> {
    return this.warehouses.list();
  }

  /** "Refresh data": the next read of the catalogue goes to Flexibee again. */
  @Post("cache/refresh")
  refreshCache(): { refreshed: true } {
    this.cache.invalidate();
    return { refreshed: true };
  }

  /** Data for the admin overview. Each external service is checked on its own. */
  @Get("overview")
  async overview(): Promise<AdminOverview> {
    const [summary, warehouseCheck, databaseOk] = await Promise.all([
      this.products.summary(),
      this.warehouses.list().then(
        (list) => ({ list, ok: true }),
        () => ({ list: null, ok: false }),
      ),
      this.settings.get().then(
        () => true,
        () => false,
      ),
    ]);
    const selected = warehouseCheck.list?.find(
      (warehouse) => warehouse.id === summary.warehouseId,
    );

    return {
      ...summary,
      warehouseName: selected ? `${selected.code} – ${selected.name}` : null,
      flexibeeOk: warehouseCheck.ok,
      databaseOk,
    };
  }

  /** Product list for the admin Products page, with search, filters and paging. */
  @Get("products")
  listProducts(
    @Query() query: Record<string, unknown>,
  ): Promise<AdminProductPage> {
    return this.products.adminList(parseProductQuery(query));
  }

  /** Sender domains offered in the e-mail settings. */
  @Get("email-domains")
  async listEmailDomains(): Promise<ResendDomains> {
    const { inquiry } = await this.settings.get();
    return listResendDomains(effectiveInquiryConfig(inquiry).resendApiKey);
  }

  @Get("settings")
  async getSettings(): Promise<AdminSettings> {
    return toAdminSettings(await this.settings.get());
  }

  @Put("settings")
  async updateSettings(
    @Body() body: UpdateSettingsBody,
  ): Promise<AdminSettings> {
    const updated = await this.settings.update({
      warehouseId: parseWarehouseId(body),
      rules: parseRules(body?.rules),
      // Only changed when sent, so the other admin forms keep these parts.
      ...(body?.productTemplates !== undefined
        ? { productTemplates: parseProductTemplates(body.productTemplates) }
        : {}),
      ...(body?.checkout !== undefined
        ? { checkout: parseCheckoutSettings(body.checkout) }
        : {}),
      ...(body?.inquiry !== undefined
        ? {
            inquiry: mergeInquirySettings(
              (await this.settings.get()).inquiry,
              body.inquiry,
            ),
          }
        : {}),
    });
    return toAdminSettings(updated);
  }

  /** Customer inquiries from the product detail, newest first. */
  @Get("inquiries")
  listInquiries(): Promise<StoredInquiry[]> {
    return this.inquiries.list();
  }

  /** What visitors searched for: top queries and the latest searches with the customer. */
  @Get("searches")
  searches(@Query("days") days?: string): Promise<SearchOverview> {
    return this.searchLog.overview(Number(days) || 30);
  }

  /** Traffic log: requests the API received and calls it made to Flexibee. */
  @Get("logs")
  listLogs(@Query() query: Record<string, unknown>): Promise<LogPage> {
    return this.logs.list(parseLogQuery(query));
  }

  /** Goods groups present in the price list, for the template settings. */
  @Get("product-groups")
  listGroups(): Promise<GroupOption[]> {
    return this.products.groups();
  }
}

const parseWarehouseId = (body: unknown): string | null => {
  const value = (body as Partial<UpdateSettingsBody> | undefined)?.warehouseId;

  if (value === null) {
    return null;
  }
  if (typeof value !== "string" || !/^\d{1,18}$/.test(value.trim())) {
    throw new BadRequestException(
      "warehouseId must be a numeric Flexibee id or null",
    );
  }

  return value.trim();
};

const MAX_QUERY_LENGTH = 100;

/** Validates the query string of `GET /admin/products`. Unknown keys are ignored. */
export const parseProductQuery = (query: Record<string, unknown>) => {
  const text = (name: string): string | undefined => {
    const value = query[name];
    if (value === undefined || value === "") {
      return undefined;
    }
    if (typeof value !== "string" || value.length > MAX_QUERY_LENGTH) {
      throw new BadRequestException(`${name} must be a short string`);
    }
    return value.trim();
  };
  const integer = (
    name: string,
    min: number,
    max: number,
  ): number | undefined => {
    const raw = text(name);
    if (raw === undefined) {
      return undefined;
    }
    if (!/^\d+$/.test(raw)) {
      throw new BadRequestException(`${name} must be a whole number`);
    }
    return Math.min(Math.max(Number(raw), min), max);
  };
  const filter = text("filter") ?? "all";
  if (!(ADMIN_PRODUCT_FILTERS as readonly string[]).includes(filter)) {
    throw new BadRequestException(
      `filter must be one of: ${ADMIN_PRODUCT_FILTERS.join(", ")}`,
    );
  }

  return {
    q: text("q"),
    filter: filter as AdminProductFilter,
    group: text("group"),
    limit: integer("limit", 1, 100),
    start: integer("start", 0, Number.MAX_SAFE_INTEGER),
  };
};

/** Validates the query string of `GET /admin/logs`. Unknown keys are ignored. */
export const parseLogQuery = (query: Record<string, unknown>) => {
  const text = (name: string): string | undefined => {
    const value = query[name];
    if (value === undefined || value === "") {
      return undefined;
    }
    if (typeof value !== "string" || value.length > MAX_QUERY_LENGTH) {
      throw new BadRequestException(`${name} must be a short string`);
    }
    return value.trim();
  };
  const direction = text("direction");
  if (direction !== undefined && direction !== "in" && direction !== "out") {
    throw new BadRequestException("direction must be in or out");
  }
  const outcome = text("outcome");
  if (outcome !== undefined && outcome !== "ok" && outcome !== "error") {
    throw new BadRequestException("outcome must be ok or error");
  }
  const limit = text("limit");
  if (limit !== undefined && !/^\d+$/.test(limit)) {
    throw new BadRequestException("limit must be a whole number");
  }
  const before = text("before");
  if (before !== undefined && !/^\d+$/.test(before)) {
    throw new BadRequestException("before must be a whole number");
  }

  return {
    direction: direction as LogDirection | undefined,
    outcome: outcome as "ok" | "error" | undefined,
    q: text("q"),
    limit: limit === undefined ? undefined : Number(limit),
    before,
  };
};
