import { z } from "zod";

export const MIN_PASSWORD_LENGTH = 10;

export const newPasswordField = z
  .string()
  .min(MIN_PASSWORD_LENGTH, { error: `Use at least ${MIN_PASSWORD_LENGTH} characters` })
  .max(200, { error: "Use at most 200 characters" });

export const signUpSchema = z.object({
  email: z.email({ error: "Enter a valid email address" }).max(254, { error: "This email address is too long" }),
  password: newPasswordField,
  agencyName: z
    .string()
    .trim()
    .min(2, { error: "Enter your agency's name" })
    .max(80, { error: "Use at most 80 characters" }),
});

export type SignUpFields = z.infer<typeof signUpSchema>;
