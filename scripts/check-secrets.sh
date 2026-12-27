#!/usr/bin/env bash
# Scans commits for secrets with gitleaks' default rules. By default it scans
# this branch's commits not yet on origin/main, so it can run before a push;
# CI passes the pull request's or the push's range in SCAN_RANGE.
#
# gitleaks runs from its official image, pinned by digest, so every machine
# runs the same bytes. The container sees the repository read-only, gets no
# network and no environment, and prints each finding with the secret
# redacted. Dependabot can't update an image named here: bump the tag and the
# digest by hand (docs/design/platform.md).
set -euo pipefail

image=ghcr.io/gitleaks/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f
range=${SCAN_RANGE:-origin/main..HEAD}

cd "$(git rev-parse --show-toplevel)"
# gitleaks reports "no leaks found" when git can't read the range, so the
# range is counted first: an unknown one stops here, an empty one shows. The
# count goes through a variable, because `set -e` ignores a failure inside
# `$(...)` that is only an argument to another command.
count=$(git rev-list --count "$range")
echo "Scanning $count commits: $range"
exec docker run --rm --network none -v "$PWD:/repo:ro" "$image" \
  git /repo --log-opts="$range" --redact --no-banner --verbose
