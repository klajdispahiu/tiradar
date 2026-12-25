export interface ReportCategory {
  id: string | number;
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  default_ttl_minutes: number;
  verification_radius_meters: number;
  verification_prompt: string;
}

export interface Neighborhood {
  id: string | number;
  name: string;
  slug: string;
  city: string;
  latitude: number;
  longitude: number;
}

export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
  password_confirm: string;
}

export interface CurrentUser {
  id: string;
  username: string;
  email: string;
  first_name?: string;
  last_name?: string;
  is_staff?: boolean;
  [key: string]: unknown;
}

export type HealthPayload = Record<string, unknown>;