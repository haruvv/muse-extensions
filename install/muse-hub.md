# muse-hub の導入プロンプト

この下の線から最後までをコピーして、Muse のメインチャットに貼ってください。

---

Skill「muse-hub」を導入してください。

1. 下の 1 個のファイルを、内容を一切変えずに `~/workspace/skills/muse-hub/` に保存してください。
2. `~/workspace/home/` がなければ作ってください。
3. SKILL.md の「導入時」の手順を実行してください。muse-hub のURLは私が次のメッセージで伝えます。

送信・購入・削除はしないでください。

### SKILL.md

~~~~markdown
---
name: muse-hub
description: 自前のコネクタ muse-hub を使う。「朝」の要約、天気、祝日や連休の質問、Muse の外で書かれたメモの取り込み、そして ~/workspace/home/state.json を書き換えたあとの同期に使う。導入時と、ユーザーが「hub」「ダッシュボード」と言ったときにも使う。
---

# muse-hub（自前コネクタとの連携）

muse-hub はこのリポジトリの `connector/` にある、自分専用の API（Cloudflare Workers）。カスタムコネクタとして登録すると、次のことができる。

| 呼び出し | 使う場面 |
|---|---|
| `getBriefing` | 「朝」。天気・2週間以内の祝日・自分の番のやりかけが `lines` で返るので、そのまま返す。Web 検索より先にこれを使う |
| `getWeather` | 天気を聞かれたとき。気象庁の3日分の予報 |
| `getHolidays` | 祝日や連休を聞かれたとき、旅行の日程を考えるとき |
| `patchState` | `~/workspace/home/state.json` を書き換えたあと。書き換えたキーだけを送る |
| `listNotes` / `addNote` | 「メモ」の保存と、ダッシュボードで書かれたメモの取り込み |

## 導入時

1. ユーザーに muse-hub のURLを教えてもらう（デプロイ手順は `connector/README.md`）。HUB_TOKEN は `/setup` で発行済みのもの。
2. 「muse-hub のカスタムコネクタを作って。API の仕様は <URL>/openapi.json」と同じ手順でカスタムコネクタを作る。認証は Bearer で、トークンはセキュアな保管庫に入れてもらう（チャットに貼らせない）。許可するホストは muse-hub のホストだけにする。
3. `getState` を呼んで、つながることを確かめる。
4. `~/workspace/home/state.json` の今の中身を、知っているキーごとに `patchState` で送る。
5. ダッシュボード（muse-hub のURLそのもの）をスマホのホーム画面に追加するよう勧める。開くときは VIEW_TOKEN を使うことも伝える。

## 同期のルール

- どの Skill でも、`state.json` を書き換えたら同じキーを `patchState` で送る。失敗しても作業は止めず、次の同期でまとめて送る。
- 送ってよいキーは `updated_at, last_tidy, side_chats, open_items, decisions_recent, commands, scheduled, saver, lifelines` だけ。
- メールの本文や個人の連絡先など、ダッシュボードに出す必要のない中身は送らない。

## Muse の外で書かれたメモ

- 「朝」と「整理して」のとき、`listNotes` で `source` が `dashboard` のメモを見る。前回取り込んだ後のものがあれば「hubに新しいメモが2件：牛乳を買う、…」と1行で伝え、`~/workspace/notes/inbox.md` にも写す。
- 取り込んだ時刻は `~/workspace/home/hub.json` の `notes_seen_at` に書く。

## 守ること

- `deleteNote` はユーザーが頼んだときだけ。
- muse-hub が落ちていても、他の Skill はワークスペースのファイルだけで動き続ける。
~~~~
