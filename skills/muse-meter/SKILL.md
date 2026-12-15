---
name: muse-meter
description: トークン家計簿Spaceを作り、毎日更新する。導入時、毎日22:00（日本時間）の定期実行、ユーザーが「家計簿」「家計簿を更新して」と言ったときに使う。muse-saverが記録したusage.jsonlを、期間ごとの重さ・使い道・重かったタスク・節約のヒントとして見せる。
---

# muse-meter（トークン家計簿Space）

「何でトークンを使ったか分からない」を解消する画面。数字は muse-saver が記録した **推定の重さ**（軽=1・中=3・重=10）で、正確な消費量ではない。画面にもそう書いてある。

## 仕組み

- 画面は同じフォルダの `index.html`。集計は画面側のスクリプトが行うので、Museは生データを渡すだけでよい。
- 書き換えるのは `<script id="state" type="application/json">` ブロックだけ。見た目と集計のスクリプトは変えない。

## 更新の手順

1. `~/workspace/home/usage.jsonl` の直近60日分を読む（14日・30日表示で前の期間と比べるため）。
2. 次のJSONで state ブロックを置き換える。
   ```json
   {
     "updated_at": "今の時刻（+09:00）",
     "today": "今日の日付（YYYY-MM-DD、日本時間）",
     "saver": "state.json の saver の値。なければ {\"on\": false}",
     "usage": "usage.jsonl の各行（at, task, weight, kind, scheduled だけ残す）"
   }
   ```
3. Space「トークン家計簿」を作る（初回）か更新する。初回はタブへの固定を勧める。
4. 定期実行のときは通知しない。手動のときは「💰 家計簿を更新しました（直近7日 ○pt）」の1行。

## 導入時

1. `index.html` を `~/workspace/skills/muse-meter/index.html` に保存する。
2. `usage.jsonl` がまだ空なら、例のデータを入れたままSpaceを作り、「記録がたまると実データに置き換わります」と伝える。
3. 毎日 22:00（Asia/Tokyo）にこのSkillを実行する定期タスクを登録する。

## 守ること

- `usage` にタスクの中身（メール本文、検索した内容など）を入れない。タスク名だけにする。
- 外部の画像やスクリプトを読み込まない。
