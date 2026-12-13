import {
  Body,
  Controller,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { AdminGuard } from "../admin/admin.guard";
import { SettingsService } from "../settings/settings.service";
import { clientIp } from "./client-ip";
import { effectiveInquiryConfig } from "./inquiry-settings";
import { RateLimiter } from "./rate-limiter";
import { verifyTurnstile } from "./turnstile";

/** At most 30 sign-ins and password reset requests per IP address in 10 minutes. */
const limiter = new RateLimiter(30, 10 * 60 * 1000);

/**
 * Captcha check for forms that the web server handles itself (sign-in,
 * forgotten password). Called by our own web server only.
 */
@Controller("captcha")
@UseGuards(AdminGuard)
export class CaptchaController {
  constructor(private readonly settings: SettingsService) {}

  /**
   * Passes when the captcha is switched off. Unlike the other forms it is on
   * only with both keys set: a secret without a site key shows no widget and
   * would lock every customer out of their account.
   */
  @Post("verify")
  @HttpCode(HttpStatus.OK)
  async verify(
    @Body() body: unknown,
    @Req() request: Request,
  ): Promise<{ ok: true }> {
    const ip = clientIp(request);
    if (!limiter.allow(ip ?? "unknown")) {
      throw new HttpException(
        "Too many attempts",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const { turnstileSiteKey, turnstileSecretKey } = effectiveInquiryConfig(
      (await this.settings.get()).inquiry,
    );
    if (!turnstileSiteKey || !turnstileSecretKey) {
      return { ok: true };
    }

    const token = (body as { token?: unknown } | null)?.token;
    if (
      typeof token !== "string" ||
      token.length > 2048 ||
      !(await verifyTurnstile(token, turnstileSecretKey, ip))
    ) {
      throw new HttpException("Captcha failed", HttpStatus.FORBIDDEN);
    }
    return { ok: true };
  }
}
