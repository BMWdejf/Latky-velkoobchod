import { imageAlt } from "@/lib/image-alt";

describe("imageAlt", () => {
  it("uses the file name without underscores", () => {
    expect(imageAlt("/images/vzor_107_240cm_saten.jpg", "Produkt")).toBe(
      "vzor 107 240cm saten",
    );
  });

  it("also replaces hyphens and ignores a query string", () => {
    expect(imageAlt("/images/baterie-olymp-chrom.jpg?v=2", "Produkt")).toBe(
      "baterie olymp chrom",
    );
  });

  it("works with a full URL", () => {
    expect(imageAlt("https://www.domena.cz/images/a_b.png", "Produkt")).toBe(
      "a b",
    );
  });

  it("falls back for URLs that are not our own photos", () => {
    expect(
      imageAlt("https://lh3.googleusercontent.com/d/ID=w600", "Produkt"),
    ).toBe("Produkt");
  });
});
