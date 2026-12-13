import { BadRequestException } from "@nestjs/common";
import type { Pool } from "pg";
import { parseConsentRequest } from "./consent";
import { ConsentService } from "./consent.service";
import type { ContentService } from "./content.service";
import { DEFAULT_SITE_CONTENT } from "./default-content";

const consentId = "3f2b9c1e-8d4a-4b6f-9a2c-1d5e7f8a9b0c";

describe("cookie consents", () => {
  const query = jest.fn();
  const service = new ConsentService(
    { query } as unknown as Pool,
    {
      get: () => Promise.resolve(DEFAULT_SITE_CONTENT),
    } as ContentService,
  );
  const databaseUrl = process.env.DATABASE_URL;

  beforeAll(() => {
    process.env.DATABASE_URL = "postgres://test";
  });

  afterAll(() => {
    process.env.DATABASE_URL = databaseUrl;
  });

  beforeEach(() => {
    query.mockResolvedValue({ rows: [] });
  });

  it("accepts only a random id and known categories", () => {
    expect(
      parseConsentRequest({
        consentId,
        categories: ["necessary", "marketing", "<x>"],
      }),
    ).toEqual({ consentId, categories: ["marketing"] });
    expect(() =>
      parseConsentRequest({ consentId: "1", categories: [] }),
    ).toThrow(BadRequestException);
    expect(() => parseConsentRequest({ consentId })).toThrow(
      BadRequestException,
    );
  });

  it("stores the choice with the text of the bar", async () => {
    await service.record({ consentId, categories: [] });

    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining("INSERT INTO cookie_consents"),
      [
        consentId,
        [],
        DEFAULT_SITE_CONTENT.tracking.bannerTitle,
        DEFAULT_SITE_CONTENT.tracking.bannerText,
      ],
    );
  });

  it("deletes records older than 1460 days", async () => {
    await service.purge();

    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining("DELETE FROM cookie_consents"),
      [1460],
    );
  });
});
