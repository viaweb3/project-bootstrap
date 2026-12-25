"""List common project evidence without reading file contents or following links."""
import argparse
import json
from pathlib import Path

GROUPS = {
    "instructions": {"AGENTS.md", "AGENTS.override.md", "GEMINI.md", "CLAUDE.md"},
    "docs": {"README.md", "CONTRIBUTING.md", "PRODUCT.md", "DESIGN.md", "SECURITY.md"},
    "manifests": {"package.json", "package-lock.json", "pnpm-lock.yaml", "yarn.lock",
                  "bun.lock", "pyproject.toml", "requirements.txt", "uv.lock", "go.mod",
                  "Cargo.toml", "pom.xml", "build.gradle", "build.gradle.kts", "Gemfile",
                  "composer.json", "Makefile", "Taskfile.yml", "justfile", "main.tf"},
    "ci": {".gitlab-ci.yml", "Jenkinsfile", "azure-pipelines.yml"},
}
SKIP = {".git", ".venv", "venv", "node_modules", "vendor", "dist", "build",
        "target", "coverage", "__pycache__", ".next", ".cache", ".terraform"}


def inventory(root):
    result = {name: [] for name in (*GROUPS, "skills", "checks", "links", "unreadable")}

    def visit(folder):
        try:
            entries = sorted(folder.iterdir())
        except OSError:
            result["unreadable"].append(folder.relative_to(root).as_posix())
            return
        for path in entries:
            name = path.name
            if name in SKIP or name.startswith(".env"):
                continue
            rel = path.relative_to(root).as_posix()
            if path.is_symlink():
                result["links"].append(rel)
                continue
            if path.is_dir():
                if name in {"test", "tests", "spec", "__tests__"}:
                    result["checks"].append(rel + "/")
                visit(path)
            elif path.is_file():
                if name == "SKILL.md":
                    result["skills"].append(rel)
                elif "/.github/workflows/" in "/" + rel and path.suffix in {".yaml", ".yml"}:
                    result["ci"].append(rel)
                elif path.stem in {"verify", "check", "acceptance", "smoke"}:
                    result["checks"].append(rel)
                else:
                    for group, names in GROUPS.items():
                        if name in names:
                            result[group].append(rel)
                            break

    visit(root)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    root = parser.parse_args().root
    if root.is_symlink() or not root.is_dir():
        parser.error("Use a real directory as the project root.")
    print(json.dumps(inventory(root), indent=2, ensure_ascii=False))
