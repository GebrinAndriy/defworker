import { MAX_NAME_LENGTH, MAX_SITE_URL_LENGTH, type SiteClient } from "@defworker/core";
import { z } from "zod";

// The client picker's value for "a new client", whose name comes in its own field.
export const NEW_CLIENT = "new";

export const siteFormSchema = z
  .object({
    clientId: z.union([z.literal(NEW_CLIENT), z.uuid({ error: "Choose a client" })], { error: "Choose a client" }),
    newClientName: z.string().trim().max(MAX_NAME_LENGTH, { error: `Use at most ${MAX_NAME_LENGTH} characters` }),
    url: z.string().trim().min(1, { error: "Enter the site's address" }).max(MAX_SITE_URL_LENGTH),
    name: z.string().trim().max(MAX_NAME_LENGTH, { error: `Use at most ${MAX_NAME_LENGTH} characters` }),
  })
  .refine((form) => form.clientId !== NEW_CLIENT || form.newClientName.length > 0, { error: "Enter the client's name", path: ["newClientName"] })
  .transform(({ clientId, newClientName, url, name }): { client: SiteClient; url: string; name: string } => ({
    client: clientId === NEW_CLIENT ? { newName: newClientName } : { id: clientId },
    url,
    name,
  }));

export const siteIdSchema = z.uuid();

export const clientIdSchema = z.uuid();

export const incidentIdSchema = z.uuid();

// An empty address turns the weekly email off.
export const reportEmailSchema = z.object({
  clientId: z.uuid(),
  email: z.union([z.literal(""), z.email({ error: "Enter a valid email address" }).max(254)]),
});
