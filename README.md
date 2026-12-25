# Tiradar

**Tiradar** is an AI-powered, map-first civic reporting and community verification platform designed for **Tirana, Albania**.

Rather than letting hyper-local urban issues get buried across scattered social media posts, Tiradar turns the city's physical map into a living community interface where residents report road hazards, utility outages, waste issues, and crowdsourced transit observations—and actively verify whether reported problems are still there.

## Core Pillars
- **Spatial Map Interface:** Interactive Tirana map powered by PostgreSQL + PostGIS radius queries and marker clustering.
- **Waze-Inspired Community Verification:** Category-driven freshness rules, weighted confidence scoring, and interactive location-aware push notifications (`YES, STILL THERE` / `NO, IT'S GONE`).
- **Practical AI Assistance:** Backend-only Google Gemini vision and text analysis for suggested categorization, severity, duplicate detection, and grounded area summaries.
- **Privacy & Trust by Design:** Server-side EXIF metadata stripping on uploaded photos, opt-in location permissions, and clear distinction between crowdsourced observations and official municipal/transit feeds.

## Tech Stack
- **Mobile:** React Native, Expo, TypeScript, Expo Router
- **Backend:** Python, Django, Django REST Framework, GeoDjango
- **Database:** PostgreSQL + PostGIS
- **Async Workers:** Redis + Celery
- **AI:** Google Gemini API (modular backend adapter)
- **Infrastructure:** Docker & Docker Compose

## Repository Structure
- `backend/` — Django REST API, GeoDjango spatial models, Celery tasks, AI services
- `mobile/` — React Native + Expo TypeScript mobile client
- `infrastructure/` — Docker configs and local/production deployment tooling
- `docs/` — Architecture docs, database design, ADRs, and learning notes

## Status
Currently in **Phase 0 — Project Foundation**.