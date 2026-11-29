import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const submitInquiryAction = jest.fn();
jest.mock("../_product-templates/inquiry-actions", () => ({
  submitInquiryAction: (...args: unknown[]) => submitInquiryAction(...args),
}));

import { InquiryButton } from "../_product-templates/inquiry-button";

beforeAll(() => {
  // jsdom has no <dialog> methods.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
});

const fill = () => {
  fireEvent.change(screen.getByLabelText("Vaše jméno"), {
    target: { value: "Jana" },
  });
  fireEvent.change(screen.getByLabelText("Telefon"), {
    target: { value: "777 123 456" },
  });
  fireEvent.change(screen.getByLabelText("E-mail"), {
    target: { value: "jana@penzion.cz" },
  });
  fireEvent.change(screen.getByLabelText("Váš dotaz"), {
    target: { value: "Máte skladem?" },
  });
};

describe("InquiryButton", () => {
  beforeEach(() => submitInquiryAction.mockReset());

  it("sends the form and thanks the customer (no captcha key in tests)", async () => {
    submitInquiryAction.mockResolvedValue({ status: "ok" });
    render(
      <InquiryButton
        productSlug="povleceni"
        productName="Povlečení"
        siteKey={null}
        kind="dotaz"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Poslat dotaz" }));
    fill();
    fireEvent.submit(
      screen
        .getByRole("button", { name: "Odeslat" })
        .closest("form") as HTMLFormElement,
    );

    await waitFor(() => expect(screen.getByText(/Děkujeme/)).toBeTruthy());
    expect(submitInquiryAction).toHaveBeenCalledWith(
      expect.objectContaining({
        productSlug: "povleceni",
        kind: "dotaz",
        name: "Jana",
        phone: "777 123 456",
        email: "jana@penzion.cz",
        message: "Máte skladem?",
        website: "",
      }),
    );
  });

  it("shows the error and keeps the form when sending fails", async () => {
    submitInquiryAction.mockResolvedValue({
      status: "error",
      message: "Zkuste to později.",
    });
    render(
      <InquiryButton
        productSlug="povleceni"
        productName="Povlečení"
        siteKey={null}
        kind="poptavka"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Nezávazně poptat" }));
    fill();
    fireEvent.submit(
      screen
        .getByRole("button", { name: "Odeslat" })
        .closest("form") as HTMLFormElement,
    );

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe("Zkuste to později."),
    );
    expect(screen.getByRole("button", { name: "Odeslat" })).toBeTruthy();
  });

  it("pre-fills the message of a non-binding inquiry", () => {
    render(
      <InquiryButton
        productSlug="povleceni"
        productName="Povlečení"
        siteKey={null}
        kind="poptavka"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Nezávazně poptat" }));
    expect(
      (screen.getByLabelText("Váš dotaz") as HTMLTextAreaElement).value,
    ).toContain("nezávaznou nabídku");
  });
});
