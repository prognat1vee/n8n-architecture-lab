#!/usr/bin/env bash
# Run from the repository root with Docker and jq installed.
set -euo pipefail

temp_dir=$(mktemp -d)
container=$(docker create --network none --entrypoint node \
  -e N8N_DIAGNOSTICS_ENABLED=false -e N8N_VERSION_NOTIFICATIONS_ENABLED=false \
  -e N8N_LOG_LEVEL=info n8nio/n8n:2.48.6 -e 'setInterval(() => {}, 60000)')
cleanup() {
  docker rm -fv "$container" >/dev/null
  rm -r "$temp_dir"
}
trap cleanup EXIT

# Temporary import IDs let the CLI select each workflow by name.
for fixture in examples/*/workflow.json; do
  slug=$(basename "$(dirname "$fixture")")
  jq --arg id "${slug//-/}" '. + {id: $id}' "$fixture"
done | jq -s '.' > "$temp_dir/import.json"

docker start "$container" >/dev/null
docker cp "$temp_dir/import.json" "$container:/tmp/examples.json"
docker exec "$container" n8n import:workflow --input=/tmp/examples.json
for fixture in examples/*/workflow.json; do
  directory=$(dirname "$fixture")
  slug=$(basename "$directory")
  echo "Running $slug"
  docker exec "$container" n8n execute --id="${slug//-/}" --rawOutput > "$temp_dir/result.log" || { tail -25 "$temp_dir/result.log"; exit 1; }
  sed -n '/^{$/,/^}$/p' "$temp_dir/result.log" > "$temp_dir/result.json"
  jq -se --slurpfile expected "$directory/expected.json" '
    length == 1 and (.[0].data.resultData |
      .error == null and .runData[.lastNodeExecuted][-1].data.main[0][0].json == $expected[0])
  ' "$temp_dir/result.json" >/dev/null || { tail -25 "$temp_dir/result.log"; exit 1; }
  echo "OK $slug"
done
