import { Injectable, type NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { redactUrl, serializeBody } from "./log-redact";
import { RequestLogService } from "./request-log.service";

/** Paths nobody wants in the log: health probes and the log viewer itself. */
const SKIPPED = [/^\/$/, /^\/health/, /^\/admin\/logs/];

/** Writes every request the API handles, with its body and the response, to the traffic log. */
@Injectable()
export class RequestLogMiddleware implements NestMiddleware {
  constructor(private readonly logs: RequestLogService) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const path = req.originalUrl.split("?")[0] ?? "";
    if (SKIPPED.some((pattern) => pattern.test(path))) {
      next();
      return;
    }

    const startedAt = performance.now();
    let responseBody: unknown;

    const originalSend = res.send.bind(res);
    res.send = ((body?: unknown) => {
      responseBody = body;
      return originalSend(body as never);
    }) as Response["send"];

    res.on("finish", () => {
      void this.logs.record({
        direction: "in",
        method: req.method,
        url: redactUrl(req.originalUrl),
        status: res.statusCode,
        durationMs: performance.now() - startedAt,
        requestBody: serializeBody(req.body),
        responseBody: serializeBody(responseBody),
        ip: req.ip ?? null,
        error: null,
      });
    });

    next();
  }
}
