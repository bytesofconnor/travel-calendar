#!/usr/bin/env bash
# Decide whether this CI run must execute lint, unit tests, build, and Playwright.
# A pull_request edited event only re-checks the body when this commit already
# has a successful CI run. Otherwise the full suite still runs.
set -euo pipefail

event_name="${GITHUB_EVENT_NAME:-}"
event_action="${EVENT_ACTION:-}"
head_sha="${HEAD_SHA:-}"
repo="${GITHUB_REPOSITORY:-}"
current_run="${GITHUB_RUN_ID:-}"
workflow_file="${WORKFLOW_FILE:-ci.yml}"
wait_seconds="${WAIT_SECONDS:-480}"
poll_seconds="${POLL_SECONDS:-10}"

if [[ "$event_name" != "pull_request" || "$event_action" != "edited" ]]; then
  echo "full=true"
  exit 0
fi

if [[ -z "$head_sha" || -z "$repo" || -z "$current_run" ]]; then
  echo "HEAD_SHA, GITHUB_REPOSITORY, and GITHUB_RUN_ID are required for edited events." >&2
  exit 2
fi

deadline=$((SECONDS + wait_seconds))

while true; do
  runs_json=$(gh api "repos/${repo}/actions/workflows/${workflow_file}/runs?head_sha=${head_sha}&per_page=30")
  other_success=$(
    jq -r --arg current "$current_run" '
      [.workflow_runs[]
        | select((.id | tostring) != $current)
        | select(.conclusion == "success")]
      | length
    ' <<<"$runs_json"
  )
  if [[ "$other_success" -gt 0 ]]; then
    echo "full=false"
    exit 0
  fi

  other_active=$(
    jq -r --arg current "$current_run" '
      [.workflow_runs[]
        | select((.id | tostring) != $current)
        | select(.status == "queued" or .status == "in_progress" or .status == "waiting" or .status == "pending" or .status == "requested")]
      | length
    ' <<<"$runs_json"
  )

  if [[ "$other_active" -eq 0 ]]; then
    echo "full=true"
    exit 0
  fi

  if [[ "$SECONDS" -ge "$deadline" ]]; then
    echo "full=true"
    exit 0
  fi

  sleep "$poll_seconds"
done
