import {
  Body,
  Controller,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import { clientIp } from "../inquiries/client-ip";
import { RateLimiter } from "../inquiries/rate-limiter";
import { parseConsentRequest } from "./consent";
import { ConsentService } from "./consent.service";

/** At most 20 choices per IP address in 10 minutes; the address is not stored. */
const limiter = new RateLimiter(20, 10 * 60 * 1000);

@Controller("consents")
export class ConsentController {
  constructor(private readonly consents: ConsentService) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  async create(@Body() body: unknown, @Req() request: Request): Promise<void> {
    const consent = parseConsentRequest(body);
    if (!limiter.allow(clientIp(request) ?? "unknown")) {
      throw new HttpException(
        "Too many requests",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    await this.consents.record(consent);
  }
}
