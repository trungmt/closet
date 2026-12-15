---
name: test-proof-debt-audit
description: "Audit tests, proof routes, validators, xtask commands, CI/workflow guards, benchmark claims, artifact validation, and plan wording for proof theater and fake-pass debt: dead patterns, migration residue, source/prose/markdown proxy checks, absence or blacklist scans, mock benchmarks claiming production behavior, retired proof labels, or validators that pass when the required mechanism is absent."
---

# Test Proof Debt Audit

Use this skill to identify tests and proof machinery that protect the wrong thing:
memory of deleted patterns, migration residue, negative blacklist checks,
absence scans that should be one-shot closeout evidence instead of live law, or
happy-path proof that still passes when a required owner-owned mechanism is
absent.

Bad architecture is pedagogy. If a repo contains many official-looking fake
proof patterns, future agents will copy them. This skill audits not only
individual tests, but also precedent that teaches the wrong proof shape.

## Core Rule

Tests and proofs must protect current positive contracts.
They must also fail when the mechanism needed for the claim is absent.

Do not keep permanent tests, proof routes, xtask commands, CI guards, validators,
or docs that exist only to remember that a deleted thing must stay deleted.
Absence evidence may be used during closeout as a one-shot audit, but it must not
become a durable API, proof surface, command, or doctrine.

Validation must prove the mechanism, not evidence that someone wrote about the
mechanism. Source text, comments, headings, prose summaries, labels, marker
tokens, and test-registration strings are proxy evidence, not behavioral proof.

Default action for proof theater is delete, demote, rename, or replace with real
behavior/schema/performance validation. Do not improve fake proof by adding more
strings, regexes, comments, marker files, or prose requirements.

## Audit Workflow

1. Name the live positive contract.
   - Identify behavior/product law that should still matter in six months.
   - Identify required mechanisms: owner, state model, lifecycle, timing,
     invalidation, reset/supersession, synchronization, data-contract parity, or control surface.
   - Identify the proof that should fail if each required mechanism is absent.
   - Identify migration residue: old route names, dependency names, feature
     flags, file paths, proof labels, compatibility shims, retired formats.
   - Identify one-shot closeout evidence: `rg`, `cargo tree`,
     `cargo metadata`, diff review, generated artifact inventory.

2. Classify what each proof observes.
   - `behavior`: executes the mechanism or validates owner-visible output.
   - `contract`: parses and validates current machine-readable schema/artifact
     shape.
   - `performance`: measures the production path, or a structural-only path
     labeled honestly.
   - `proxy`: checks source text, comments, headings, filenames, labels,
     summaries, marker tokens, or prose.

   If the proof is `proxy`, it is not acceptance proof. It may be lint or
   closeout-only evidence, but it must not be the live correctness route.

3. Search for negative-residue test names and wording.
   Use repo-appropriate search tools, usually `rg`.

   ```bash
   rg -n "retired|legacy|deprecated|removed|forbidden|banned|deny|absence|no-|must not contain|does not contain|not contain|zero hits|blacklist|stale|old route|old proof|former|migration" tests xtask crates apps docs
   ```

4. Search for proof-theater proxy surfaces.

   ```bash
   rg -n "summary\\.md|contains\\(|include_str!|read_to_string|markdown|heading|Acceptance Note|Smell Disposition|proof route|proof-check|marker|hook|token|registration|IMPLEMENT_.*TEST|grep|regex" xtask crates apps docs scripts
   ```

5. Search for hardcoded dead-pattern lists.

   ```bash
   rg -n "contains\(|!.*contains|matches!\(|RETIRED|LEGACY|BLACKLIST|DENY|FORBIDDEN|no-[A-Za-z0-9_-]+|[A-Za-z0-9_-]+-free|[A-Za-z0-9_-]+-boundary" xtask tests crates apps docs
   ```

6. Inspect proof and workflow surfaces.

   ```bash
   rg -n "proof-check|cargo xtask|validate_.*artifact|run_.*scenario|help_text|DependencyCommand|guard" xtask crates apps docs
   ```

7. Classify each hit:
   - `keep`: protects a current positive contract, invariant, security rule,
     fail-closed behavior, performance-critical guarantee, or real regression risk.
   - `rewrite`: uses an old/dead fixture name but the real target is current
     parser, routing, validation, or contract behavior.
   - `delete`: only preserves a retired name, route, dependency, format, shim,
     or blacklist.
   - `demote-to-lint`: useful source/doc shape guard, but not acceptance proof.
   - `closeout-only`: useful as one-shot audit evidence but must not live in
     code, tests, CI, commands, or doctrine.
   - `escalate`: reveals missing positive contract coverage or an owner-boundary
     problem that needs a real design/proof replacement.

8. Run the Essential Mechanism Omission Test over the proof matrix:
   - If a required mechanism were removed or never implemented, would the proof
     still pass?
   - Does the proof only show a compensating workaround, wrapper, retry,
     adapter, local heuristic, or operator step?
   - Does the proof validate plan prose, logs, or counters instead of the
     owner-owned mechanism?

   Classify those as `escalate`, not as ordinary missing test coverage.

9. Run the comment-survives test:
   - Would this proof pass if the actual behavior were removed but the comments,
     headings, source strings, test names, labels, or report prose stayed?
   - If yes, classify as `delete`, `demote-to-lint`, `closeout-only`, or
     `replace`, never `keep`.

## Smell Catalog

Flag these unless there is a strong current-domain reason:

- tests named `retired_*`, `legacy_*_rejected`, `no_*`, `*_free`, or
  `*_boundary` when the subject is migration residue
- `assert!(!help.contains("old command"))`
- `assert!(!text.contains("old pattern"))`
- `assert!(source.contains("test name"))` as proof that the test executes
- validators that check `summary.md`, report prose, headings, or closeout notes
  instead of machine-readable behavior/artifact output
- source substring checks used to prove C++/Rust/Unreal behavior exists
- markdown closeout gates treated as proof of hot-path, runtime, or protocol
  correctness
- permanent `rg` zero-hit tests
- permanent `cargo tree | rg old_dependency` tests
- `RETIRED_*`, `LEGACY_*`, `DEPRECATED_*`, or blacklist registries in live code
- proof routes whose only claim is "old thing is absent"
- proof routes whose real assertion is "a string/hook/label exists"
- validators that read old artifacts only to reject old artifacts
- validators that accept unknown top-level metadata in schema-owned current
  artifacts when exact current shape is the contract
- docs that promote one-shot absence scans into future required commands
- tests that preserve old format/API examples instead of malformed current
  contract examples
- happy-path integration tests that pass even when the owner-owned mechanism is
  replaced by a local workaround
- proof routes whose acceptance wording is broader than the mechanism they
  actually exercise
- benchmarks that use local mocks or handwritten replicas while claiming
  production-path runtime behavior
- process or workflow commands named `proof` when they are actually lint,
  schema validation, prose checks, or review aids
- tests that assert a wrapper emitted something without proving the final owner,
  state machine, lifecycle, or invalidation contract exists

## Good Rewrites

Prefer positive current-contract coverage:

- Replace `old-route-not-in-help` with a test that the current supported help
  entries are complete and parse.
- Replace `legacy-format-rejected` with current-format malformed cases:
  truncation, trailing bytes, illegal current tags, missing required
  fields, stale fingerprint, wrong manifest identity, or invalid references.
- Replace `no-old-dependency` permanent tests with one-shot closeout audit
  output, unless the dependency family is a current security/license policy.
- Replace `retired-proof-fails` tests with deletion of the route and positive
  tests for the replacement proof.
- Replace `blacklist forbidden strings` with owner-boundary tests that assert
  current product, data, artifact, routing, or resource truth is produced by the
  correct owner.
- Replace source/prose/markdown proof with executed tests, parsed
  machine-readable artifacts, or measured production-path benchmarks.
- Replace mock benchmark production claims with either production-path benches or
  explicit structural-only labels and reduced claims.
- Replace catch-all `proof` naming with precise categories: test, bench,
  validate-artifact, lint, review-audit, or closeout.

## Decision Questions

Ask these for every suspect test/proof:

- If this fails in six months, does it reveal a live contract broke, or only
  that the repo no longer matches migration memory?
- Does this force the repo to keep names or concepts that should disappear?
- Is this a finite blacklist in an effectively infinite space?
- Is it proving absence instead of proving current behavior?
- Could the same value be captured by one-shot closeout evidence?
- Does it teach future readers a dead layout, route, or dependency?
- Would a positive test over the replacement contract be clearer and stronger?
- Would this proof fail if the required mechanism were completely absent?
- Is it proving the claim, or only proving that a compensating path happened to
  work?
- What exactly does it observe: behavior, contract, performance, or proxy?
- Would it pass if the behavior were deleted and only a comment/string/heading
  remained?
- Is local precedent making this look normal even though mature systems would
  delete or demote it?

## Reporting Format

Report findings first.

```text
Audit: test/proof debt

Scope:
- paths scanned:
- commands run:

Findings:
1. file:line
   Pattern:
   Observes:
   Claims:
   Why bad:
   Disconfirming scenario:
   Classification: delete | rewrite | replace | demote-to-lint | closeout-only | keep | escalate
   Replacement:

Summary:
- delete:
- rewrite:
- closeout-only:
- demote-to-lint:
- keep:
- escalate:
```

When no issues are found, say so and still name the remaining residual risk,
especially unscanned generated artifacts, docs, CI config, or proof bundles.
