#!/usr/bin/env bash
# Regenerates the files given as arguments with `pnpm generate`, then fails
# when they differ from the commit: changed, deleted, or never committed
# (ADR 0007: the committed spec matches the code). `pnpm check:spec` runs it.
#
# The files are deleted first, so each must be written again: a generator
# that moved its output elsewhere leaves its old file deleted, and the check
# fails, where comparing the old file with itself would pass.
#
# `git status --porcelain`, not `git diff --exit-code`: a file the commit
# deleted comes back from the generator as untracked, which `git diff` doesn't
# show. Kubernetes' hack/lib/verify-generated.sh checks the same way.
set -euo pipefail

rm -f -- "$@"
pnpm generate

changes=$(git status --porcelain -- "$@")
if [ -n "$changes" ]; then
  {
    echo "Generated files differ from the commit:"
    echo "$changes"
    echo
    git --no-pager diff -- "$@"
    echo
    echo "Run \`pnpm generate\` and commit the result."
  } >&2
  exit 1
fi
echo "Generated files match the commit: $*"
