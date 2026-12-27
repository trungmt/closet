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
# It fails on a file directly in apps/ or packages/, which hold only workspace
# folders.
#
# The rules: docs/design/platform.md, "The repository's layout, and affected
# workspaces". Try it: printf 'docs/a.md\napps/web/x.ts\n' | .github/scripts/scope.sh
set -euo pipefail

scope=docs
# `|| [ -n "$path" ]` keeps a last line that has no newline.
while IFS= read -r path || [ -n "$path" ]; do
  case "$path" in
    '') ;;
    # Fail-safe: a path is documentation only if it matches here, and no check
    # reads it. Prettier skips markdown and docs/ (.prettierignore), no code or
    # test opens a .md file, and every workspace is private, so a README in
    # apps/ or packages/ ships nowhere. Move a pattern out of this line when
    # one of those stops being true.
    *.md | docs/*) ;;
    # Inside a workspace folder: pnpm's filter finds that workspace and its
    # dependents. A folder here with no package.json is no workspace: the
    # filter selects nothing, and `pnpm affected` fails rather than pass.
    apps/*/* | packages/*/*) scope=affected ;;
    # apps/ and packages/ hold only workspace folders (the user, 2026-12-27).
    # A file directly in them belongs to no workspace, and nothing here knows
    # what reads it: the run stops until the file moves.
    apps/* | packages/*)
      echo "$path: apps/ and packages/ hold only workspace folders. Move it into a workspace, or to the root." >&2
      exit 1
      ;;
    # Anything else (the lockfile, the workflows, the root configuration)
    # belongs to no workspace, and the filter would select none: every check.
    *)
      echo all
      exit 0
      ;;
  esac
done
echo "$scope"
