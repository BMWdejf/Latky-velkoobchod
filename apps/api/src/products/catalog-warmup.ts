import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from "@nestjs/common";
import { ProductsService } from "./products.service";

export const WARMUP_ATTEMPTS = 3;
export const WARMUP_RETRY_DELAY_MS = 10_000;

/**
 * The catalogue cache is in memory, so it is empty after every start. This
 * fills it right away: visitors do not wait for Flexibee, and one slow answer
 * does not reach them as an error.
 */
@Injectable()
export class CatalogWarmup implements OnApplicationBootstrap {
  private readonly logger = new Logger(CatalogWarmup.name);

  constructor(private readonly products: ProductsService) {}

  /** Not awaited: the server must start even when Flexibee is down. */
  onApplicationBootstrap(): void {
    void this.warmUp();
  }

  async warmUp(): Promise<void> {
    for (let attempt = 1; attempt <= WARMUP_ATTEMPTS; attempt += 1) {
      try {
        // The public list reads the price list, stock, photos and sets.
        await this.products.list();
        return;
      } catch (error) {
        this.logger.warn(
          `Catalogue warm-up ${attempt}/${WARMUP_ATTEMPTS} failed: ${String(error)}`,
        );
        if (attempt < WARMUP_ATTEMPTS) {
          await new Promise((resolve) => {
            setTimeout(resolve, WARMUP_RETRY_DELAY_MS).unref();
          });
        }
      }
    }
  }
}
