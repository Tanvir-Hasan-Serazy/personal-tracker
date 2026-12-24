import { z } from "zod";

export const signInSchema = z.object({
  email: z.email().trim().max(254),
  password: z.string().min(1).max(128),
});

export const signUpSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().trim().max(254),
  password: z.string().min(8).max(128),
});
