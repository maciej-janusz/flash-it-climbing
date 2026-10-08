# Flash It

A climbing app for sharing route beta (technique guides) and crag topos (route
diagrams). Full-stack: FastAPI backend + Next.js frontend, orchestrated via Docker
Compose, with MongoDB, Redis and MinIO (S3-compatible media storage) alongside.

Live at [flash-it-climbing.com](https://flash-it-climbing.com). For going live behind
nginx + Let's Encrypt, automatic deployment and backups, see
[DEPLOYMENT.md](DEPLOYMENT.md).

## Running with Docker

1. Copy `.env.example` to `.env` (`docker-compose.yml` reads variables from it, e.g.
   `MONGO_USER`/`MONGO_PASSWORD`/`MONGO_PORT` — without this file the stack won't come
   up correctly):

   ```bash
   cp .env.example .env
   ```

2. Build and start the whole stack:

   ```bash
   docker compose up --build
   ```

3. Services:

   | Service | URL |
   |---|---|
   | Frontend | http://localhost:3000 |
   | Backend (FastAPI) | http://localhost:8000 |
   | Health check | http://localhost:8000/health |
   | MinIO console | http://localhost:9001 |

   MongoDB runs in the `mongodb` container with database name `flashit` (data in the
   `mongodb_data` volume).

## Running tests

### Backend

From `backend/`, with the virtualenv activated:

```bash
cd backend
source .venv/bin/activate
pytest
```

The suite runs entirely against `mongomock-motor` (in-memory MongoDB) and `moto`
(mocked S3), so no services need to be running. Backend tests are strictly async
(`asyncio_mode = strict` in `pytest.ini`).

To run a single file or test:

```bash
pytest tests/test_betadocs/test_betadocs_core.py
pytest tests/test_betadocs/test_betadocs_core.py::test_function_name -v
```

### Frontend

From `frontend/`:

```bash
npm run lint      # ESLint
npx tsc --noEmit  # typecheck
npm test          # Vitest
npm run build     # production build
```

## Data migrations

One-off data migrations (e.g. backfilling a field on existing documents) live in
`backend/app/db/migrations/` and are applied automatically as part of the CI/CD
deploy — see [DEPLOYMENT.md](DEPLOYMENT.md#data-migrations) for how they run and how
to add a new one.

## Project structure

```
backend/    FastAPI app (see backend/app for the actual layout)
frontend/   Next.js app (App Router, next-intl for en/pl)
nginx/      Reverse proxy templates used in production
scripts/    Operational scripts: backup, restore, Let's Encrypt bootstrap
brand/      Brand assets: logo variants, app icons, social/OG images, motifs
video/      Remotion project for the YouTube tutorial video (see video/README.md)
.github/    CI/CD pipeline (test, lint, build, deploy)
```

`brand/` and `video/` aren't part of the app build: CI and the Docker images only use
`backend/`, `frontend/` and `nginx/`.

### Backend layout (`backend/app/`)

- `main.py` — app entry point; sets up Beanie, the MinIO bucket, the Redis cache and
  the WebSocket manager.
- `api/` — HTTP handlers per domain (routebase, betadocs, topos, chat, metadata,
  recommendations, sitemap); `api/router.py` aggregates them.
- `services/` — business logic, mirroring the endpoints.
- `models/` — Beanie documents (MongoDB collections); `schemas/` — request/response
  schemas.
- `auth/` — fastapi-users with JWT + Google OAuth (cookie `flashit_token`).
- `db/` — Mongo client, Beanie init, seeders and `migrations/`.

### Frontend layout (`frontend/`)

- `app/[locale]/` — all routes, localized (`en`, `pl`) via next-intl.
- `lib/api/` — API clients per domain; client-side calls use
  `NEXT_PUBLIC_API_BASE_URL`, server-side calls `INTERNAL_API_URL`.
- `components/` — UI grouped by domain (betadocs, topo, crag, route, chat, …).
- `messages/` — translations.
