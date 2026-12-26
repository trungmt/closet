#!/usr/bin/env bash
# Fails when the generated files given as arguments differ from the commit:
# changed, deleted, or never committed. Run it right after regenerating them,
# as `pnpm check:spec` does (ADR 0007: the committed spec matches the code).
#
# `git status --porcelain`, not `git diff --exit-code`: a file the commit
# deleted comes back from the generator as untracked, which `git diff` doesn't
# show. Kubernetes' hack/lib/verify-generated.sh checks the same way.
set -euo pipefail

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
