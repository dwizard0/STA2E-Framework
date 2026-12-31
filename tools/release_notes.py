#!/usr/bin/env python3
"""Print the release notes for a tag, for the Release workflow.

Uses release-notes/<tag>.md when it exists, otherwise the CHANGELOG.md section whose heading
names that core version (for v1.9.1, the first "## ..." heading containing "1.9.1").

    python tools/release_notes.py v1.9.1
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def notes(tag):
    own = ROOT / "release-notes" / (tag + ".md")
    if own.exists():
        return own.read_text(encoding="utf-8").strip() + "\n"
    version = tag[1:] if tag.startswith("v") else tag
    text = (ROOT / "CHANGELOG.md").read_text(encoding="utf-8")
    sections = re.split(r"(?m)^(?=## )", text)
    pattern = re.compile(r"(?<![\d.])" + re.escape(version) + r"(?![\d.])")
    for s in sections:
        heading = s.splitlines()[0] if s.strip() else ""
        if heading.startswith("## ") and pattern.search(heading):
            body = s[len(heading):].strip()
            return "**" + heading[3:].strip() + "**\n\n" + body + "\n"
    return "See [CHANGELOG.md](https://github.com/dwizard0/STA2E-Framework/blob/main/CHANGELOG.md).\n"


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: release_notes.py <tag>")
    sys.stdout.write(notes(sys.argv[1]))
