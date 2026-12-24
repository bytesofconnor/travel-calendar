#!/usr/bin/env bash
# Aggregate required CI jobs into the branch-protection check named "checks".
set -euo pipefail

scope="${SCOPE_RESULT:-}"
full="${FULL_SUITE:-}"
static="${STATIC_RESULT:-}"
build="${BUILD_RESULT:-}"
playwright="${PLAYWRIGHT_RESULT:-}"

if [[ "$scope" != "success" ]]; then
  echo "scope job result: ${scope:-missing}" >&2
  exit 1
fi

if [[ "$full" != "true" ]]; then
  echo "PR body edit: this commit already has a successful CI suite."
  exit 0
fi

failed=0
for pair in "static:${static}" "build:${build}" "playwright:${playwright}"; do
  name="${pair%%:*}"
  result="${pair#*:}"
  if [[ "$result" != "success" ]]; then
    echo "${name} job result: ${result:-missing}" >&2
    failed=1
  fi
done

if [[ "$failed" -ne 0 ]]; then
  exit 1
fi

echo "Lint, unit tests, typecheck, build, and Playwright all succeeded."
