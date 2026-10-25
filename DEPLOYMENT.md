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
   - `DOMAIN` — your domain, e.g. `flash-it-climbing.com`.
   - `API_BASE_URL`, `NEXT_PUBLIC_API_BASE_URL`, `FRONTEND_URL`, `NEXT_PUBLIC_SITE_URL`
     — all set to `https://<DOMAIN>` (frontend and backend share one origin in
     prod). `API_BASE_URL` specifically also controls the cookie `Secure` flag
     and the Sentry environment tag — leaving it as `http://` in production
     means session cookies aren't marked Secure.
   - `S3_PUBLIC_URL` — also `https://<DOMAIN>` (media is proxied under
     `/{S3_BUCKET_NAME}/` on the same domain, see `nginx/templates/default.conf.template`).
   - `MEDIA_URL` — the same value as `S3_PUBLIC_URL`. It is what allows the frontend to
     optimize uploaded images; see "Image optimization" below.
   - All secrets (`AUTH_SECRET`, `MONGO_PASSWORD`, `MINIO_ROOT_PASSWORD`,
     `S3_SECRET_KEY`, etc.) — generate real values, don't keep the dev defaults.
   - `LETSENCRYPT_EMAIL` — recommended, so you get renewal/expiry notices.
   - `SESSION_LIFETIME_SECONDS` — how long a login lasts. Default 604800 (7 days).
     One value drives both the JWT lifetime and the session cookie's max-age; they are
     never set separately, because a cookie outliving its token makes every request 401
     with no visible cause. There is no refresh flow, so this is a hard cliff rather
     than a renewal window: when it passes the user is logged out mid-task. Session
     tokens are stateless and cannot be revoked — logging out only clears the cookie —
     so this is also how long a stolen token stays usable. Weigh both before raising it.

   The backend refuses to start if it detects a production configuration
   (`API_BASE_URL` on https) still carrying dev placeholders — an unset or
   example `AUTH_SECRET`, a default `MONGO_PASSWORD` or `S3_SECRET_KEY`, or a
   non-https `FRONTEND_URL`. The error names each offending setting.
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
7. Wire up automatic deployment — see the next section. Not required to go live: skip
   it and use the manual command under "Day-to-day" until you're ready.

## Automatic deployment (CI/CD)

`.github/workflows/ci.yml` has a `deploy` job that runs after every other job
(tests, typecheck, lint, both Docker builds, the nginx template check) passes
on a push to `main`. It SSHes into the server and runs:

```bash
git pull origin main
docker compose -f docker-compose.prod.yml build backend
docker compose -f docker-compose.prod.yml run --rm -T backend python -m scripts.run_migrations
docker compose -f docker-compose.prod.yml up -d --build --remove-orphans
```

The migration step runs the new code's data migrations (see
["Data migrations"](#data-migrations) below) against the still-live database, using
the backend image that was just built but before any container is replaced — the old
backend keeps serving traffic throughout. `set -e` at the top of the script means a
failing migration aborts the deploy right there: the old containers are left running
rather than being cut over onto unmigrated data. Already-applied migrations are
skipped, so this step is a no-op (a few hundred milliseconds) on a deploy that adds no
new migration.

The server's `.env` is never touched — it's gitignored, so `git pull` can't
reach it. `develop` pushes still run every check but never deploy.

One-time setup, before this does anything:

1. On the server, create a **dedicated deploy user** rather than using root or
   your own account — its only job is running this pull+rebuild, so a leaked
   key should not hand over the whole box:
   ```bash
   sudo useradd -m -s /bin/bash deploy
   sudo usermod -aG docker deploy   # so it can run `docker compose` without sudo
   ```
2. Generate a key pair **just for this** (not your personal SSH key — if this
   one ever leaks, you want to revoke it without losing access yourself):
   ```bash
   ssh-keygen -t ed25519 -f deploy_key -N ""
   ```
3. Put the public half on the server, for the `deploy` user:
   ```bash
   ssh-copy-id -i deploy_key.pub deploy@<server-ip>
   ```
4. Make sure the repo actually exists at the path the deploy user can reach
   (clone it there if step 1 of "One-time setup" above was done as a
   different user), owned by `deploy`.
5. In the GitHub repo, add four secrets (Settings → Secrets and variables →
   Actions):

   | Secret | Value |
   |---|---|
   | `DEPLOY_HOST` | server IP or hostname |
   | `DEPLOY_USER` | `deploy` |
   | `DEPLOY_SSH_KEY` | contents of `deploy_key` (the private half) |
   | `DEPLOY_PATH` | absolute path to the repo on the server |

From the next push to `main`, a passing pipeline deploys itself. Watch the
Actions tab for the first run — a failure there almost always means one of
the four secrets above, or the deploy user's `docker` group membership.

## Data migrations

One-off data migrations — backfilling a field on existing documents, reshaping an
embedded structure, anything that has to touch data already in Mongo rather than just
new writes going forward — live in `backend/app/db/migrations/`, one module per
migration (`m0001_backfill_item_ids.py`, `m0002_...`, numbered in the order they must
run). Each module exposes a `NAME` and an `async def run()`.

`backend/scripts/run_migrations.py` discovers every module in that folder, checks the
`applied_migrations` collection (one document per migration that has already run,
written by the runner itself right after `run()` returns), and executes only the ones
missing from it, in filename order. This is what the CI/CD deploy step above calls —
it is also what makes that step idempotent and safe to run on every deploy.

To add a new migration:

1. Create `backend/app/db/migrations/m0002_<description>.py` with `NAME =
   "0002_<description>"` and an `async def run() -> None:` that does the work.
2. Write it to be safe to re-run: the runner won't normally re-run an applied
   migration, but a migration should still tolerate manual re-invocation (e.g. after a
   deploy failed partway through) without corrupting data — the existing
   `m0001_backfill_item_ids.py` is a template for this (it recomputes rather than
   assumes a document hasn't been touched).
3. That's it — the next deploy picks it up automatically. No registration step, no
   separate manifest to update.

To run migrations manually (e.g. locally, or against production out-of-band):

```bash
docker compose exec backend python -m scripts.run_migrations          # dev
docker compose -f docker-compose.prod.yml exec backend python -m scripts.run_migrations  # prod
```

## `NEXT_PUBLIC_*` is baked in at build time

Next.js inlines every `NEXT_PUBLIC_*` value into the browser bundle when
`npm run build` runs, so these reach the frontend as **build args**, not runtime
env vars — see the `args:` block on the `frontend` service in
`docker-compose.prod.yml`. Two consequences:

- Changing `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SITE_URL`,
  `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_GA_MEASUREMENT_ID` or the external links
  (`NEXT_PUBLIC_BETA_TUTORIAL_URL`, `NEXT_PUBLIC_TOPO_TUTORIAL_URL`,
  `NEXT_PUBLIC_SOCIAL_*_URL`) requires `--build` on the frontend. A plain restart
  keeps the old value.
- Leaving one unset used to produce an image that looked fine while sending every
  visitor's API call to their own machine. `docker-compose.prod.yml` now declares the
  three load-bearing ones with Compose's `:?` form, so a missing value stops the build
  with a message naming the variable instead. `SENTRY_AUTH_TOKEN` is a build arg too,
  but only in the discarded builder stage — it is never part of the shipped image.

## Image optimization

Uploaded media is served through Next.js's image optimizer, which resizes to the width
the device actually needs and re-encodes to WebP. Measured against the current bucket,
this takes the full-size imagery behind beta pages from **37.7 MB to 2.0 MB** — a 95%
reduction, and the single largest scheme drops from 6.0 MB to 201 KB on a phone.

Two things make it work, and both are easy to get wrong:

- **`MEDIA_URL` must be set, and must be a build arg.** It has to match `S3_PUBLIC_URL`
  (in production, `https://<DOMAIN>`). The optimizer only fetches from hosts it lists
  explicitly, and that allowlist is resolved into the build manifest — a runtime env
  var arrives too late. If it is wrong, images 400 with `"url" parameter is not allowed`.
- **Optimization is only on when `MEDIA_URL` is https.** Development serves the original
  files instead, because MinIO there is `localhost:9000` — an address the frontend
  container cannot reach and that Next rejects as loopback.

The `image_cache` volume holds the encoded variants. It is deliberately a named volume
rather than part of the image, so redeploying does not throw away every encode. Nothing
breaks if you remove it; the next viewer of each image just pays for the re-encode.

Never widen `images.remotePatterns` to a wildcard host. With the optimizer enabled,
every listed host is one that `/_next/image` will fetch on behalf of any caller, so a
wildcard turns the route into an open proxy.

## Backups

Mongo and MinIO live in named Docker volumes. Nothing outside this machine holds a copy
of them, so a dead disk — or one `docker volume rm` — is the end of the data.
`scripts/backup.sh` is the answer to that; set it up on day one, not after the first
scare.

```bash
./scripts/backup.sh                 # writes backups/<UTC timestamp>/
```

It runs against a live stack: nothing is stopped, nothing is written to the volumes. Each
run produces one directory holding three files — `mongo.archive.gz` (a gzipped
`mongodump` of the application database), `minio.tar.gz` (the whole media volume) and
`manifest.txt` (when, from which host, which database name, which image versions, which
commit).

Both halves land in the same directory on purpose. A restore has to pair a database with
the bucket state it belongs to: a Monday dump against a Friday bucket gives you beta
documents pointing at objects that were never uploaded, and objects nothing references.

Snapshots older than 14 days are pruned; override with `RETENTION_DAYS`. The directory is
created `0700` and the files `0600` — the dump contains every user record in the database.

### Run it on a schedule

```bash
crontab -e
# 03:17 every night, into a directory on a different disk if you have one
17 3 * * * cd /srv/flashit && ./scripts/backup.sh /mnt/backups/flashit >> /var/log/flashit-backup.log 2>&1
```

A snapshot sitting on the same disk as the volumes it came from protects you against a bad
migration, not against the disk. Copy it off the machine — `rclone`, `restic`, `aws s3
sync`, a second server, whatever you already run. That step is deliberately not in the
script: where the copies go is your decision, and a half-guessed remote is worse than none.

### Restoring

```bash
./scripts/restore.sh backups/2026-08-20T18-32-42Z
```

**This drops the current database and media bucket.** It asks you to type the word
`restore` before doing anything (`--yes` skips the prompt for scripted use), refuses a
snapshot whose archives fail their integrity check, and takes a snapshot of the current
state into `backups/pre-restore/` first — restoring the wrong directory is the likeliest
way to use this badly, and that snapshot is what makes it recoverable. Pass
`--skip-pre-backup` only when you are certain.

It stops the frontend and backend for the duration so nothing writes into a half-restored
database, and stops MinIO for the bucket swap — MinIO caches object metadata, so replacing
files underneath a running server leaves it serving entries for objects that are gone.

If the snapshot was taken from a differently named database, the manifest records which,
and the restore remaps it onto the current `MONGO_DB` rather than silently producing an
empty application.

A restored snapshot carries its own `applied_migrations` collection, frozen at backup
time — so if the currently deployed code expects a migration applied after that backup,
it will correctly show as not-yet-applied post-restore. Run `docker compose -f
docker-compose.prod.yml exec backend python -m scripts.run_migrations` after any restore
to bring the restored data back in line with the running code (see
["Data migrations"](#data-migrations)).

### Check that it works

A backup you have never restored is a guess. Once, on a staging box or a throwaway stack:

```bash
COMPOSE_FILE=docker-compose.yml ./scripts/restore.sh backups/<snapshot>
```

then open the app and confirm the routes, betas and images are there.

## Day-to-day

- Deploy a new version: push to `main` — see "Automatic deployment" above. If CI/CD
  isn't wired up yet, or you need to deploy without going through it, do it manually
  from the server, in the same order the pipeline uses (build, migrate, then cut over):
  ```bash
  git pull
  docker compose -f docker-compose.prod.yml build backend
  docker compose -f docker-compose.prod.yml run --rm -T backend python -m scripts.run_migrations
  docker compose -f docker-compose.prod.yml up -d --build backend frontend
  ```
- Every third-party image is pinned to an exact version. Upgrading one is a deliberate
  edit to `docker-compose.prod.yml`, and Mongo in particular wants its
  [release notes](https://www.mongodb.com/docs/manual/release-notes/) read first — a major
  jump can refuse to start on existing data files. Take a backup before any such bump.
- Certificates renew automatically (certbot checks every 12h, renews when
  <30 days remain); nginx reloads itself every 12h to pick up any renewal.
- Logs: `docker compose -f docker-compose.prod.yml logs -f <service>`
  Every service is capped at 3 × 10 MB by the `x-logging` anchor at the top of the compose
  file, so no amount of traffic can fill the disk with them. The flip side is that they are
  a short window, not an archive — anything you need to keep, ship out.
- Back up: `./scripts/backup.sh` (see Backups above; put it in cron)

## What is exposed in production

- `/docs`, `/redoc` and `/openapi.json` are served only when `API_BASE_URL` is
  not https, i.e. in development. The production API does not publish its schema.
- Uploaded media is proxied from MinIO under `/{S3_BUCKET_NAME}/` with
  `Content-Security-Policy: default-src 'none'; sandbox` and `nosniff`. The
  backend re-encodes every upload through Pillow and derives the stored
  `Content-Type` from the decoded format, so the bucket only ever holds plain
  raster images — vector/markup formats such as SVG are rejected outright.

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
