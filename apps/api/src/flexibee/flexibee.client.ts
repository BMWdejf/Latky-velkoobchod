import {
  BadGatewayException,
  Inject,
  Injectable,
  Logger,
  Optional,
} from "@nestjs/common";
import { serializeBody } from "../traffic/log-redact";
import { RequestLogService } from "../traffic/request-log.service";
import { type FlexibeeConfig, loadFlexibeeConfig } from "./flexibee.config";

const REQUEST_TIMEOUT_MS = 5_000;
/** A whole evidence (`limit: "0"`, e.g. the price list) takes Flexibee longer. */
export const BULK_TIMEOUT_MS = 20_000;
const USER_AGENT = "loci-api/0.1.4";

type FlexibeeRow = Record<string, unknown>;

const entityName = (entity: string): string => entity.split("/")[0] ?? entity;

type FlexibeeResponse = {
  winstrom?: Record<string, unknown>;
};

/**
 * Minimal read-only client for the Flexibee REST API.
 * @see https://www.flexibee.eu/api/dokumentace/
 */
@Injectable()
export class FlexibeeClient {
  private readonly logger = new Logger(FlexibeeClient.name);

  constructor(
    @Optional()
    @Inject(RequestLogService)
    private readonly traffic?: RequestLogService,
  ) {}

  /** Records one call to Flexibee in the admin traffic log. */
  private track(
    method: string,
    url: URL,
    startedAt: number,
    outcome: {
      status: number | null;
      requestBody?: unknown;
      responseBody?: unknown;
      error?: string;
    },
  ): void {
    void this.traffic?.record({
      direction: "out",
      method,
      // Credentials are in the header, but the company path is enough to show.
      url: `${url.origin}${url.pathname}${url.search}`,
      status: outcome.status,
      durationMs: performance.now() - startedAt,
      requestBody: serializeBody(outcome.requestBody),
      responseBody: serializeBody(outcome.responseBody),
      ip: null,
      error: outcome.error ?? null,
    });
  }

  async list(
    entity: string,
    query: Record<string, string>,
    config: FlexibeeConfig = loadFlexibeeConfig(),
  ): Promise<FlexibeeRow[]> {
    const url = this.buildUrl(entity, query, config);
    const credentials = Buffer.from(
      `${config.user}:${config.password}`,
    ).toString("base64");

    const startedAt = performance.now();
    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          Accept: "application/json",
          Authorization: `Basic ${credentials}`,
          // The public Flexibee demo rejects Node's default `node` User-Agent with 403.
          "User-Agent": USER_AGENT,
        },
        signal: AbortSignal.timeout(
          query.limit === "0" ? BULK_TIMEOUT_MS : REQUEST_TIMEOUT_MS,
        ),
      });
    } catch (error) {
      this.logger.error(`Flexibee unreachable: ${String(error)}`);
      this.track("GET", url, startedAt, {
        status: null,
        error: String(error),
      });
      throw new BadGatewayException("Flexibee is unreachable");
    }

    if (!response.ok) {
      this.logger.error(`Flexibee responded with HTTP ${response.status}`);
      this.track("GET", url, startedAt, {
        status: response.status,
        error: `HTTP ${response.status}`,
      });
      throw new BadGatewayException("Flexibee returned an error");
    }

    const body = (await response.json()) as FlexibeeResponse;
    // Filtered paths such as `cenik/(id=1)` are answered under the bare entity name.
    const rows = body.winstrom?.[entityName(entity)];
    const result = Array.isArray(rows) ? (rows as FlexibeeRow[]) : [];
    // Price lists are large: the log keeps only the row count.
    this.track("GET", url, startedAt, {
      status: response.status,
      responseBody: { rows: result.length },
    });

    return result;
  }

  /**
   * Creates one record (`PUT /c/{company}/{entity}.json`) and returns its id.
   * Fails with 502 when Flexibee refuses it, so the caller can stop and
   * leave its own state untouched.
   * @see https://www.flexibee.eu/api/dokumentace/ref/zapis/
   */
  async create(
    entity: string,
    record: Record<string, unknown>,
    config: FlexibeeConfig = loadFlexibeeConfig(),
  ): Promise<string> {
    const url = this.buildUrl(entity, {}, config);
    const credentials = Buffer.from(
      `${config.user}:${config.password}`,
    ).toString("base64");

    const startedAt = performance.now();
    const payload = { winstrom: { "@version": "1.0", [entity]: [record] } };
    let response: Response;
    try {
      response = await fetch(url, {
        method: "PUT",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Basic ${credentials}`,
          "User-Agent": USER_AGENT,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      this.logger.error(`Flexibee unreachable: ${String(error)}`);
      this.track("PUT", url, startedAt, {
        status: null,
        requestBody: payload,
        error: String(error),
      });
      throw new BadGatewayException("Flexibee is unreachable");
    }

    const body = (await response.json().catch(() => null)) as {
      winstrom?: { success?: string; results?: Array<{ id?: unknown }> };
    } | null;
    const id = body?.winstrom?.results?.[0]?.id;
    const accepted = response.ok && body?.winstrom?.success === "true" && !!id;
    this.track("PUT", url, startedAt, {
      status: response.status,
      requestBody: payload,
      responseBody: body,
      error: accepted ? undefined : "Flexibee did not accept the record",
    });
    if (!response.ok || body?.winstrom?.success !== "true" || !id) {
      this.logger.error(
        `Flexibee refused the record (HTTP ${response.status})`,
      );
      throw new BadGatewayException("Flexibee did not accept the record");
    }
    return String(id);
  }

  private buildUrl(
    entity: string,
    query: Record<string, string>,
    config: FlexibeeConfig,
  ): URL {
    const base = config.url.replace(/\/+$/, "");
    const url = new URL(
      `${base}/c/${encodeURIComponent(config.company)}/${entity}.json`,
    );

    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, value);
    }

    return url;
  }
}
