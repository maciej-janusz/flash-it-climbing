export type RouteType = "boulder" | "lead";

export type TagOut = {
  id: string;
  name: string;
  category: string;
};

export type Route = {
  id: string;
  name: string;
  grade: string;
  crag_id: string;
  crag_name: string;
  type: RouteType;
  tag_stats?: { tag_id: string; count: number }[];
};

export type GeoPoint = {
  type: string; // "Point"
  coordinates: number[]; // [longitude, latitude]
};

export interface Crag {
  id: string;
  name: string;
  area: string;
  country_id: string;
  country_name: string;
  description?: string | null;
  location?: GeoPoint | null;
  routes_cnt: number;
  beta_cnt: number;
};

export type CreateRouteRequest = {
  name: string;
  grade: string;
  type: RouteType;
  crag_id: string;
};

export type CreateCragRequest = {
  name: string;
  area: string;
  country_id: string;
  description?: string;
  location?: GeoPoint | null;
};

export type Country = {
  id: string;
  name: string;
};

export type User = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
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
  first_name: string;
  last_name: string;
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
};

export type LoginRequest = {
  username: string;
  password: string;
};

export type RegisterRequest = {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
};
