#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${ROOT_DIR}"

PORT="${WORKBENCH_PORT:-10000}"
BIND="${WORKBENCH_BIND:-127.0.0.1}"

mkdir -p data/sandbox_root/workspace/scripts \
         data/sandbox_root/artifacts \
         data/rea_env \
         data/camoufox_cache

# Persist a stable random internal HMAC token in .env so direct `docker compose up` also shares it
ENV_FILE="${ROOT_DIR}/.env"
TOKEN_FILE="${ROOT_DIR}/data/.internal_token"
if [ ! -f "${ENV_FILE}" ]; then
  if [ -f "${TOKEN_FILE}" ]; then
    TOKEN_VAL="$(cat "${TOKEN_FILE}")"
  else
    # A finite read avoids SIGPIPE from tr | head under set -o pipefail.
    TOKEN_VAL="awb_$(od -An -N 32 -tx1 /dev/urandom | tr -d '[:space:]')"
  fi
  umask 077
  printf 'WORKBENCH_INTERNAL_TOKEN=%s\nWORKBENCH_BIND=%s\nWORKBENCH_PORT=%s\n' "${TOKEN_VAL}" "${BIND}" "${PORT}" > "${ENV_FILE}"
fi

echo "[jinghong] Starting pure Docker 3-container stack (sandbox + proxy-gateway + workbench)..."
docker compose -f compose.yaml up -d --build
echo "[jinghong] Web Console is ready at http://${BIND}:${PORT}"
