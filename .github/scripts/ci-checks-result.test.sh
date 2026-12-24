#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "$0")/../.." && pwd)
script="$root/.github/scripts/ci-checks-result.sh"

SCOPE_RESULT=success FULL_SUITE=true STATIC_RESULT=success PLAYWRIGHT_RESULT=success \
  bash "$script" >/dev/null

if SCOPE_RESULT=failure FULL_SUITE=true STATIC_RESULT=success PLAYWRIGHT_RESULT=success \
  bash "$script" >/dev/null 2>&1; then
  echo "aggregator accepted a failed scope job" >&2
  exit 1
fi

if SCOPE_RESULT=success FULL_SUITE=true STATIC_RESULT=success PLAYWRIGHT_RESULT=cancelled \
  bash "$script" >/dev/null 2>&1; then
  echo "aggregator accepted a cancelled Playwright job" >&2
  exit 1
fi

if SCOPE_RESULT=success FULL_SUITE=true STATIC_RESULT=failure PLAYWRIGHT_RESULT=success \
  bash "$script" >/dev/null 2>&1; then
  echo "aggregator accepted a failed static job" >&2
  exit 1
fi

SCOPE_RESULT=success FULL_SUITE=false STATIC_RESULT=skipped PLAYWRIGHT_RESULT=skipped \
  bash "$script" >/dev/null

echo "ci-checks-result.sh tests passed."
