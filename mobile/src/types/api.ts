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

export type HealthPayload = Record<string, unknown>;