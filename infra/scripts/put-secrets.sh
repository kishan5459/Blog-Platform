#!/usr/bin/env bash
# Store the app secrets in SSM Parameter Store (SecureString, free). Values are never printed.
# Reads MONGO_URI and REDIS_URL from backend/.env, asks for the rest and generates the JWT secrets.
set -euo pipefail

REGION="${AWS_REGION:-ap-south-1}"
SSM_PATH="${SSM_PATH:-/blog/prod}"
ENV_FILE="$(dirname "$0")/../../backend/.env"

TMP=$(mktemp)
trap 'rm -f "$TMP"' EXIT

from_env() { sed -n "s/^$1=//p" "$ENV_FILE" | head -1 | sed -E "s/^[\"'](.*)[\"']\$/\1/" | tr -d '\r'; }

put() { # name, value: passed through a file, so it does not show up in the process list
  [[ -n "$2" ]] || { echo "$1 is empty" >&2; exit 1; }
  printf '%s' "$2" > "$TMP"
  aws ssm put-parameter --region "$REGION" --name "$SSM_PATH/$1" --type SecureString \
    --value "file://$TMP" --overwrite --output text --query Version > /dev/null
  echo "stored $SSM_PATH/$1"
}

MONGO_URI=$(from_env MONGO_URI)
REDIS_URL=$(from_env REDIS_URL)
case "$MONGO_URI$REDIS_URL" in
  *localhost*|*127.0.0.1*) echo "backend/.env has local addresses, the server cannot reach them" >&2; exit 1 ;;
esac

read -rp "Admin email for the blog: " ADMIN_EMAIL
read -rsp "Password for the demo accounts (8+ characters): " SEED_PASSWORD; echo
[[ "${#SEED_PASSWORD}" -ge 8 ]] || { echo "Password is too short" >&2; exit 1; }
read -rp "GitHub username: " GHCR_USERNAME
read -rsp "GitHub token with only read:packages: " GHCR_TOKEN; echo

put MONGO_URI "$MONGO_URI"
put MONGO_DB_NAME "blog-prod"
put REDIS_URL "$REDIS_URL"
put JWT_ACCESS_SECRET "$(openssl rand -hex 32)"
put JWT_REFRESH_SECRET "$(openssl rand -hex 32)"
put ADMIN_EMAILS "$ADMIN_EMAIL"
put SEED_PASSWORD "$SEED_PASSWORD"
put GHCR_USERNAME "$GHCR_USERNAME"
put GHCR_TOKEN "$GHCR_TOKEN"
