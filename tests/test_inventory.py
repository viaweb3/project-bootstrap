import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / 'skills/project-bootstrap/scripts/inventory.py'


def scan(path):
    return json.loads(subprocess.check_output([sys.executable, '-B', SCRIPT, path]))


class InventoryTests(unittest.TestCase):
    def test_reference_project(self):
        demo = ROOT / 'engineering-demo'
        result = scan(demo)
        self.assertEqual(result['instructions'], ['AGENTS.md'])
        self.assertEqual(result['manifests'], ['package.json'])
        self.assertEqual({Path(p).parent.name for p in result['skills']},
                         {'verify', 'review', 'troubleshoot'})
        self.assertIn('scripts/verify.mjs', result['checks'])
        self.assertEqual(result['unreadable'], [])

    def test_nested_scope_and_no_execution(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / 'workspace'
            package = root / 'packages/client'
            package.mkdir(parents=True)
            (package / 'AGENTS.md').write_text('preserve')
            (package / 'Makefile').write_text('all:\n\ttouch unexpected\n')
            (root / 'node_modules').mkdir()
            (root / 'node_modules/package.json').touch()
            (root / '.env').write_text('fixture')
            (root / 'docs').symlink_to(Path(tmp))
            (Path(tmp) / 'DESIGN.md').touch()
            before = list(sorted(root.rglob('*')))
            index = scan(root)
            self.assertEqual(index['instructions'], ['packages/client/AGENTS.md'])
            self.assertEqual(index['manifests'], ['packages/client/Makefile'])
            self.assertEqual(index['links'], ['docs'])
            self.assertEqual(index['docs'], [])
            self.assertNotIn('fixture', json.dumps(index))
            self.assertEqual(index, scan(root))
            self.assertEqual(before, list(sorted(root.rglob('*'))))
            self.assertEqual((package / 'AGENTS.md').read_text(), 'preserve')

    def test_linked_skill_is_reported_without_scanning_its_target(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / 'repo'
            skills = root / '.agents/skills'
            skills.mkdir(parents=True)
            external = Path(tmp) / 'shared'
            external.mkdir()
            (external / 'SKILL.md').touch()
            (skills / 'verify').symlink_to(external)
            result = scan(root)
            self.assertEqual(result['links'], ['.agents/skills/verify'])
            self.assertEqual(result['skills'], [])

    def test_linked_entry_points_are_visible_without_traversal(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / 'repo'
            root.mkdir()
            outside = Path(tmp) / 'external'
            outside.mkdir()
            (outside / 'AGENTS.md').touch()
            (outside / 'verify.mjs').touch()
            for name in ['.codex', '.github', 'tests', 'node_modules']:
                (root / name).symlink_to(outside)
            (root / 'verify.mjs').symlink_to(outside / 'verify.mjs')
            (root / 'Makefile').symlink_to(outside / 'missing')
            result = scan(root)
            self.assertEqual(result['links'], ['.codex', '.github', 'Makefile', 'tests', 'verify.mjs'])
            self.assertFalse(any(paths for key, paths in result.items() if key not in {'links', 'untracked'}))
            self.assertIn(result['untracked'], (None, result['links']))

    def test_rejects_linked_root_and_regular_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'alias').symlink_to(root)
            (root / 'file').touch()
            for target in [root / 'alias', root / 'file']:
                run = subprocess.run([sys.executable, '-B', SCRIPT, target], capture_output=True)
                self.assertEqual(run.returncode, 2)
                self.assertEqual(run.stdout, b'')

    def test_component_scope_excludes_siblings(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'AGENTS.md').touch()
            (root / 'sibling').mkdir()
            (root / 'sibling/package.json').touch()
            component = root / 'infra'
            (component / '.github/workflows').mkdir(parents=True)
            (component / '.github/workflows/check.yml').touch()
            (component / 'main.tf').touch()
            (component / '.terraform').mkdir()
            (component / '.terraform/README.md').touch()
            result = scan(component)
            self.assertEqual(result['manifests'], ['main.tf'])
            self.assertEqual(result['ci'], ['.github/workflows/check.yml'])
            self.assertEqual(result['instructions'], [])
            self.assertEqual(result['docs'], [])

    def test_docs_colocated_tests_and_runner_configs(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            paths = ['pkg/docs/api/compat.md', 'docs/setup.mdx', 'src/x.spec.ts',
                     'src/y.test.tsx', 'src/check_test.go', 'test_unit.py',
                     'test/app.e2e-spec.ts', 'test/jest-unit.cjs', 'vitest.config.ts',
                     'src/testimony.ts', 'docs/example.json', 'dist/output.spec.ts']
            for name in paths:
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.touch()
            result = scan(root)
            self.assertCountEqual(result['docs'], paths[:2])
            self.assertCountEqual(result['test_files'], paths[2:7])
            self.assertCountEqual(result['test_configs'], paths[7:9])

    @unittest.skipUnless(shutil.which('git'), 'requires Git')
    def test_git_index_relative_to_component(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            component = root / 'a package'
            component.mkdir()
            subprocess.run(['git', 'init', '-q'], cwd=root, check=True)
            (root / '.gitignore').write_text('local.spec.ts\n')
            (component / 'shared.spec.ts').touch()
            subprocess.run(['git', 'add', 'shared.spec.ts'], cwd=component, check=True)
            (component / 'local.spec.ts').touch()
            (component / 'README.md').touch()
            (component / '.env').touch()
            result = scan(component)
            self.assertCountEqual(result['test_files'], ['local.spec.ts', 'shared.spec.ts'])
            self.assertCountEqual(result['untracked'], ['README.md', 'local.spec.ts'])

    @unittest.skipUnless(shutil.which('git'), 'requires Git')
    def test_nested_repositories_have_separate_indexes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            child = root / 'child'
            child.mkdir()
            for repo in (root, child):
                subprocess.run(['git', 'init', '-q'], cwd=repo, check=True)
            (child / 'unit.spec.ts').touch()
            subprocess.run(['git', 'add', 'unit.spec.ts'], cwd=child, check=True)
            module = root / 'module'
            module.mkdir()
            (module / '.git').write_text('gitdir: ../.git/modules/module')
            (module / 'README.md').touch()
            result = scan(root)
            self.assertEqual(result['untracked'], [])
            self.assertEqual(result['nested_repos'], ['child/', 'module/'])
            self.assertEqual(result['test_files'], [])
            self.assertEqual(scan(child)['test_files'], ['unit.spec.ts'])
            self.assertEqual(scan(child)['untracked'], [])

    def test_unavailable_git_keeps_inventory_and_marks_tracking_unknown(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'README.md').touch()
            output = subprocess.check_output([sys.executable, '-B', SCRIPT, root],
                                             env=dict(os.environ, PATH=''))
            self.assertIsNone(json.loads(output)['untracked'])
            self.assertEqual(json.loads(output)['docs'], ['README.md'])

    def test_unknown_stack(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertFalse(any(scan(tmp).values()))


if __name__ == '__main__':
    unittest.main()
