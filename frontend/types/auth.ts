import { z } from "zod";

export const LoginRequestSchema = z.object({
  username: z.string().email("Invalid email"),
  password: z.string().min(1, "Password is required"),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const RegisterRequestSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(8, "Password must be at least 8 characters").regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/, "Password must contain uppercase, lowercase, and digit"),
  first_name: z.string().min(1, "First name must be at least 1 character"),
  last_name: z.string().min(1, "Last name must be at least 1 character"),
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;
