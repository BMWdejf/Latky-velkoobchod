import { DEFAULT_FOOTER_SETTINGS } from "../footer/footer-settings";
import { legacyFooterColumns } from "./legacy-footer";

describe("footer saved by the former form", () => {
  it("becomes four rich text columns with escaped texts", () => {
    const columns = legacyFooterColumns({
      ...DEFAULT_FOOTER_SETTINGS,
      columns: [
        { title: "Sklady", items: ["<b>Len</b>"] },
        { title: "", items: [] },
        { title: "Další", items: [] },
      ],
    });

    expect(columns).toHaveLength(4);
    expect(columns?.[0]).toEqual({
      title: "Sklady",
      html: "<ul><li><p>&#60;b&#62;Len&#60;/b&#62;</p></li></ul>",
    });
    expect(columns?.[3]?.html).toContain('href="tel:+420222333444"');
  });

  it("is ignored when nothing was saved", () => {
    expect(legacyFooterColumns(undefined)).toBeNull();
  });
});
