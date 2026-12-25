import importlib.util
from pathlib import Path
import subprocess
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('markdown_links', Path(__file__).resolve().parents[1] / 'check_markdown_links.py')
links = importlib.util.module_from_spec(spec)
spec.loader.exec_module(links)
REPOSITORY = 'https://github.com/tienmanh28/TrustLaunch/blob'


class MarkdownLinkTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.git('init', '-q')
        (self.root / 'docs').mkdir()
        (self.root / 'docs/GUIDE.md').write_text('# Set up\n\n## Run it!\n\n## Run it!\n', encoding='utf-8')
        self.git('add', '.')
        self.git('-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'fixture')
        self.commit = self.git('rev-parse', 'HEAD').strip()

    def git(self, *args):
        return subprocess.run(['git', '-C', str(self.root), *args], capture_output=True, text=True, check=True).stdout

    def errors(self, text, allow_shallow=False):
        (self.root / 'README.md').write_text(text, encoding='utf-8')
        return links.check(self.root, allow_shallow)[0]

    def test_accepts_files_folders_anchors_permalinks_and_web_links(self):
        self.assertEqual(self.errors(
            '# Title\n[a](docs/GUIDE.md) [b](./docs/) [c](docs/GUIDE.md#run-it-1) [d](#title) [e](https://example.invalid/x)\n'
            f'[f]({REPOSITORY}/{self.commit}/docs/GUIDE.md)\n`[not a link](missing.md)`\n'), [])

    def test_reports_missing_file_anchor_and_permanent_path(self):
        self.assertEqual(len(self.errors('[a](missing.md)\n')), 1)
        self.assertEqual(len(self.errors('[a](docs/GUIDE.md#absent)\n')), 1)
        self.assertEqual(len(self.errors(f'[a]({REPOSITORY}/{self.commit}/docs/GONE.md)\n')), 1)

    def test_unknown_commit_fails_unless_shallow_is_allowed(self):
        text = f'[a]({REPOSITORY}/{"0" * 40}/docs/GUIDE.md)\n'
        self.assertEqual(len(self.errors(text)), 1)
        self.assertEqual(self.errors(text, allow_shallow=True), [])


if __name__ == '__main__':
    unittest.main()
