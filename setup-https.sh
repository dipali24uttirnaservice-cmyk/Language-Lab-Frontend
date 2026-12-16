#!/usr/bin/env bash
set -euo pipefail

# Automatic local-network HTTPS setup using mkcert (no Nginx required).
# Usage:
#   bash setup-https.sh
#   SERVER_IP=192.168.250.251 FRONTEND_PORT=5002 BACKEND_PORT=5000 bash setup-https.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PARENT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
if [ -z "${BACKEND_DIR:-}" ]; then
  if [ -d "$PARENT_DIR/backend" ]; then
    BACKEND_DIR="$PARENT_DIR/backend"
  else
    BACKEND_DIR="$PARENT_DIR/Language-Lab-Bakend-Project"
  fi
fi

SERVER_IP="${SERVER_IP:-192.168.250.251}"
FRONTEND_PORT="${FRONTEND_PORT:-5002}"
if [ -z "${BACKEND_PORT:-}" ] && [ -f "$BACKEND_DIR/.env" ] && grep -qE "^PORT=" "$BACKEND_DIR/.env"; then
  BACKEND_PORT="$(grep -E "^PORT=" "$BACKEND_DIR/.env" | head -n1 | cut -d'=' -f2- | tr -d '\r"'\'' ')"
fi
BACKEND_PORT="${BACKEND_PORT:-5000}"

echo "=========================================="
echo " Language Lab - Local HTTPS Setup (mkcert)"
echo "=========================================="
echo "Server IP     : $SERVER_IP"
echo "Frontend Dir  : $SCRIPT_DIR (port $FRONTEND_PORT)"
echo "Backend Dir   : $BACKEND_DIR (port $BACKEND_PORT)"
echo ""

if ! command -v mkcert >/dev/null 2>&1; then
  echo "ERROR: mkcert is not installed or not in PATH."
  echo "Install it first, then re-run: bash setup-https.sh"
  exit 1
fi

echo "[1/5] Installing mkcert local Root CA..."
mkcert -install

echo "[2/5] Generating SSL certificate for $SERVER_IP..."
mkdir -p "$SCRIPT_DIR/certs"
mkcert \
  -cert-file "$SCRIPT_DIR/certs/cert.pem" \
  -key-file "$SCRIPT_DIR/certs/key.pem" \
  "$SERVER_IP" localhost 127.0.0.1

CA_ROOT="$(mkcert -CAROOT)"
if [ -f "$CA_ROOT/rootCA.pem" ]; then
  cp "$CA_ROOT/rootCA.pem" "$SCRIPT_DIR/certs/languagelab-rootCA.crt"
  echo "Copied Root CA for client PCs -> $SCRIPT_DIR/certs/languagelab-rootCA.crt"
fi

upsert_env() {
  local file="$1"
  local key="$2"
  local val="$3"
  touch "$file"
  if grep -qE "^${key}=" "$file"; then
    sed -i "s|^${key}=.*|${key}=${val}|" "$file"
  else
    printf "\n%s=%s\n" "$key" "$val" >> "$file"
  fi
}

echo "[3/5] Updating frontend .env..."
ENV_FILE="$SCRIPT_DIR/.env"
upsert_env "$ENV_FILE" "NEXT_PUBLIC_API_URL" "https://${SERVER_IP}:${BACKEND_PORT}/api"

if [ -d "$BACKEND_DIR" ]; then
  echo "[4/5] Copying certs & enabling HTTPS in backend..."
  mkdir -p "$BACKEND_DIR/certs"
  cp "$SCRIPT_DIR/certs/cert.pem" "$BACKEND_DIR/certs/cert.pem"
  cp "$SCRIPT_DIR/certs/key.pem" "$BACKEND_DIR/certs/key.pem"
  upsert_env "$BACKEND_DIR/.env" "ENABLE_HTTPS" "true"
  upsert_env "$BACKEND_DIR/.env" "PORT" "$BACKEND_PORT"
else
  echo "[4/5] Backend directory not found at $BACKEND_DIR (skipping)."
  echo "      Copy $SCRIPT_DIR/certs/{cert.pem,key.pem} to <backend>/certs/ and set ENABLE_HTTPS=true."
fi

echo "[5/5] Installing dependencies & building Next.js..."
cd "$SCRIPT_DIR"
npm install
npm run build

echo ""
echo "=========================================="
echo " Setup Complete!"
echo "=========================================="
echo "1. Start Backend (in $BACKEND_DIR):"
echo "     npm start   (or pm2 restart backend)"
echo ""
echo "2. Start Frontend HTTPS (in $SCRIPT_DIR):"
echo "     PORT=$FRONTEND_PORT npm run start:https"
echo ""
echo "3. Open in browser:"
echo "     https://${SERVER_IP}:${FRONTEND_PORT}"
echo ""
echo "4. To avoid browser cert warnings on student PCs, install:"
echo "     $SCRIPT_DIR/certs/languagelab-rootCA.crt"
echo "   into Trusted Root Certification Authorities."
echo "=========================================="
