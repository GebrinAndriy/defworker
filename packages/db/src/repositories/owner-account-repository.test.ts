import { AgencySlugTakenError, EmailTakenError } from "@defworker/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { agencies, agencyMembers, users } from "../schema";
import { createTestDb } from "../testing/create-test-db";
import { createOwnerAccountRepository } from "./owner-account-repository";

const owner = { email: "owner@northlane.studio", passwordHash: "hash", agency: { name: "Northlane Studio", slug: "northlane-studio" } };

describe("owner account repository", () => {
  let db: Database;
  let close: () => Promise<void>;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
  });

  afterEach(async () => {
    await close();
  });

  it("creates the user, the agency and the owner membership", async () => {
    const { userId } = await createOwnerAccountRepository(db).createOwner(owner);

    const [agency] = await db.select().from(agencies);
    expect(agency).toMatchObject({ name: "Northlane Studio", slug: "northlane-studio" });
    expect(await db.select({ agencyId: agencyMembers.agencyId, userId: agencyMembers.userId, role: agencyMembers.role }).from(agencyMembers)).toEqual([
      { agencyId: agency?.id, userId, role: "owner" },
    ]);
  });

  it("refuses a registered email", async () => {
    const accounts = createOwnerAccountRepository(db);
    await accounts.createOwner(owner);

    await expect(accounts.createOwner({ ...owner, agency: { name: "Other", slug: "other" } })).rejects.toThrow(EmailTakenError);
  });

  it("leaves nothing behind when the slug is taken", async () => {
    const accounts = createOwnerAccountRepository(db);
    await accounts.createOwner(owner);

    await expect(accounts.createOwner({ ...owner, email: "second@example.com" })).rejects.toThrow(AgencySlugTakenError);
    expect(await db.select({ email: users.email }).from(users)).toEqual([{ email: "owner@northlane.studio" }]);
  });
});
