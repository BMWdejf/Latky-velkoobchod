import type { Pool } from "pg";
import { ImageNamesService } from "./image-names.service";

const url = (id: string) => `https://lh3.googleusercontent.com/d/${id}=w600`;

const named = (name: string) =>
  new Response(null, {
    headers: { "content-disposition": `attachment; filename="${name}"` },
  });

describe("ImageNamesService (no database)", () => {
  const databaseUrl = process.env.DATABASE_URL;
  let service: ImageNamesService;
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    delete process.env.DATABASE_URL;
    fetchMock = jest.spyOn(globalThis, "fetch");
    service = new ImageNamesService({} as Pool);
  });

  afterEach(() => {
    fetchMock.mockRestore();
    if (databaseUrl) {
      process.env.DATABASE_URL = databaseUrl;
    }
  });

  it("gives a Drive photo a URL with its file name", async () => {
    fetchMock.mockResolvedValue(named("VZOR_107_240CM_SATEN.jpg"));

    const urls = await service.localUrls([url("ID1")]);

    expect(urls.get(url("ID1"))).toBe("/images/vzor_107_240cm_saten.jpg");
    await expect(service.fileIdFor("vzor_107_240cm_saten.jpg")).resolves.toBe(
      "ID1",
    );
  });

  it("keeps two files with the same name apart", async () => {
    fetchMock.mockImplementation(async () => named("vzor.jpg"));

    const urls = await service.localUrls([url("ID1"), url("ID2")]);

    expect([...urls.values()].sort()).toEqual([
      "/images/vzor-2.jpg",
      "/images/vzor.jpg",
    ]);
  });

  it("keeps the Google URL when the name cannot be read, and other links", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 404 }));

    const urls = await service.localUrls([
      url("ID1"),
      "https://cdn.example.com/a.jpg",
    ]);

    expect(urls.get(url("ID1"))).toBe(url("ID1"));
    expect(urls.get("https://cdn.example.com/a.jpg")).toBe(
      "https://cdn.example.com/a.jpg",
    );
    await expect(service.fileIdFor("a.jpg")).resolves.toBeNull();
  });
});
