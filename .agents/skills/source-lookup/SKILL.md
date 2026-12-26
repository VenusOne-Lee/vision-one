---
name: source-lookup
description: Locate Vision One source by filename or literal, including after a missing path or stale edit.
---

Start from the assigned checkout root. If there are multiple worktrees, verify your assignment first with `node scripts/check-worktree.mjs "$ASSIGNED_ROOT"`, using the absolute path supplied by the workspace. Stop on a mismatch or refusal.

```sh
node scripts/locate-source.mjs --path 'AILadder.swift'
node scripts/locate-source.mjs 'TranscriptEditor'
```

Path mode returns sorted paths containing the exact, case-sensitive fragment. Content mode returns path, line and occurrence count without file contents. Pass a single quoted argument. Git expands the configured patterns. Scope includes tracked and non-ignored untracked source in `App/Sources` (swift), `Sources` (swift), `Tests` (swift), `scripts` (py, sh).

An empty list means no match in scope. Shorten the fragment and verify whether the missing file is generated or temporary. Never create a replacement on that evidence alone. For multiple results, distinguish definitions, callers and tests. Read the current file and preserve edits. Exit 2 means the lookup failed. Do not retry a denied operation or search another checkout.
