# ADR-0001: Monorepo Layout and Core Technical Stack

- **Date:** 2026-12-25
- **Status:** Accepted

## Context
Tiradar requires a cross-platform mobile client (iOS and Android), a geospatial REST API capable of radius and neighborhood queries across Tirana, asynchronous background processing for AI analysis and push notifications, and a reproducible local development environment on Windows.

## Decision
1. **Monorepo Structure:** Keep `backend/`, `mobile/`, `infrastructure/`, and `docs/` in a single GitHub repository so API contracts, database changes, and mobile screens evolve together.
2. **Backend:** Use Python + Django + Django REST Framework + GeoDjango to leverage existing Python/Django familiarity while gaining first-class PostGIS integration.
3. **Database:** Use PostgreSQL with PostGIS inside Docker rather than plain latitude/longitude floats so spatial indexing (GiST) and accurate meter-based distance queries work out of the box.
4. **Mobile:** Use React Native + Expo + TypeScript to target iOS and Android from one codebase with strong API type safety.
5. **Async & AI:** Isolate Google Gemini API calls on the backend behind a modular service interface, executed asynchronously via Redis + Celery.

## Trade-offs & Consequences
- **Positive:** Consistent local setup via Docker; zero API keys exposed in the mobile binary; easy cross-stack commits.
- **Trade-off:** Building native iOS development builds from Windows later (Phase 5+) will require Expo EAS cloud builds (and an Apple Developer account for physical iPhone installs) or testing native push/geofencing first on Android.