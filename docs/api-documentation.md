# Tiradar API Documentation (Phase 1)

Base URL (local dev): `http://localhost:8000`
Interactive Swagger UI: `http://localhost:8000/api/docs/`

## Authentication
All protected endpoints require a JWT Bearer token in the header:
`Authorization: Bearer <access_token>`

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health/` | Public | Check API, PostgreSQL, and PostGIS status |
| `POST` | `/api/auth/register/` | Public | Create user account (auto-creates profile) |
| `POST` | `/api/auth/login/` | Public | Returns `access` (30m) and `refresh` (14d) JWT tokens |
| `POST` | `/api/auth/refresh/` | Public | Exchange refresh token for a new access token |
| `GET`, `PATCH` | `/api/auth/me/` | JWT | Read or update current user's profile & notification settings |

## Reports & Map (PostGIS)

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/categories/` | Public | List active categories (icons, colors, TTL, prompts) |
| `GET` | `/api/neighborhoods/` | Public | List Tirana neighborhoods with center coordinates |
| `GET` | `/api/reports/` | Public | Paginated reports (filter: `category`, `neighborhood`, `status`) |
| `POST` | `/api/reports/` | JWT | Create a report (`latitude`, `longitude`, `category_slug`, `title`) |
| `GET` | `/api/reports/{id}/` | Public | Fetch full report details |
| `PATCH`, `DELETE` | `/api/reports/{id}/` | Owner / Staff | Update or delete your own report |
| `GET` | `/api/map/reports/` | Public | Fresh map pins (optional `lat`, `lon`, `radius` in meters, `category`, `include_resolved`) |