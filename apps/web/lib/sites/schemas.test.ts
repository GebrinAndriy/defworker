import { describe, expect, it } from "vitest";
import { NEW_CLIENT, siteFormSchema } from "./schemas";

const clientId = "4b0c9a3e-2f5d-4c1a-9b7e-1d2f3a4b5c6d";

describe("siteFormSchema", () => {
  it("accepts a site with an empty name for an existing client", () => {
    expect(siteFormSchema.parse({ clientId, newClientName: "", url: " northlane.studio ", name: "" })).toEqual({ client: { id: clientId }, url: "northlane.studio", name: "" });
  });

  it("turns the new client choice into the trimmed client name", () => {
    expect(siteFormSchema.parse({ clientId: NEW_CLIENT, newClientName: " Maple Dental ", url: "maple.example", name: "" })).toEqual({ client: { newName: "Maple Dental" }, url: "maple.example", name: "" });
  });

  it.each([
    [{ clientId: "", newClientName: "", url: "northlane.studio", name: "" }, "Choose a client"],
    [{ clientId: NEW_CLIENT, newClientName: "  ", url: "northlane.studio", name: "" }, "Enter the client's name"],
    [{ clientId, newClientName: "", url: "  ", name: "" }, "Enter the site's address"],
    [{ clientId, newClientName: "", url: "northlane.studio", name: "x".repeat(81) }, "Use at most 80 characters"],
  ])("explains %j", (input, message) => {
    expect(siteFormSchema.safeParse(input).error?.issues[0]?.message).toBe(message);
  });
});
