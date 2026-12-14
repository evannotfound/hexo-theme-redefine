#!/usr/bin/env bash
set -euo pipefail

before=$1
after=$2
if [[ "$before" =~ ^0+$ ]]; then
  before=$(git hash-object -t tree /dev/null)
fi
git diff --no-renames --name-only -z "$before" "$after" > "$RUNNER_TEMP/staging-paths"

demo=false
docs=false
while IFS= read -r -d '' file; do
  case "$file" in
    package.json|pnpm-lock.yaml|pnpm-workspace.yaml|.github/workflows/staging.yml|.github/scripts/staging-paths.sh)
      demo=true; docs=true ;;
    _config.yml|languages/*|layout/*|styles/*|source/*|scripts/*|dev/*|.github/actions/build-demo/*)
      demo=true ;;
    docs/*|.github/actions/build-docs/*)
      docs=true ;;
  esac
done < "$RUNNER_TEMP/staging-paths"
printf 'demo=%s\ndocs=%s\n' "$demo" "$docs"
