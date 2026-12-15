#!/usr/bin/env python3
"""Sanity checks run locally and in CI.

- Every skills/*/SKILL.md has front matter with name (matching the folder)
  and description.
- The home Space's embedded state block is valid JSON with the keys the
  page renders.
- install/ is up to date with skills/ (run scripts/build_install.py).
"""
from __future__ import annotations

import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors: list[str] = []


def check_skills() -> None:
    for skill in sorted((ROOT / "skills").glob("*/SKILL.md")):
        text = skill.read_text(encoding="utf-8")
        m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
        if not m:
            errors.append(f"{skill}: front matter がありません")
            continue
        fm = dict(
            line.split(":", 1) for line in m.group(1).splitlines() if ":" in line
        )
        fm = {k.strip(): v.strip() for k, v in fm.items()}
        if fm.get("name") != skill.parent.name:
            errors.append(f"{skill}: name がフォルダ名と一致しません")
        if not fm.get("description"):
            errors.append(f"{skill}: description が空です")
        elif len(fm["description"]) > 1024:
            errors.append(f"{skill}: description が長すぎます")


HOME_KEYS = ["updated_at", "commands", "open_items", "side_chats", "scheduled", "decisions_recent"]


def check_spaces() -> None:
    pages = sorted((ROOT / "skills").glob("*/index.html"))
    if not pages:
        errors.append("Space が1つもありません")
    for page in pages:
        html = page.read_text(encoding="utf-8")
        m = re.search(r'<script id="state" type="application/json">(.*?)</script>', html, re.S)
        if not m:
            errors.append(f"{page}: state ブロックがありません")
            continue
        try:
            state = json.loads(m.group(1))
        except json.JSONDecodeError as e:
            errors.append(f"{page}: state が JSON として読めません ({e})")
            continue
        if "updated_at" not in state:
            errors.append(f"{page}: state に updated_at がありません")
        if page.parent.name == "muse-home":
            for key in HOME_KEYS:
                if key not in state:
                    errors.append(f"{page}: state に {key} がありません")
        if re.search(r'<(script|link|img|iframe)[^>]+(src|href)="(https?:)?//', html):
            errors.append(f"{page}: 外部リソースを読み込んでいます")
        if not (page.parent / "SKILL.md").is_file():
            errors.append(f"{page}: 同じフォルダに SKILL.md がありません")


def check_install_fresh() -> None:
    before = {p: p.read_bytes() for p in (ROOT / "install").glob("*.md")}
    subprocess.run([sys.executable, str(ROOT / "scripts/build_install.py")], check=True, capture_output=True)
    after = {p: p.read_bytes() for p in (ROOT / "install").glob("*.md")}
    if before != after:
        errors.append("install/ が古いです。python3 scripts/build_install.py を実行してください")


def main() -> int:
    check_skills()
    check_spaces()
    check_install_fresh()
    for e in errors:
        print(f"NG  {e}")
    if errors:
        return 1
    print("OK  すべてのチェックに通りました")
    return 0


if __name__ == "__main__":
    sys.exit(main())
