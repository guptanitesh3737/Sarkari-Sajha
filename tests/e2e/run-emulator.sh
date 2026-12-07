#!/usr/bin/env bash
# Runs the e2e suite against the Express server (server.ts) on top of the Firebase emulators.
# Usage: tests/e2e/run-emulator.sh [extra node --test args]
set -u
cd "$(dirname "$0")/../.."
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
export PORT="${PORT:-3200}"
export SEED_ON_EMPTY=true
./node_modules/.bin/tsx server.ts > /tmp/e2e-server.log 2>&1 &
SERVER_PID=$!
# tsx spawns a child node process; stop the whole tree so the port is freed for the next run.
trap 'pkill -P $SERVER_PID 2>/dev/null; kill $SERVER_PID 2>/dev/null' EXIT
for i in $(seq 1 60); do curl -sf "http://127.0.0.1:$PORT/api/health" >/dev/null && break; sleep 1; done
BASE_URL="http://127.0.0.1:$PORT" npx tsx --test "$@" tests/e2e/api.e2e.test.ts
