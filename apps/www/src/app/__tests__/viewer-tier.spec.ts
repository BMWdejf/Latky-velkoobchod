let user: unknown = null;
let profile: unknown = null;
jest.mock("@/lib/customer-session", () => ({
  getCustomerUser: async () => user,
}));
jest.mock("@/lib/customer-profile", () => ({
  fetchCustomerStatus: async () =>
    (profile as { status?: string } | null)?.status ?? null,
}));
jest.mock("@/lib/internal-api", () => ({
  internalHeaders: async () => ({ "x-admin-token": "t" }),
}));
// React's cache() memoizes per request; in a test each call must run again.
jest.mock("react", () => ({
  ...jest.requireActual("react"),
  cache: <T>(fn: T) => fn,
}));

import {
  getViewerTier,
  viewerHeaders,
  viewerSearchHeaders,
} from "@/lib/viewer";

describe("getViewerTier", () => {
  it("is anonymous without a signed-in customer", async () => {
    user = null;
    expect(await getViewerTier()).toBe("anonymous");
  });

  it("follows the status of the registration", async () => {
    user = { id: "u1" };
    profile = { status: "approved" };
    expect(await getViewerTier()).toBe("approved");
    profile = { status: "pending" };
    expect(await getViewerTier()).toBe("pending");
  });

  it("treats a rejected, unknown or unreadable registration as anonymous", async () => {
    user = { id: "u1" };
    profile = { status: "rejected" };
    expect(await getViewerTier()).toBe("anonymous");
    profile = null;
    expect(await getViewerTier()).toBe("anonymous");
  });

  it("sends the tier together with the admin token", async () => {
    user = { id: "u1" };
    profile = { status: "pending" };
    expect(await viewerHeaders()).toEqual({
      "x-admin-token": "t",
      "x-viewer-tier": "pending",
    });
  });

  it("adds the signed-in customer to the search headers only", async () => {
    user = { id: "u1" };
    profile = { status: "approved" };
    expect(await viewerSearchHeaders()).toMatchObject({
      "x-viewer-tier": "approved",
      "x-viewer-customer": "u1",
    });
    user = null;
    expect(await viewerSearchHeaders()).not.toHaveProperty("x-viewer-customer");
  });
});
