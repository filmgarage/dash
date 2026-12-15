"""Copies the format 2 modules into the viewer, so the viewer stays one self-contained file (contract 6.1).

Run after a change to dash-format-2.js or dash-special-2.js:  python3 dash/tools/embed_viewer.py
The test tests/test_viewer.py fails when the copies in viewer.html differ from the modules.
"""
import os
import re

UI = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "ui")
MODULES = ["dash-special-2", "dash-format-2"]


def block(name, source):
    return '<script id="%s">\n%s</script>' % (name, source if source.endswith("\n") else source + "\n")


def embed(html):
    for name in MODULES:
        with open(os.path.join(UI, name + ".js"), encoding="utf-8") as f:
            source = f.read()
        pattern = re.compile(r'<script id="%s">\n.*?</script>' % re.escape(name), re.S)
        if not pattern.search(html):
            raise SystemExit("viewer.html has no block for " + name)
        html = pattern.sub(lambda m: block(name, source), html, count=1)
    return html


if __name__ == "__main__":
    path = os.path.join(UI, "viewer.html")
    with open(path, encoding="utf-8") as f:
        text = f.read()
    with open(path, "w", encoding="utf-8") as f:
        f.write(embed(text))
    print("viewer.html updated")
