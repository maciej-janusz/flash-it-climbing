# Production deployment

This covers going live behind nginx + Let's Encrypt on a single server, using
`docker-compose.prod.yml`. Local development keeps using `docker-compose.yml`
as before — nothing here changes that.

## Prerequisites

- A server (VPS) with Docker and the Docker Compose plugin installed.
- A domain name, with an A record pointing `DOMAIN` at the server's public IP.
- Ports 80 and 443 open/forwarded to the server.

## One-time setup

1. Clone the repo onto the server and `cd` into it.
2. Copy `.env.example` to `.env` and fill in real values. In particular:
   - `DOMAIN` — your domain, e.g. `flashit.app`.
   - `API_BASE_URL`, `NEXT_PUBLIC_API_BASE_URL`, `FRONTEND_URL`, `NEXT_PUBLIC_SITE_URL`
     — all set to `https://<DOMAIN>` (frontend and backend share one origin in
     prod). `API_BASE_URL` specifically also controls the cookie `Secure` flag
     and the Sentry environment tag — leaving it as `http://` in production
     means session cookies aren't marked Secure.
   - `S3_PUBLIC_URL` — also `https://<DOMAIN>` (media is proxied under
     `/{S3_BUCKET_NAME}/` on the same domain, see `nginx/templates/default.conf.template`).
   - All secrets (`AUTH_SECRET`, `MONGO_PASSWORD`, `MINIO_ROOT_PASSWORD`,
     `S3_SECRET_KEY`, etc.) — generate real values, don't keep the dev defaults.
   - `LETSENCRYPT_EMAIL` — recommended, so you get renewal/expiry notices.
3. Start everything except nginx and certbot, and wait for it to be healthy:
   ```bash
   docker compose -f docker-compose.prod.yml up -d --build mongodb redis minio backend frontend
   docker compose -f docker-compose.prod.yml ps   # wait for backend to show "healthy"
   ```
4. Bootstrap the TLS certificate (one-time; creates a dummy cert so nginx can
   start, requests the real one from Let's Encrypt, then reloads):
   ```bash
   ./scripts/init-letsencrypt.sh
   ```
   Set `LETSENCRYPT_STAGING=1` in `.env` first if you want to do a dry run
   against Let's Encrypt's staging environment (untrusted cert, no rate limits)
   before requesting a real one.
5. Start the renewal loop:
   ```bash
   docker compose -f docker-compose.prod.yml up -d certbot
   ```
6. Visit `https://<DOMAIN>` and confirm it loads over HTTPS.

## Day-to-day

- Deploy a new version: `git pull && docker compose -f docker-compose.prod.yml up -d --build backend frontend`
- Certificates renew automatically (certbot checks every 12h, renews when
  <30 days remain); nginx reloads itself every 12h to pick up any renewal.
- Logs: `docker compose -f docker-compose.prod.yml logs -f <service>`

## What nginx routes where

See `nginx/templates/default.conf.template`. In short: `/auth/`, `/v1/`
(including the `/v1/chat/ws` WebSocket), and `/health` go to the backend;
`/{S3_BUCKET_NAME}/` goes to MinIO; everything else goes to the Next.js
frontend. This was verified against the live dev stack (all five paths
return identical responses whether hit directly or through nginx, including
the WebSocket upgrade handshake).

## Backend behind a proxy

`docker-compose.prod.yml` starts uvicorn with `--proxy-headers --forwarded-allow-ips='*'`
so it trusts nginx's `X-Forwarded-For`/`X-Forwarded-Proto` headers. This matters
for more than logging: the per-IP rate limits (login, register, password reset,
report creation) key off `request.client.host`. Without `--proxy-headers`,
every request behind nginx would show up as nginx's internal container IP,
turning those "5 per minute per visitor" limits into "5 per minute total,
shared by every visitor on the site." Safe to trust `*` here specifically
because the backend container publishes no ports of its own — nginx is the
only thing on the docker network that can reach it.
