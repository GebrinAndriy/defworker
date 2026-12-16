import { AgencySlugTakenError } from "@defworker/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../database";
import { createTestDb } from "../testing/create-test-db";
import { createAgencyRepository } from "./agency-repository";

describe("agency repository", () => {
  let db: Database;
  let close: () => Promise<void>;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
  });

  afterEach(async () => {
    await close();
  });

  it("creates an agency and finds it by slug", async () => {
    const agencies = createAgencyRepository(db);

    const created = await agencies.create({ name: "Northlane Studio", slug: "northlane" });

    expect(created).toMatchObject({ name: "Northlane Studio", slug: "northlane" });
    expect(created.createdAt).toBeInstanceOf(Date);
    expect(await agencies.findBySlug("northlane")).toEqual(created);
  });

  it("returns null for an unknown slug", async () => {
    expect(await createAgencyRepository(db).findBySlug("nobody")).toBeNull();
  });

  it("refuses a second agency with the same slug", async () => {
    const agencies = createAgencyRepository(db);
    await agencies.create({ name: "Northlane Studio", slug: "northlane" });

    await expect(agencies.create({ name: "Northlane Digital", slug: "northlane" })).rejects.toThrow(AgencySlugTakenError);
  });

  it("gives every test its own empty database", async () => {
    expect(await createAgencyRepository(db).findBySlug("northlane")).toBeNull();
  });
});
