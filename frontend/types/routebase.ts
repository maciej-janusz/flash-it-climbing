import { z } from "zod";

export const RouteTypeSchema = z.enum(["boulder", "lead"]);
export type RouteType = z.infer<typeof RouteTypeSchema>;

export const TagOutSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
});
export type TagOut = z.infer<typeof TagOutSchema>;

export const RouteSchema = z.object({
  id: z.string(),
  name: z.string(),
  grade: z.string(),
  crag_id: z.string(),
  crag_name: z.string(),
  type: RouteTypeSchema,
  tag_stats: z.array(z.object({ tag_id: z.string(), count: z.number() })).optional(),
  beta_cnt: z.number().optional(),
});
export type Route = z.infer<typeof RouteSchema>;

export const GeoPointSchema = z.object({
  type: z.string(), // "Point"
  coordinates: z.array(z.number()), // [longitude, latitude]
});
export type GeoPoint = z.infer<typeof GeoPointSchema>;

export const CragSchema = z.object({
  id: z.string(),
  name: z.string(),
  area: z.string(),
  country_id: z.string(),
  country_name: z.string(),
  description: z.string().nullable().optional(),
  location: GeoPointSchema.nullable().optional(),
  routes_cnt: z.number(),
  beta_cnt: z.number(),
});
export type Crag = z.infer<typeof CragSchema>;

export const CreateRouteRequestSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(64, "Name must be at most 64 characters"),
  grade: z.string().min(2, "Grade must be at least 2 characters").max(3, "Grade must be at most 3 characters").regex(/^[4-9][a-cA-C]\+?$/, "Invalid grade format"),
  type: RouteTypeSchema,
  crag_id: z.string().min(1, "Crag is required"),
}).refine((data) => {
  if (data.type === "boulder" && /[a-z]/.test(data.grade)) {
    return false;
  }
  if (data.type === "lead" && /[A-Z]/.test(data.grade)) {
    return false;
  }
  return true;
}, {
  message: "Invalid grade casing for the selected route type",
  path: ["grade"],
});
export type CreateRouteRequest = z.infer<typeof CreateRouteRequestSchema>;

export const CreateCragRequestSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(64, "Name must be at most 64 characters"),
  area: z.string().min(2, "Area must be at least 2 characters").max(64, "Area must be at most 64 characters"),
  country_id: z.string().min(1, "Country is required"),
  description: z.string().min(2, "Description must be at least 2 characters").max(512, "Description must be at most 512 characters").optional(),
  location: GeoPointSchema.nullable().optional(),
});
export type CreateCragRequest = z.infer<typeof CreateCragRequestSchema>;

export const CountrySchema = z.object({
  id: z.string(),
  name: z.string(),
});
export type Country = z.infer<typeof CountrySchema>;
