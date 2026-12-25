#!/usr/bin/env bash
# Prints which checks a pull request needs, from the paths it changes, read
# one per line on stdin:
#
#   docs      only documentation changed: only the secret scan runs.
#   affected  only files inside the workspaces changed (documentation aside):
#             the checks run in those workspaces and every one that depends
#             on them (`pnpm affected`).
#   all       a file outside every workspace that isn't documentation changed
#             (the lockfile, the workflows, the root package.json, shared
#             configuration): every check runs, since the filter would find
#             no workspace affected.
#
# The rules: docs/design/platform.md, "The repository's layout, and affected
# workspaces". Try it: printf 'docs/a.md\napps/web/x.ts\n' | .github/scripts/scope.sh
set -euo pipefail

scope=docs
# `|| [ -n "$path" ]` keeps a last line that has no newline.
while IFS= read -r path || [ -n "$path" ]; do
  case "$path" in
    '') ;;
    *.md | docs/*) ;;
    apps/* | packages/*) scope=affected ;;
    *)
      echo all
      exit 0
      ;;
  esac
done
echo "$scope"
