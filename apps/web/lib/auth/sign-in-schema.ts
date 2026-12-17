import { z } from "zod";

export const signInSchema = z.object({
  email: z.email({ error: "Enter a valid email address" }).max(254),
  password: z.string().min(1, { error: "Enter your password" }).max(200),
});
