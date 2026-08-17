import { z } from "zod";

export const LoginRequestSchema = z.object({
  username: z.string().email("Invalid email"),
  password: z.string().min(1, "Password is required"),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const RegisterRequestSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(8, "Password must be at least 8 characters").regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/, "Password must contain uppercase, lowercase, and digit"),
  full_name: z.string().min(2, "Full name must be at least 2 characters"),
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;
