import { MAX_NAME_LENGTH, MAX_SITE_URL_LENGTH } from "@defworker/core";
import { z } from "zod";

export const clientFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Enter the client's name" })
    .max(MAX_NAME_LENGTH, { error: `Use at most ${MAX_NAME_LENGTH} characters` }),
});

export const siteFormSchema = z.object({
  clientId: z.uuid({ error: "Choose a client" }),
  url: z.string().trim().min(1, { error: "Enter the site's address" }).max(MAX_SITE_URL_LENGTH),
  name: z.string().trim().max(MAX_NAME_LENGTH, { error: `Use at most ${MAX_NAME_LENGTH} characters` }),
});

export const siteIdSchema = z.uuid();

export const clientIdSchema = z.uuid();

export const incidentIdSchema = z.uuid();
