#!/bin/bash
# One-time bootstrap for the first Let's Encrypt certificate.
# Run this ONCE on the production server, after DNS for $DOMAIN points at it
# and before nginx has ever successfully started with a real certificate.
#
# Usage: ./scripts/init-letsencrypt.sh
set -e

cd "$(dirname "$0")/.."

if ! command -v docker &> /dev/null; then
  echo "Error: docker is not installed." >&2
  exit 1
fi

if [ ! -f .env ]; then
  echo "Error: .env not found. Copy .env.example to .env and fill it in first." >&2
  exit 1
fi

source .env

if [ -z "$DOMAIN" ]; then
  echo "Error: DOMAIN is not set in .env" >&2
  exit 1
fi

email_arg="--register-unsafely-without-email"
if [ -n "$LETSENCRYPT_EMAIL" ]; then
  email_arg="--email $LETSENCRYPT_EMAIL"
fi

staging_arg=""
if [ "$LETSENCRYPT_STAGING" = "1" ]; then
  staging_arg="--staging"
fi

COMPOSE="docker compose -f docker-compose.prod.yml"
DATA_PATH="./certbot"
CERT_PATH="/etc/letsencrypt/live/$DOMAIN"

if [ -d "$DATA_PATH/conf/live/$DOMAIN" ]; then
  read -p "Existing certificate data found for $DOMAIN. Continue and replace it? (y/N) " decision
  if [ "$decision" != "Y" ] && [ "$decision" != "y" ]; then
    exit 0
  fi
fi

echo "### Setting up recommended TLS parameters ..."
mkdir -p "$DATA_PATH/conf"
mkdir -p "$DATA_PATH/www"

# Zapisujemy parametry bezpośrednio w skrypcie, aby uniknąć problemów z 404 z GitHub
cat << 'EOF' > "$DATA_PATH/conf/options-ssl-nginx.conf"
ssl_session_cache shared:le_nginx_SSL:10m;
ssl_session_timeout 1440m;
ssl_session_tickets off;
ssl_protocols TLSv1.2 TLSv1.3;
ssl_ciphers "ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES128-GCM-SHA256:DHE-RSA-AES256-GCM-SHA384";
ssl_prefer_server_ciphers off;
EOF

# grep, not just -e/-s: a failed download in the past could leave a non-empty
# file (e.g. GitHub's "404: Not Found" body) that still isn't valid DH params.
if ! grep -q "BEGIN DH PARAMETERS" "$DATA_PATH/conf/ssl-dhparams.pem" 2>/dev/null; then
  echo "### Generating DH parameters (this may take a while) ..."
  openssl dhparam -out "$DATA_PATH/conf/ssl-dhparams.pem" 2048
fi

echo "### Creating a dummy certificate for $DOMAIN so nginx can start ..."
mkdir -p "$DATA_PATH/conf/live/$DOMAIN"
$COMPOSE run --rm --entrypoint "\
  openssl req -x509 -nodes -newkey rsa:4096 -days 1 \
    -keyout '$CERT_PATH/privkey.pem' \
    -out '$CERT_PATH/fullchain.pem' \
    -subj '/CN=localhost'" certbot

echo "### Starting nginx ..."
$COMPOSE up -d nginx

echo "### Waiting for nginx to accept connections ..."
ready=""
for i in $(seq 1 30); do
  if curl -s -o /dev/null "http://localhost/"; then
    ready="1"
    break
  fi
  sleep 1
done
if [ -z "$ready" ]; then
  echo "Error: nginx did not start accepting connections on port 80 within 30s." >&2
  echo "Check: $COMPOSE logs nginx" >&2
  exit 1
fi

echo "### Deleting the dummy certificate for $DOMAIN ..."
$COMPOSE run --rm --entrypoint "\
  rm -rf $CERT_PATH && \
  rm -rf /etc/letsencrypt/archive/$DOMAIN && \
  rm -rf /etc/letsencrypt/renewal/$DOMAIN.conf" certbot

echo "### Requesting the real Let's Encrypt certificate for $DOMAIN ..."
$COMPOSE run --rm --entrypoint "\
  certbot certonly --webroot -w /var/www/certbot \
    $staging_arg \
    $email_arg \
    -d $DOMAIN \
    --rsa-key-size 4096 \
    --agree-tos \
    --force-renewal" certbot

echo "### Reloading nginx with the real certificate ..."
$COMPOSE exec nginx nginx -s reload

echo "Done. $DOMAIN should now be serving HTTPS with a trusted certificate."