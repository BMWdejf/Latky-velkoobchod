import { BadRequestException } from "@nestjs/common";
import { DEFAULT_SITE_CONTENT } from "./default-content";
import {
  parseContentPatch,
  parseFooter,
  parsePage,
  parseTracking,
} from "./site-content";

const { footer } = DEFAULT_SITE_CONTENT;

describe("site content", () => {
  it("accepts the default texts", () => {
    expect(parseFooter(footer)).toEqual(footer);
    expect(parsePage(DEFAULT_SITE_CONTENT.privacy)).toEqual(
      DEFAULT_SITE_CONTENT.privacy,
    );
    expect(parsePage(DEFAULT_SITE_CONTENT.terms)).toEqual(
      DEFAULT_SITE_CONTENT.terms,
    );
  });

  it.each([
    "javascript:alert(1)",
    "//evil.example",
    "http://insecure.example",
    "/a b",
  ])("refuses the link %s", (href) => {
    expect(() =>
      parseFooter({ ...footer, links: [{ label: "x", href }] }),
    ).toThrow(BadRequestException);
  });

  it("accepts only well formed measuring ids", () => {
    const { tracking } = DEFAULT_SITE_CONTENT;
    const filled = { ...tracking, ga4Id: "G-ABC123", metaPixelId: "123456789" };

    expect(parseTracking(tracking)).toEqual(tracking);
    expect(parseTracking(filled)).toEqual(filled);
    expect(() =>
      parseTracking({ ...tracking, ga4Id: "G-1');alert(1)//" }),
    ).toThrow(BadRequestException);
    expect(() =>
      parseTracking({ ...tracking, metaPixelId: "<script>" }),
    ).toThrow(BadRequestException);
  });

  it("returns only the parts that were sent", () => {
    const page = { title: "T", html: "<p>a</p>" };

    expect(parseContentPatch({ terms: page })).toEqual({ terms: page });
    expect(() => parseContentPatch({})).toThrow(BadRequestException);
  });

  it("refuses a page without a title or over the length limit", () => {
    expect(() => parsePage({ title: " ", html: "" })).toThrow(
      BadRequestException,
    );
    expect(() => parsePage({ title: "T", html: "a".repeat(60_001) })).toThrow(
      BadRequestException,
    );
  });
});
