import {
  fileNameFromDisposition,
  IMAGE_FILE_PATTERN,
  toImageFileName,
} from "./image-file-name";

describe("toImageFileName", () => {
  it("lower-cases the Drive name and keeps underscores", () => {
    expect(toImageFileName("VZOR_107_240CM_SATEN.jpg")).toBe(
      "vzor_107_240cm_saten.jpg",
    );
  });

  it("removes diacritics and unsafe characters", () => {
    expect(toImageFileName("Látka červená (2).JPEG")).toBe(
      "latka-cervena-2.jpg",
    );
    expect(toImageFileName("../../.png")).toBe("foto.png");
  });

  it("numbers repeated names and adds a missing extension", () => {
    expect(toImageFileName("vzor", 2)).toBe("vzor-2.jpg");
  });

  it("always produces a name the image route accepts", () => {
    for (const name of ["A - _ B.png", "---", "x".repeat(300), "a.b.c.webp"]) {
      expect(toImageFileName(name, 3)).toMatch(IMAGE_FILE_PATTERN);
    }
  });
});

describe("fileNameFromDisposition", () => {
  it("reads the plain and the encoded file name", () => {
    expect(fileNameFromDisposition('attachment; filename="A_1.jpg"')).toBe(
      "A_1.jpg",
    );
    expect(
      fileNameFromDisposition(
        "attachment; filename=\"x.jpg\"; filename*=UTF-8''l%C3%A1tka.jpg",
      ),
    ).toBe("látka.jpg");
    expect(
      fileNameFromDisposition(
        `attachment; filename="${Buffer.from("šátek.jpg").toString("latin1")}"`,
      ),
    ).toBe("šátek.jpg");
    expect(fileNameFromDisposition(null)).toBeNull();
  });
});
