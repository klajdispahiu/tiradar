const rawApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

if (!rawApiUrl) {
  console.warn(
    "Missing EXPO_PUBLIC_API_URL in mobile/.env — restart Expo with `npx expo start -c` after adding it."
  );
}

// Strip any trailing slash so paths like "/api/health/" join cleanly
export const API_BASE_URL = (rawApiUrl ?? "http://localhost:8000").replace(
  /\/+$/,
  ""
);