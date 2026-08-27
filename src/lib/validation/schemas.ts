import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .email("Enter a valid email address.");
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.");

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
});

export const signUpSchema = z.object({
  displayName: z.string().trim().min(2, "Enter your name.").max(80),
  email: emailSchema,
  password: passwordSchema,
});

export const recoverySchema = z.object({
  email: emailSchema,
});

export const inviteCodeSchema = z.object({
  token: z.string().trim().min(12, "Enter the invite code."),
});

export const addEntrySchema = z.object({
  direction: z.enum(["GAVE", "RECEIVED"]),
  amount: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{0,2})?$/, "Use rupees with up to 2 decimals."),
  note: z.string().trim().max(500).optional(),
  occurredAt: z.string().datetime(),
});

export const profileSchema = z.object({
  displayName: z.string().trim().min(2, "Enter your name.").max(80),
  phone: z.string().trim().max(32).optional(),
});
