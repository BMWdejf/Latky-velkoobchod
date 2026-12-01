import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
  Param,
  Post,
  Req,
  UnprocessableEntityException,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { AdminGuard } from "../admin/admin.guard";
import { clientIp } from "../inquiries/client-ip";
import { effectiveInquiryConfig } from "../inquiries/inquiry-settings";
import { RateLimiter } from "../inquiries/rate-limiter";
import { verifyTurnstile } from "../inquiries/turnstile";
import { SettingsService } from "../settings/settings.service";
import {
  type Company,
  type LookupResult,
  lookupAres,
  lookupVies,
} from "./company-lookup";
import {
  parseCompanyQuery,
  parseRegistrationRequest,
  type RegistrationInput,
} from "./customer";
import {
  type CustomerProfile,
  CustomersService,
  type Verification,
} from "./customers.service";

/** Company checks call public registers, so they are limited per IP address. */
const lookupLimiter = new RateLimiter(30, 10 * 60 * 1000);
const registerLimiter = new RateLimiter(5, 60 * 60 * 1000);

const lookup = (query: {
  mode: string;
  ico: string;
  countryCode: string;
  vatNumber: string;
}): Promise<LookupResult> =>
  query.mode === "cz"
    ? lookupAres(query.ico)
    : lookupVies(query.countryCode, query.vatNumber);

export type VerifyCompanyResponse =
  | {
      status: "ok";
      company: Company;
      /** A registration with this company already exists in our portal. */
      registered: boolean;
      /** The company is in the Flexibee address book (the account will be linked to it). */
      inFlexibee: boolean;
    }
  | { status: "not_found" }
  | { status: "unavailable" };

/**
 * New B2B customers register here. The routes are called by our own web
 * server only (`x-admin-token`), never straight from a browser.
 */
@Controller("customers")
@UseGuards(AdminGuard)
export class CustomersController {
  private readonly logger = new Logger(CustomersController.name);

  constructor(
    private readonly customers: CustomersService,
    private readonly settings: SettingsService,
  ) {}

  /** What the registration page needs: the public captcha key. */
  @Get("config")
  async config(): Promise<{ turnstileSiteKey: string | null }> {
    const { turnstileSiteKey } = effectiveInquiryConfig(
      (await this.settings.get()).inquiry,
    );
    return { turnstileSiteKey: turnstileSiteKey || null };
  }

  /** Looks the company up in ARES or VIES and says whether we already know it. */
  @Post("verify-company")
  async verifyCompany(
    @Body() body: unknown,
    @Req() request: Request,
  ): Promise<VerifyCompanyResponse> {
    const query = parseCompanyQuery(body);
    if (!lookupLimiter.allow(clientIp(request) ?? "unknown")) {
      throw new HttpException("Too many checks", HttpStatus.TOO_MANY_REQUESTS);
    }

    const result = await lookup(query);
    if (result.status !== "ok") {
      return { status: result.status };
    }
    const identity = {
      ico: result.company.ico ?? (query.mode === "cz" ? query.ico : null),
      vatId: result.company.vatId,
      email: null,
    };
    const [registered, flexibee] = await Promise.all([
      this.customers.registered(identity),
      this.customers.matchInFlexibee(identity),
    ]);
    return {
      status: "ok",
      company: result.company,
      registered,
      inFlexibee: flexibee.flexibeeId !== null,
    };
  }

  /**
   * Stores a registration after the company, the duplicates and the captcha
   * were checked. The account itself is created by the web server in Neon
   * Auth and linked afterwards.
   */
  @Post()
  async register(
    @Body() body: unknown,
    @Req() request: Request,
  ): Promise<{ id: string } | { ok: true }> {
    const { registration, honeypot, captchaToken } =
      parseRegistrationRequest(body);
    if (honeypot !== "") {
      return { ok: true };
    }

    const ip = clientIp(request);
    if (!registerLimiter.allow(ip ?? "unknown")) {
      throw new HttpException(
        "Too many registrations, try again later",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const secret = effectiveInquiryConfig(
      (await this.settings.get()).inquiry,
    ).turnstileSecretKey;
    if (secret) {
      if (!(await verifyTurnstile(captchaToken, secret, ip))) {
        throw new HttpException("Captcha failed", HttpStatus.FORBIDDEN);
      }
    } else {
      this.logger.warn(
        "TURNSTILE_SECRET_KEY is not set: captcha is not checked",
      );
    }

    const resolved = await this.resolve(registration);

    const identity = {
      ico: resolved.ico,
      vatId: resolved.vatId,
      email: registration.email,
    };
    // Only our own registrations block: a company known to Flexibee still
    // registers, and a person links the account to it when approving.
    if (await this.customers.registered(identity)) {
      throw new ConflictException({
        code: "exists",
        message: "The company or the e-mail is already registered",
      });
    }
    const flexibee = await this.customers.matchInFlexibee(identity);

    const id = await this.customers.create({
      registration,
      ...resolved,
      flexibee,
      ip,
    });
    return { id };
  }

  /** Status of the customer behind a Neon Auth account (for the account page). */
  @Get("by-auth-user/:authUserId")
  async byAuthUser(
    @Param("authUserId") authUserId: string,
  ): Promise<CustomerProfile> {
    const customer =
      authUserId.length <= 200
        ? await this.customers.findByAuthUser(authUserId)
        : null;
    if (!customer) {
      throw new NotFoundException();
    }
    return customer;
  }

  /** Connects the registration with the Neon Auth account of the customer. */
  @Post(":id/link")
  async link(
    @Param("id") id: string,
    @Body() body: unknown,
  ): Promise<{ ok: true }> {
    const authUserId = (body as { authUserId?: unknown } | null)?.authUserId;
    if (
      !isId(id) ||
      typeof authUserId !== "string" ||
      authUserId.length > 200
    ) {
      throw new NotFoundException();
    }
    if (!(await this.customers.linkAuthUser(id, authUserId))) {
      throw new NotFoundException();
    }
    return { ok: true };
  }

  /** The account could not be created, so the stored registration is dropped. */
  @Delete(":id")
  async remove(@Param("id") id: string): Promise<{ ok: true }> {
    if (!isId(id) || !(await this.customers.removeUnlinked(id))) {
      throw new NotFoundException();
    }
    return { ok: true };
  }

  /**
   * Takes the company from the register. When the register cannot confirm
   * it (EU number rejected or VIES down), the details typed in by the
   * customer are kept for a manual check.
   */
  private async resolve(registration: RegistrationInput): Promise<{
    companyName: string;
    companyAddress: string;
    ico: string | null;
    vatId: string | null;
    verification: Verification;
  }> {
    const result = await lookup(registration);

    if (result.status === "ok") {
      const { company } = result;
      return {
        companyName: company.name,
        companyAddress: company.address,
        ico:
          company.ico ?? (registration.mode === "cz" ? registration.ico : null),
        vatId: company.vatId,
        verification: "verified",
      };
    }

    // Czech companies are always checked in ARES.
    if (registration.mode === "cz") {
      throw new UnprocessableEntityException({
        code:
          result.status === "not_found"
            ? "company_not_found"
            : "register_unavailable",
        message: "The company could not be verified in ARES",
      });
    }
    if (!registration.manual) {
      throw new UnprocessableEntityException({
        code:
          result.status === "not_found"
            ? "vat_invalid"
            : "register_unavailable",
        message:
          "The VAT number could not be verified; send the company details",
      });
    }
    return {
      companyName: registration.manual.name,
      companyAddress: registration.manual.address,
      ico: registration.manual.registrationNumber || null,
      vatId: `${registration.countryCode}${registration.vatNumber}`,
      verification: "pending",
    };
  }
}

const isId = (value: string): boolean => /^\d{1,18}$/.test(value);
