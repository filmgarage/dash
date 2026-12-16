import os
import re
import unittest

VIEWER_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "ui", "viewer.html")

# The viewer runs in two places (contract 8.5, section 6.1). It may use its own push channel and the read token
# on port 8092, but it must still be self-contained and must not use the old paths or AppDaemon.
FORBIDDEN = [
    (re.compile(r"https?://"), "external URL in the viewer (skins may use their own font URL, not the viewer)"),
    (re.compile(r"unpkg|jsdelivr|cdnjs|googleapis|gstatic"), "external CDN or font host"),
    (re.compile(r"/local/"), "Home Assistant www path"),
    (re.compile(r"appdaemon", re.IGNORECASE), "AppDaemon route or code"),
    (re.compile(r"<iframe", re.IGNORECASE), "iframe"),
]


def find_problems(text):
    return [label for pattern, label in FORBIDDEN if pattern.search(text)]


class ViewerTests(unittest.TestCase):
    def test_viewer_is_self_contained(self):
        with open(VIEWER_FILE, encoding="utf-8") as f:
            text = f.read()
        self.assertEqual(find_problems(text), [], "viewer breaks contract 6.1")

    def test_viewer_calls_no_undefined_image_function(self):
        # 0.7.5: the viewer called images(), which no longer exists; pictures follow last_changed in paint().
        with open(VIEWER_FILE, encoding="utf-8") as f:
            text = f.read()
        self.assertNotIn("images()", text)
        self.assertNotIn("setInterval(images", text)

    def test_viewer_embeds_the_current_format2_modules(self):
        # The viewer is one file (contract 6.1). tools/embed_viewer.py copies the modules into it.
        import sys
        sys.path.insert(0, os.path.join(os.path.dirname(VIEWER_FILE), "..", "..", "tools"))
        import embed_viewer
        with open(VIEWER_FILE, encoding="utf-8") as f:
            text = f.read()
        self.assertEqual(embed_viewer.embed(text), text, "run python3 dash/tools/embed_viewer.py")

    def test_viewer_reads_format2_only(self):
        # Format 1 is legacy and is not read (decision 133).
        with open(VIEWER_FILE, encoding="utf-8") as f:
            text = f.read()
        self.assertNotIn("window.DashFormat ", text)
        self.assertNotIn("DashFormat.", text)
        self.assertNotIn("format-version", text)
        self.assertNotIn("dash-layout", text)
        self.assertIn("DashFormat2", text)

    def test_viewer_adds_no_style_of_its_own(self):
        # The viewer shows what the skin and the layout set; it does not prefer its own sizes.
        with open(VIEWER_FILE, encoding="utf-8") as f:
            text = f.read()
        self.assertNotIn("mainCss", text)

    def test_viewer_first_line_names_its_label(self):
        # Labels count up per delivery: "<!-- DASH viewer 41 -->" (designer, editor 37 / viewer 41).
        with open(VIEWER_FILE, encoding="utf-8") as f:
            first = f.readline()
        self.assertRegex(first, r"^<!-- DASH viewer \d+ -->$")


if __name__ == "__main__":
    unittest.main()
