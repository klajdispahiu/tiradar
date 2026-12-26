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

export interface MapReportPin {
  id: string;
  title: string;
  category_slug: string;
  category_name: string;
  category_icon: string;
  category_color: string;
  neighborhood_name: string | null;
  latitude: number;
  longitude: number;
  severity: string;
  status: string;
  confirmation_count: number;
  confidence_score: number;
  is_fresh: boolean;
  distance_meters: number | null;
  created_at: string;
  expires_at: string;
}

export interface MapReportQueryParams {
  lat?: number;
  lon?: number;
  radius?: number;
  category?: string;
  include_resolved?: boolean;
}

export interface ReportPhoto {
  id: string;
  url: string;
  uploaded_by_username: string | null;
  created_at: string;
}

export interface ReportDetail {
  id: string;
  reporter_username: string;
  category: ReportCategory;
  neighborhood: Neighborhood | null;
  title: string;
  description: string;
  latitude: number;
  longitude: number;
  address_label: string;
  severity: string;
  status: string;
  confirmation_count: number;
  dispute_count: number;
  confidence_score: number;
  is_crowdsourced: boolean;
  is_fresh: boolean;
  expires_at: string;
  last_confirmed_at: string | null;
  created_at: string;
  updated_at: string;
  photos?: ReportPhoto[];
}

export type ReportSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface CreateReportPayload {
  category_slug: string;
  title: string;
  description?: string;
  latitude: number;
  longitude: number;
  address_label?: string;
  severity: ReportSeverity;
}