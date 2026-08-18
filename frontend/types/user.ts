import { z } from "zod";

export type User = {
  id: string;
  email: string;
  full_name: string;
  picture?: string;
  is_active: boolean;
  is_superuser: boolean;
  is_verified: boolean;
  height?: number | null;
  gender?: string | null;
  birth_year?: number | null;
  sport_level?: {
    os?: string | null;
    rp?: string | null;
    flash?: string | null;
  } | null;
  boulder_level?: {
    os?: string | null;
    rp?: string | null;
    flash?: string | null;
  } | null;
  route_preferences?: string[];
  is_profile_completed?: boolean;
};

export type PublicUser = {
  id: string;
  full_name: string;
  picture?: string;
  height?: number | null;
  gender?: string | null;
  birth_year?: number | null;
  sport_level?: {
    os?: string | null;
    rp?: string | null;
    flash?: string | null;
  } | null;
  boulder_level?: {
    os?: string | null;
    rp?: string | null;
    flash?: string | null;
  } | null;
  route_preferences?: string[];
  created_at?: string | null;
};

export const UpdateProfileRequestSchema = z.object({
  full_name: z.string().min(2, "Full name must be at least 2 characters").optional(),
  picture: z.string().optional(),
  height: z.number().min(50).max(250).nullable().optional(),
  gender: z.enum(["male", "female"]).nullable().optional(),
  birth_year: z.number().min(1900).max(2100).nullable().optional(),
  sport_level: z.object({
    os: z.string().nullable().optional(),
    rp: z.string().nullable().optional(),
    flash: z.string().nullable().optional(),
  }).nullable().optional(),
  boulder_level: z.object({
    rp: z.string().nullable().optional(),
    flash: z.string().nullable().optional(),
  }).nullable().optional(),
  route_preferences: z.array(z.string()).optional(),
  is_profile_completed: z.boolean().optional(),
});
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;
