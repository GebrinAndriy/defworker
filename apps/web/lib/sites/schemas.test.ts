import { describe, expect, it } from "vitest";
import { clientFormSchema, siteFormSchema } from "./schemas";

const clientId = "4b0c9a3e-2f5d-4c1a-9b7e-1d2f3a4b5c6d";

describe("clientFormSchema", () => {
  it("trims the name and asks for one", () => {
    expect(clientFormSchema.parse({ name: "  Harbour & Co " })).toEqual({ name: "Harbour & Co" });
    expect(clientFormSchema.safeParse({ name: "   " }).error?.issues[0]?.message).toBe("Enter the client's name");
  });
});

describe("siteFormSchema", () => {
  it("accepts a site with an empty name", () => {
    expect(siteFormSchema.parse({ clientId, url: " northlane.studio ", name: "" })).toEqual({ clientId, url: "northlane.studio", name: "" });
  });

  it.each([
    [{ clientId: "", url: "northlane.studio", name: "" }, "Choose a client"],
    [{ clientId, url: "  ", name: "" }, "Enter the site's address"],
    [{ clientId, url: "northlane.studio", name: "x".repeat(81) }, "Use at most 80 characters"],
  ])("explains %j", (input, message) => {
    expect(siteFormSchema.safeParse(input).error?.issues[0]?.message).toBe(message);
  });
});
