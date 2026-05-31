#!/usr/bin/env bash
# ============================================================
# DEPLOY.sh — ship AI Data Extractor to Vercel (mock mode)
# ------------------------------------------------------------
# Verifies the build locally, then deploys to Vercel. The public
# demo runs keyless in mock mode (pinned in vercel.json), so there
# are NO environment variables to configure.
#
#   ./DEPLOY.sh         -> preview deploy (a shareable *.vercel.app URL)
#   ./DEPLOY.sh prod    -> production deploy
#
# First run: the Vercel CLI will prompt you to log in and link the
# project. Just accept the defaults (Next.js is auto-detected).
# ============================================================
set -euo pipefail

cd "$(dirname "$0")"

cyan()  { printf "\033[36m%s\033[0m\n" "$1"; }
green() { printf "\033[32m%s\033[0m\n" "$1"; }
red()   { printf "\033[31m%s\033[0m\n" "$1"; }

TARGET="${1:-preview}"

# --- 1. Dependencies ----------------------------------------
if [ ! -d node_modules ]; then
  cyan "› Installing dependencies (npm install)…"
  npm install
fi

# --- 2. Verify it actually builds before we ship ------------
cyan "› Typechecking (tsc --noEmit)…"
npm run typecheck

cyan "› Production build (next build)…"
npm run build
green "✓ Local build is clean."

# --- 3. Ensure the Vercel CLI is available ------------------
if ! command -v vercel >/dev/null 2>&1; then
  cyan "› Vercel CLI not found. Running via npx (no global install)."
  VERCEL="npx --yes vercel"
else
  VERCEL="vercel"
fi

# --- 4. Deploy ----------------------------------------------
# vercel.json pins LLM_PROVIDER=mock, so the public deploy is keyless.
if [ "$TARGET" = "prod" ] || [ "$TARGET" = "production" ]; then
  cyan "› Deploying to PRODUCTION…"
  $VERCEL deploy --prod
else
  cyan "› Deploying a PREVIEW (pass 'prod' to go to production)…"
  $VERCEL deploy
fi

green "✓ Deployed. Copy the printed URL — that is your live portfolio link."
echo  "  (Runs in mock mode: works publicly with no API key.)"
