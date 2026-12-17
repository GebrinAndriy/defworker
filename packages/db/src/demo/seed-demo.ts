import { DEFAULT_CHECK_INTERVAL_SECONDS } from "@defworker/core";
import { eq } from "drizzle-orm";
import type { Database } from "../database";
import { agencies, agencyMembers, clients, incidents, sites, users } from "../schema";
import { DEMO_AGENCY, DEMO_CLIENTS, DEMO_USER, demoSitesCreatedAt, pastIncident } from "./demo-data";

// Creates the demo agency once; running it again changes nothing, so it is safe in any environment.
export async function seedDemo(db: Database, now: Date): Promise<"created" | "exists"> {
  return db.transaction(async (tx) => {
    const [existing] = await tx.select({ id: agencies.id }).from(agencies).where(eq(agencies.isDemo, true));
    if (existing) return "exists";

    const [agency] = await tx.insert(agencies).values({ ...DEMO_AGENCY, isDemo: true }).returning({ id: agencies.id });
    const [user] = await tx.insert(users).values(DEMO_USER).returning({ id: users.id });
    if (!agency || !user) throw new Error("Could not create the demo agency");
    await tx.insert(agencyMembers).values({ agencyId: agency.id, userId: user.id, role: "owner" });

    for (const demoClient of DEMO_CLIENTS) {
      const [client] = await tx.insert(clients).values({ agencyId: agency.id, name: demoClient.name }).returning({ id: clients.id });
      if (!client) throw new Error("Could not create a demo client");

      for (const demoSite of demoClient.sites) {
        const [site] = await tx
          .insert(sites)
          .values({
            agencyId: agency.id,
            clientId: client.id,
            name: demoSite.name,
            url: demoSite.url,
            checkIntervalSeconds: DEFAULT_CHECK_INTERVAL_SECONDS,
            createdAt: demoSitesCreatedAt(now),
          })
          .returning({ id: sites.id });
        if (!site) throw new Error("Could not create a demo site");
        if (demoSite.pastOutages.length > 0) {
          await tx.insert(incidents).values(demoSite.pastOutages.map((outage) => ({ siteId: site.id, ...pastIncident(now, outage) })));
        }
      }
    }
    return "created";
  });
}
