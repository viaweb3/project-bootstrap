# Project Bootstrap

[![skills.sh](https://img.shields.io/badge/skills.sh-install-black)](https://skills.sh/viaweb3/project-bootstrap)

Audit and refresh AGENTS.md and verification instructions for coding agents. Compare documented commands with tests and CI, then fix only the gaps you find.

**A successful bootstrap can leave zero files changed.** If your repository already explains what matters, how to verify a change, and how to diagnose a failure, the agent should leave it alone.

[Read the skill](skills/project-bootstrap/SKILL.md) · [Explore the demo](engineering-demo/README.md) · [MIT license](LICENSE)

## What it does

Suppose your team renamed `make test` to `make check`, but a package's `AGENTS.md` still points to the old target. Project Bootstrap asks the agent to trace the Makefile, confirm which tests run, and correct the stale reference. The rest of the team's notes stay intact.

| Mode | Example request | Expected behavior |
| --- | --- | --- |
| **Audit** | “Use project-bootstrap to audit this repository.” | Read only. Report gaps with file paths. Do not run project code. |
| **Initialize** | “Use project-bootstrap to set up guidance for this package.” | Fill demonstrated gaps, reuse existing docs, and run relevant safe checks. |
| **Refresh** | “Use project-bootstrap to refresh verification instructions after the test command changed.” | Update only the passages that the evidence invalidates. |

Unclear requests default to audit. The skill gives instructions to your agent. Your client's permissions and sandbox control what the agent can actually do.

## Install

Choose one installation method. If you already have a manual checkout linked to your agent, keep using it to avoid replacing the link.

### Skills CLI

Install globally and select your agents when prompted.

```sh
npx skills add viaweb3/project-bootstrap -g
```

For a single project, omit `-g` and run the command at the project root. The CLI discovers only `project-bootstrap` and skips the demo skills.

### Manual install (v0.1.2)

For Codex Desktop, Codex CLI, Antigravity CLI (agy) and OpenCode, link the skill into `~/.agents/skills`. On macOS or Linux, run this where you want to keep the checkout.

```sh
git clone --branch v0.1.2 --depth 1 https://github.com/viaweb3/project-bootstrap.git &&
cd project-bootstrap &&
mkdir -p "$HOME/.agents/skills" &&
(
  dest="$HOME/.agents/skills/project-bootstrap"
  if [ -e "$dest" ] || [ -L "$dest" ]; then
    echo "Already exists: $dest. Inspect it before making changes."
    exit 1
  fi
  ln -s "$PWD/skills/project-bootstrap" "$dest"
)
```

Keep the checkout in place while using the link. If symbolic links are unavailable, copy the `skills/project-bootstrap` directory into your client's skills directory. The installed folder should contain `SKILL.md` directly.

### Start a session

Open a new agent session in the repository you want to inspect. Ask it to use `project-bootstrap` in your preferred language. If discovery fails, check the installed path and your client's project trust settings.

## Try it on a working project

Open [engineering-demo](engineering-demo/README.md) as the workspace and ask:

> Use project-bootstrap to audit this project. Where is the legacy client contract documented? Which command verifies it? Report gaps without changing files or running code.

The agent should find the [product contract](engineering-demo/docs/PRODUCT.md) and the [verification skill](engineering-demo/.agents/skills/verify/SKILL.md). The demo already has working guidance. To check it yourself, run the following from the repository root with Node.js 22+ and permission to bind temporary loopback ports.

```sh
cd engineering-demo
node scripts/verify.mjs
```

The suite runs regression tests and independent HTTP checks. It then deliberately changes an HTTP 415 response to 200. Expect failure lines during that exercise. A successful run ends with `CONTROL PASS`, a documentation check, and `Local verification passed`. No dependency installation or external service is required.

## Design principles

- **Prefer executable evidence.** Verify that the intended tests ran. Distinguish skipped tests, blocked checks, and failures.
- **Keep one source of truth.** Link to a working runbook instead of duplicating it. Keep package-specific rules in the package.
- **Make the smallest useful change.** Preserve existing edits and conventions. Repeating the same request against unchanged evidence should produce no further edits.

The [writing guide](skills/project-bootstrap/references/authoring.md) explains when a single instruction is enough and when a dedicated verification skill helps.

## Optional inventory and tests

The skill works with ordinary file tools. For a quick index of common paths, use Python 3.9+ and the standard library. Run these commands from the repository root.

```sh
python3 -B skills/project-bootstrap/scripts/inventory.py engineering-demo
python3 -B -m unittest discover -s tests -v
```

The inventory lists Markdown under docs directories, common test files alongside source code, runner configurations and other entry points. It skips generated directories and reports symbolic links without traversing them. It reads paths and Git index metadata, never project file contents.

When Git is available, `untracked` lists discovered files and links absent from the current index, including ignored files. A null value means tracking is unknown. A staged file can still be missing from a fresh clone. Subdirectories with their own .git marker appear under `nested_repos`. Scan them separately to use their own index. Inspect test selection and hooks before running commands. Compare local instructions with CI, including checks that rewrite files or need external services.

## License

Released under the [MIT License](LICENSE).
