# Where guidance belongs

Use the first suitable owner. A missing filename alone is never a gap.

- **One non-obvious constraint or command** — use the nearest existing instructions. Create AGENTS.md only when no suitable entry point exists. Keep package-specific details in the package.
- **Repeatable multi-step verification** — extend the runbook. If none exists, consider .agents/skills/verify/SKILL.md with YAML name `verify` and a project-specific description. Give the working directory, prerequisites, command, observable success, one meaningful failure and cleanup. A green exit with zero selected tests proves nothing.
- **Durable decisions** — record only confirmed compatibility rules, design rationale or trust boundaries in the relevant contract or decision record. Link instead of copying. Never infer approval from existing behavior.
