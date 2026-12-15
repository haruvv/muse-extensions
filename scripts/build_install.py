#!/usr/bin/env python3
"""Build copy-paste install prompts for Muse from the files under skills/.

Muse has no install button for skills. You paste a prompt into a chat and
Muse writes the files into ~/workspace/skills/ itself. This script writes
one prompt per skill to install/, with every file of the skill inlined so
it works even when the repository is private.

Usage: python3 scripts/build_install.py
"""
from __future__ import annotations

import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKILLS = ROOT / "skills"
OUT = ROOT / "install"

# What Muse should do after the files are saved, per skill.
AFTER = {
    "muse-tidy": [
        "毎週日曜 21:00（Asia/Tokyo）に muse-tidy を実行する定期タスクを登録してください。",
        "登録できたら、試しに直近7日分で一度だけ整理を実行して、報告を見せてください。",
    ],
    "muse-shortcuts": [
        "`~/workspace/home/state.json` の `commands` キーを初期値で作ってください（他のキーがあれば残す）。",
        "最後に「コマンド」を実行したときと同じ一覧を見せてください。",
    ],
    "muse-home": [
        "SKILL.md の「初回の導入」の手順をそのまま実行してください。",
        "確認できたこと・できなかったことを、1行ずつ教えてください。",
    ],
    "muse-quickchat": [
        "試しに「？ 今日は何の日？」と送ったときの動きを、実行せずに説明してください。",
    ],
    "muse-saver": [
        "`~/workspace/home/usage.jsonl` を空で作ってください。",
        "これ以降、毎回のタスクの終わりに1行ずつ記録してください。",
    ],
    "muse-approval-diet": [
        "`~/workspace/home/approvals.jsonl` を空で作ってください。",
        "これ以降、承認を求めるたびに1行ずつ記録してください。",
    ],
    "muse-lifeline": [
        "SKILL.md の「導入時」の手順を実行してください。",
        "毎月1日 9:00（Asia/Tokyo）に点検する定期タスクを登録してください。",
    ],
    "muse-cleanup": [
        "毎月最終日曜 20:00（Asia/Tokyo）に実行する定期タスクを登録してください。",
        "試しに今すぐ一度、候補を探すところまで実行してください（片付けはしない）。",
    ],
    "muse-meter": [
        "SKILL.md の「導入時」の手順を実行してください。",
    ],
    "muse-launcher": [
        "SKILL.md の「更新の手順」を1回実行して、Space「ランチャー」を作ってください。",
        "毎日 7:00（Asia/Tokyo）に更新する定期タスクを登録してください。",
    ],
    "muse-hub": [
        "SKILL.md の「導入時」の手順を実行してください。muse-hub のURLは私が次のメッセージで伝えます。",
    ],
}

FENCE = "~~~~"  # SKILL.md contains ``` blocks, so use a different fence.


def build(skill_dir: pathlib.Path) -> str:
    name = skill_dir.name
    files = sorted(p for p in skill_dir.iterdir() if p.is_file())
    lines = [
        f"# {name} の導入プロンプト",
        "",
        "この下の線から最後までをコピーして、Muse のメインチャットに貼ってください。",
        "",
        "---",
        "",
        f"Skill「{name}」を導入してください。",
        "",
        f"1. 下の {len(files)} 個のファイルを、内容を一切変えずに `~/workspace/skills/{name}/` に保存してください。",
        "2. `~/workspace/home/` がなければ作ってください。",
    ]
    for i, step in enumerate(AFTER.get(name, []), start=3):
        lines.append(f"{i}. {step}")
    lines += ["", "送信・購入・削除はしないでください。", ""]
    for f in files:
        lang = {".md": "markdown", ".html": "html"}.get(f.suffix, "")
        lines += [f"### {f.name}", "", f"{FENCE}{lang}", f.read_text(encoding="utf-8").rstrip("\n"), FENCE, ""]
    return "\n".join(lines)


def main() -> int:
    OUT.mkdir(exist_ok=True)
    dirs = sorted(d for d in SKILLS.iterdir() if (d / "SKILL.md").is_file())
    for d in dirs:
        target = OUT / f"{d.name}.md"
        target.write_text(build(d), encoding="utf-8")
        print(f"wrote {target.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
