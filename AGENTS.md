## Source discovery

Use the [source lookup skill](.agents/skills/source-lookup/SKILL.md) from the assigned checkout. For a missing path, try `node scripts/locate-source.mjs --path 'AILadder.swift'`. For a code literal, omit `--path`. Review all matches and read the live file before editing. Stop on a checkout mismatch or denial. Run `node evals/discovery/run.mjs --baseline` to replay the wildcard failure and regression cases.
