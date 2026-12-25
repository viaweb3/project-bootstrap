"""List common project evidence without reading file contents or following links."""
import argparse
import json
import os
import re
import subprocess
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


TEST = re.compile(r"(?:\.(?:test|spec|e2e-spec)\.[cm]?[jt]sx?|_test\.(?:go|py)|^test_.*\.py)$")
CONFIG = re.compile(r"^(?:jest(?:[.-][\w.-]+)?|vitest\.config|playwright\.config)\.(?:[cm]?[jt]s|json)$")


def index_paths(root):
    """Return relative index paths, or None when tracking cannot be determined."""
    try:
        data = subprocess.check_output(
            ["git", "-C", root, "--no-optional-locks", "-c", "core.fsmonitor=false",
             "ls-files", "--cached", "-z", "--", "."],
            stderr=subprocess.DEVNULL,
            env={k: v for k, v in os.environ.items() if not k.startswith("GIT_")},
        )
    except (OSError, subprocess.CalledProcessError):
        return None
    return set(os.fsdecode(data).split("\0"))


def inventory(root):
    groups = (*GROUPS, "skills", "checks", "test_files", "test_configs", "nested_repos", "links", "unreadable")
    result = {name: [] for name in groups}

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
                if os.path.lexists(path / ".git"):
                    result["nested_repos"].append(rel + "/")
                    continue
                if name in {"test", "tests", "spec", "__tests__"}:
                    result["checks"].append(rel + "/")
                visit(path)
            elif path.is_file():
                if name == "SKILL.md":
                    result["skills"].append(rel)
                elif "/.github/workflows/" in "/" + rel and path.suffix in {".yaml", ".yml"}:
                    result["ci"].append(rel)
                elif TEST.search(name):
                    result["test_files"].append(rel)
                elif CONFIG.match(name) or name in {"pytest.ini", "tox.ini"}:
                    result["test_configs"].append(rel)
                elif (path.suffix.lower() in {".md", ".mdx"} and name not in GROUPS["instructions"]
                      and "docs" in path.relative_to(root).parts[:-1]):
                    result["docs"].append(rel)
                elif path.stem in {"verify", "check", "acceptance", "smoke"}:
                    result["checks"].append(rel)
                else:
                    for group, names in GROUPS.items():
                        if name in names:
                            result[group].append(rel)
                            break

    visit(root)
    tracked = index_paths(root)
    files = (p for group, paths in result.items() if group != "unreadable"
             for p in paths if not p.endswith("/"))
    result["untracked"] = None if tracked is None else sorted(p for p in files if p not in tracked)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    root = parser.parse_args().root
    if root.is_symlink() or not root.is_dir():
        parser.error("Use a real directory as the project root.")
    print(json.dumps(inventory(root), indent=2, ensure_ascii=False))
