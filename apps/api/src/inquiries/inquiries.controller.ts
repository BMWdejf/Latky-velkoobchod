import {
  Body,
  Controller,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
  Post,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import { ProductsService } from "../products/products.service";
import { SettingsService } from "../settings/settings.service";
import { InquiriesService } from "./inquiries.service";
import { parseInquiryRequest } from "./inquiry";
import { loadInquiryEmailConfig, sendInquiryEmail } from "./inquiry-email";
import { effectiveInquiryConfig } from "./inquiry-settings";
import { RateLimiter } from "./rate-limiter";
import { verifyTurnstile } from "./turnstile";

/** At most 5 inquiries per IP address in 10 minutes. */
const limiter = new RateLimiter(5, 10 * 60 * 1000);

@Controller("inquiries")
export class InquiriesController {
  private readonly logger = new Logger(InquiriesController.name);

  constructor(
    private readonly products: ProductsService,
    private readonly inquiries: InquiriesService,
    private readonly settings: SettingsService,
  ) {}

  /**
   * Public inquiry form. Spam protection: a hidden field that only robots
   * fill in, a limit per IP address and Cloudflare Turnstile (when
   * a secret key is set). The inquiry is stored first, so a failed
   * e-mail never loses it.
   */
  @Post()
  async create(
    @Body() body: unknown,
    @Req() request: Request,
  ): Promise<{ ok: true }> {
    const { inquiry, honeypot, captchaToken } = parseInquiryRequest(body);

    // A robot filled the hidden field: answer "ok" and drop it.
    if (honeypot !== "") {
      return { ok: true };
    }

    const ip = clientIp(request);
    if (!limiter.allow(ip ?? "unknown")) {
      throw new HttpException(
        "Too many inquiries, try again later",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const config = effectiveInquiryConfig((await this.settings.get()).inquiry);
    const secret = config.turnstileSecretKey;
    if (secret) {
      if (!(await verifyTurnstile(captchaToken, secret, ip))) {
        throw new HttpException("Captcha failed", HttpStatus.FORBIDDEN);
      }
    } else {
      this.logger.warn(
        "TURNSTILE_SECRET_KEY is not set: captcha is not checked",
      );
    }

    const product = await this.products.detail(inquiry.productSlug);
    if (!product) {
      throw new NotFoundException();
    }

    await this.inquiries.create(
      inquiry,
      { id: product.id, name: product.name },
      ip,
    );

    const email = loadInquiryEmailConfig(config);
    if (email) {
      const sent = await sendInquiryEmail(email, inquiry, {
        name: product.name,
        sku: product.sku,
      });
      if (!sent) {
        this.logger.error(
          "Inquiry e-mail was not sent (the inquiry is stored)",
        );
      }
    } else {
      this.logger.warn("E-mail is not configured: the inquiry is only stored");
    }

    return { ok: true };
  }
}

/** First address of `x-forwarded-for` (behind a proxy), else the socket address. */
const clientIp = (request: Request): string | null => {
  const forwarded = request.headers["x-forwarded-for"];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)
    ?.split(",")[0]
    ?.trim();
  return first || request.ip || null;
};
