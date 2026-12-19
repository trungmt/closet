# Tech debt

The patch rule's records ([HANDOFF](../HANDOFF.md) §11.3). A shortcut is a fake, a workaround, an adapter or a compatibility layer (HANDOFF §10). The build takes one only when this log records it: compared openly with the long-lived route that has a clear owner, with the bounded constraint that justifies it and the condition that removes it.

- A fake is allowed only where the real version waits on something outside the code.
- The first tier of decisions in HANDOFF §11.2 (sign-in and accounts, accounts kept apart, what is kept and where, consent, telemetry, release and undo, the environment built from code, every part's interface) takes no shortcut.
- No fake is left when the first user starts.

This log is apart from the design-debt register, [`design-debt.md`](design-debt.md). A design debt is an easier option the design chose, and may live for years with its revisit triggers. A shortcut here must go. The two were kept apart in How agents and documents work during the build, point 1.

An entry is written in the pull request that takes the shortcut. Entries are numbered TD-1, TD-2 and on, in the order taken.

## The shape of an entry

```markdown
## TD-n: <the shortcut, in a few words>

- **Taken:** <date>, ticket <#issue>, pull request <#pr>.
- **The shortcut:** what was built in place of the long-lived route.
- **The long-lived route:** what the shortcut stands in for.
- **Owning module:** the module whose long-lived route it is.
- **Bounded constraint:** what the real version waits on, outside the code, and why that justifies the shortcut now.
- **Removal condition:** what must hold for the shortcut to go.
- **Goes by:** the milestone by which it is removed.
```

## Entries

## TD-1: openapi-typescript's peer range widened to TypeScript 6.0

- **Taken:** 2026-12-19, ticket #4, pull request #<pr>.
- **The shortcut:** an override in `pnpm-workspace.yaml` (`openapi-typescript>typescript:peer`) accepts TypeScript 6.0 where openapi-typescript 7.13 declares `^5.x`. Without it, every install warns of an unmet peer.
- **The long-lived route:** a client generator whose declared range covers the repository's TypeScript.
- **Owning module:** the platform (the API client).
- **Bounded constraint:** the repository needs TypeScript 6.0 for Nest's CLI, and openapi-typescript's last release (February 2026) predates it. 6.0 keeps the compiler API the generator prints with, and the spec drift check (#5) fails if the generated client stops matching the spec.
- **Removal condition:** openapi-typescript declares TypeScript 6 or later, or the generator is replaced (`platform.md`, Choices).
- **Goes by:** the design check between milestones 9 and 10, where the generator is chosen again if openapi-typescript has not moved.
