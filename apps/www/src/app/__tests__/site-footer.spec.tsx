import { render } from "@testing-library/react";
import { FooterColumns, SiteFooter } from "../_components/site-footer";

const footer = {
  columns: [
    { title: "Sortiment", items: ["Len", "Úplety"] },
    { title: "", items: [] },
    { title: "Sklady", items: ["Expedice 24h"] },
  ],
  helpdesk: {
    title: "Helpdesk",
    phoneIntro: "",
    phone: "+420 111 222 333",
    hours: "",
    emailIntro: "",
    email: "obchod@example.test",
  },
};

describe("site footer", () => {
  afterEach(() => jest.restoreAllMocks());

  it("shows the stored texts and leaves empty ones out", () => {
    const { container } = render(<FooterColumns footer={footer} />);
    expect(container.textContent).toContain("Úplety");
    expect(container.textContent).toContain("obchod@example.test");
    expect(container.querySelectorAll("h3")).toHaveLength(3);
  });

  it("still renders without the columns when the API does not answer", async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error("down"));
    const { container } = render(await SiteFooter());
    expect(container.textContent).toContain("Látky Velkoobchod s.r.o.");
    expect(container.querySelectorAll("h3")).toHaveLength(0);
  });
});
