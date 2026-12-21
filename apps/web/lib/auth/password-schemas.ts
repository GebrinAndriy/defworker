import { z } from "zod";
import { newPasswordField } from "./sign-up-schema";

export const forgotPasswordSchema = z.object({
  email: z.email({ error: "Enter a valid email address" }).max(254, { error: "This email address is too long" }),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1).max(200),
  password: newPasswordField,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, { error: "Enter your current password" }).max(200),
  newPassword: newPasswordField,
});
