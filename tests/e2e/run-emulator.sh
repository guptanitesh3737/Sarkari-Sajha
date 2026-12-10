#!/usr/bin/env bash
# Runs the e2e suite against the Cloudflare Worker (`wrangler dev`, local) on top of the Firebase emulators.
# Usage (inside emulators:exec, see README.md): tests/e2e/run-emulator.sh [extra node --test args]
set -u
cd "$(dirname "$0")/../.."
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
export PORT="${PORT:-8792}"
# Sample data (vacancies, quizzes, categories...) into the emulator; never touches the live project.
GCLOUD_PROJECT=sarkari-sanjha npx tsx scripts/seed.ts > /tmp/e2e-seed.log 2>&1 || { echo "seed failed"; tail -5 /tmp/e2e-seed.log; }
# Fresh local KV/cache each run, so nothing cached by an earlier run leaks in.
STATE_DIR="$(mktemp -d)"
./node_modules/.bin/wrangler dev --local --persist-to "$STATE_DIR" --port "$PORT" --ip 127.0.0.1 \
  --var "FIRESTORE_EMULATOR_HOST:$FIRESTORE_EMULATOR_HOST" \
  --var "FIREBASE_AUTH_EMULATOR_HOST:$FIREBASE_AUTH_EMULATOR_HOST" \
  --var "OTP_DEV_ECHO:true" --var "ZEPTOMAIL_TOKEN:" --var "AI_DAILY_LIMIT:${AI_DAILY_LIMIT:-50}" \
  --var "ADMIN_MFA_KEY:$(openssl rand -base64 32)" --var "ADMIN_PATH:e2eadminpath" \
  > /tmp/e2e-worker.log 2>&1 &
SERVER_PID=$!
trap 'pkill -P $SERVER_PID 2>/dev/null; kill $SERVER_PID 2>/dev/null; rm -rf "$STATE_DIR"' EXIT
for i in $(seq 1 90); do curl -sf "http://127.0.0.1:$PORT/api/health" >/dev/null && break; sleep 1; done
BASE_URL="http://127.0.0.1:$PORT" npx tsx --test "$@" tests/e2e/api.e2e.test.ts tests/e2e/otp.e2e.test.ts
