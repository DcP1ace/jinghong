"""Release and offline preview checks. No credentials or Docker daemon required."""
import json
import re
import tempfile
import tomllib
import unittest
from pathlib import Path
from xml.etree import ElementTree

from tools.build_demo import build

ROOT = Path(__file__).resolve().parents[1]


class PerchBrandTests(unittest.TestCase):
    def test_release_identity_is_consistent(self):
        version = (ROOT / "VERSION").read_text("utf8").strip()
        metadata = tomllib.loads((ROOT / "pyproject.toml").read_text("utf8"))
        self.assertEqual(metadata["project"]["version"], version)
        self.assertIn(f'DEFAULT_VERSION = "{version}"', (ROOT / "host/app_updater.py").read_text("utf8"))
        for name in ("index.html", "login.html"):
            html = (ROOT / "web" / name).read_text("utf8")
            self.assertIn("栖云 · Perch", html)
            self.assertIn("v" + version, html)
        self.assertIn(f'current_version: "{version}"', (ROOT / "tools/demo/demo_mock.js").read_text("utf8"))
        self.assertIn("## v" + version, (ROOT / "CHANGELOG.md").read_text("utf8"))

    def test_manifest_and_artwork(self):
        manifest = json.loads((ROOT / "web/manifest.webmanifest").read_text("utf8"))
        self.assertEqual(manifest["name"], "栖云 · Perch")
        self.assertEqual(manifest["short_name"], "栖云")
        for asset in ("logo.svg", "horizon.svg"):
            root = ElementTree.parse(ROOT / "web/assets" / asset).getroot()
            self.assertTrue(root.tag.endswith("svg"))
            self.assertTrue(root.get("viewBox"))

    def test_single_file_preview_is_local_and_preserves_unrelated_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            marker = out / "keep.txt"
            marker.write_text("keep", encoding="utf8")
            build(out)
            self.assertEqual(marker.read_text("utf8"), "keep")
            page = (out / "Perch.html").read_text("utf8")
            self.assertIn("离线演示", page)
            self.assertIn("connect-src 'none'", page)
            self.assertIn("window.__demoSocket()", page)
            self.assertIn("data:image/svg+xml;base64,", page)
            self.assertNotIn("new WebSocket(", page)
            self.assertNotIn("fetch(", page)
            self.assertNotRegex(page, r'<(?:img|script)[^>]*src="(?:assets|/static|https?:)')
            self.assertEqual(len(re.findall('class="sug suggestion-card"', page)), 3)


if __name__ == "__main__":
    unittest.main()
