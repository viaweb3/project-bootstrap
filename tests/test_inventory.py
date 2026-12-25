import json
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
            self.assertFalse(any(paths for key, paths in result.items() if key != 'links'))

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

    def test_unknown_stack(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertFalse(any(scan(tmp).values()))


if __name__ == '__main__':
    unittest.main()
