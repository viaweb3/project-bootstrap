# Project Bootstrap

One portable agent skill and one independent reference project. The skill works without the demo. The demo runs without an agent.

| Component | Purpose |
| --- | --- |
| [Project Bootstrap](skills/project-bootstrap/SKILL.md) | Audit an existing codebase, fill gaps in project guidance, or synchronize outdated instructions. |
| [Ticket Inbox](engineering-demo/README.md) | A small HTTP service with a complete project rule set, behavioral tests and fault injection. |
| [Inventory tests](tests/test_inventory.py) | Exercise the read-only scanner on synthetic inputs and the reference project. |

## What counts as success?

A contributor can find the relevant constraint, run a meaningful check and interpret failure. Leave working guidance intact. If one link to a tested command resolves the gap, stop there. The inventory reports paths, including linked skills it did not traverse. It cannot determine which commands are safe or which requirements were approved.

## Local installation

From the repository root, link only the skill into the shared discovery directory. Keep the checkout in a stable location. If the destination already exists, inspect it before changing anything.

```sh
mkdir -p "$HOME/.agents/skills"
test ! -e "$HOME/.agents/skills/project-bootstrap" && test ! -L "$HOME/.agents/skills/project-bootstrap" && ln -s "$PWD/skills/project-bootstrap" "$HOME/.agents/skills/project-bootstrap"
```

Start a new Codex Desktop, Codex CLI, Antigravity CLI or OpenCode session in the target project. Ask in your preferred language. The agent can use local file tools without Python. The optional inventory helper and its tests use Python 3.9+ with the standard library.

## Try three requests

- “Use project-bootstrap to audit this repository. Do not edit anything or run project code.”
- “Use project-bootstrap to initialize missing project guidance. Preserve existing instructions and run safe local checks.”
- “Use project-bootstrap to refresh verification instructions after the test entry point changed. Show what you verified.”

For a reference run, open engineering-demo itself as the workspace. Its instructions and verification skill are already complete. A new initialization should leave the files unchanged.

## Check the repository

```sh
python3 -B -m unittest discover -s tests -v
python3 -B skills/project-bootstrap/scripts/inventory.py engineering-demo
cd engineering-demo
node scripts/verify.mjs
```

The last command needs Node.js 22+ and temporary loopback ports. No package installation, credentials, cloud service or scheduled job is required.

## Version control

Keep the skill, the demo and their tests together. Review the skill against the example before tagging a release. Never install the whole checkout as a global skill. This keeps the demo's project instructions and helper skills local to the demo. Machine-specific reports, global configuration, credentials and scheduler state stay outside version control.
