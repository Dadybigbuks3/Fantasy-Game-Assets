"""Offline converter integration checks. Run with the pinned portrait dependencies."""

import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
TRACER = ROOT / "scripts" / "trace-portrait.py"


class PortraitConverter(unittest.TestCase):
    def trace(self, source, output, *options):
        return subprocess.run(
            [sys.executable, TRACER, source, output, *options],
            capture_output=True, text=True, check=False,
        )

    def test_transparent_fit_and_reproducibility(self):
        with TemporaryDirectory() as temporary:
            folder = Path(temporary)
            reference = folder / "reference.png"
            image = Image.new("RGBA", (180, 120))
            ImageDraw.Draw(image).ellipse((18, 8, 162, 112), fill="#ca5534")
            image.save(reference)
            first, second = folder / "first.json", folder / "second.json"
            for output in (first, second):
                result = self.trace(reference, output, "--mode", "compact")
                self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(first.read_bytes(), second.read_bytes())
            data = json.loads(first.read_text())
            left, top, right, bottom = data["alphaBounds"]
            self.assertGreater(right - left, bottom - top)
            self.assertGreater(top, 0)
            self.assertLess(bottom, 256)
            self.assertEqual(data["trace"]["engine"], "potracelib 1.16")

    def test_opaque_and_invalid_inputs_never_create_output(self):
        with TemporaryDirectory() as temporary:
            folder = Path(temporary)
            reference = folder / "reference.png"
            output = folder / "draft.json"
            Image.new("RGB", (64, 64), "#ab5032").save(reference)
            result = self.trace(reference, output)
            self.assertEqual(result.returncode, 1)
            self.assertIn("transparent background", result.stderr)
            self.assertFalse(output.exists())
            reference.write_bytes(b'<svg xmlns="http://www.w3.org/2000/svg"/>')
            result = self.trace(reference, output)
            self.assertEqual(result.returncode, 1)
            self.assertFalse(output.exists())


if __name__ == "__main__":
    unittest.main()
