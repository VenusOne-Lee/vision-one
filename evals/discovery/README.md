# Vision One discovery fixtures

Run `node evals/discovery/run.mjs --baseline` with Git, Node 20 or newer and zsh. The baseline uses a fixed shell command with quoted parameters to demonstrate a shallow wildcard failing before grep runs. Omit `--baseline` on machines without zsh. CI runs the regression cases without a shell dependency.

Edit `files.json` to change the temporary source tree. The runner stages one file and creates non-ignored, ignored and out-of-scope examples. Edit `cases.json` for the CLI arguments, expected paths or locations and exit codes. The other checks exercise a symlink and a wrong checkout. An empty result covers only the configured source roots. A missing temporary or generated file may have no source equivalent.

Run `node evals/discovery/run.mjs --context` to inspect the manual exercise, scoped guidance, skill and unsolved inputs. This does not run or score a model.
