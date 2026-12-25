export const Colors = {
  primary: "#0F766E",      // Deep civic teal (trust, maps, active states)
  primarySoft: "#CCFBF1",  // Soft tint for icon badges
  accent: "#EA580C",       // Warm terracotta/orange (Report CTA, Tirana nod)
  background: "#F8FAFC",   // Light neutral canvas
  surface: "#FFFFFF",      // Cards, headers, tab bar
  border: "#E2E8F0",       // Subtle hairline borders
  text: "#0F172A",         // Primary dark slate text
  textMuted: "#64748B",    // Secondary helper text
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;