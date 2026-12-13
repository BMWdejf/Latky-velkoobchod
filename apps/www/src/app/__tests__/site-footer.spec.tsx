import { render } from "@testing-library/react";
import type { FooterContent } from "@/lib/site-content";
import { FooterView } from "../_components/site-footer";

// sanitize-html ships ES modules jest cannot load; cleaning is not tested here.
jest.mock("@/lib/product-description", () => ({
  sanitizeDescription: (html: string) => html,
}));

const footer: FooterContent = {
  cta: { visible: false, eyebrow: "", title: "", text: "", buttons: [] },
  columns: [{ title: "Sklady", html: "<p>Expedice 24h</p>" }],
  bottomHtml: "<p>© {rok} Firma</p>",
  showCurrency: false,
  links: [{ label: "Podmínky", href: "/podminky" }],
};

describe("site footer", () => {
  it("shows the stored texts with the current year", () => {
    const { container } = render(<FooterView footer={footer} />);

    expect(container.textContent).toContain("Expedice 24h");
    expect(container.textContent).toContain(`© ${new Date().getFullYear()}`);
    expect(container.querySelector('a[href="/podminky"]')).not.toBeNull();
  });

  it("keeps the legal links when the texts cannot be loaded", () => {
    const { container } = render(<FooterView footer={null} />);

    expect(container.querySelector('a[href="/soukromi"]')).not.toBeNull();
  });
});
