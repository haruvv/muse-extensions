# muse-extensions

Meta の AI エージェント **Muse** を、スマホでもっと使いやすくするための自分用の拡張パックです。

- **Skill 11個**：Muse に「使い方の型」を覚えさせる（整理、定型コマンド、節約モード、承認ダイエット、障害対策など）
- **Space 3つ**：Muse のタブに固定する自分専用の画面（ホーム、トークン家計簿、ランチャー）
- **自前コネクタ muse-hub**：TypeScript / Cloudflare Workers。Muse に天気・祝日・ブリーフィングを足し、Muse が落ちていても見られるダッシュボードを出す

> Meta とは関係のない個人プロジェクトです。

<p>
<img src="docs/images/home-space.png" alt="ホームSpace" width="230">
<img src="docs/images/meter-space.png" alt="トークン家計簿Space" width="230">
<img src="docs/images/launcher-space.png" alt="ランチャーSpace" width="230">
<img src="docs/images/hub-dashboard.png" alt="muse-hubのダッシュボード" width="230">
</p>

## 解決したいこと

実際のユーザーの声とコミュニティの拡張を調べ（[調査まとめ](docs/research.md)）、スマホでの不満を洗い出しました。

| 不満 | 担当 |
|---|---|
| メインチャットが1本の長いタイムラインになり、過去の話が埋もれる | muse-tidy、muse-quickchat、muse-launcher |
| サイドチャットの使い分けが分かりにくい | muse-tidy、muse-quickchat |
| 同じお願いを毎回長く打つ | muse-shortcuts、muse-launcher |
| 何にトークンを使ったか分からず、週の上限が不安 | muse-saver、muse-meter、muse-hub のブリーフィング |
| 承認が多い | muse-approval-diet |
| 障害のとき連絡が取れず、無事かどうかも分からない | muse-lifeline、muse-hub のダッシュボード |
| チャットを消しても画像が残り、溜まる一方 | muse-cleanup |
| いま何がやりかけで、何が定期で動いているのか分からない | muse-home、muse-hub のダッシュボード |

## 中身

### Skill

| Skill | 呼び方 | 何をするか |
|---|---|---|
| [muse-tidy](skills/muse-tidy/SKILL.md) | 毎週日曜21時／「整理して」 | 会話を「決まったこと・やりかけ・移した方がいい話題」に仕分けて報告。「移して」で引き継ぎまで |
| [muse-shortcuts](skills/muse-shortcuts/SKILL.md) | 「朝」「夜」「予定」「メモ」… | 短い合言葉で定型の依頼。自分でコマンドを追加できる |
| [muse-quickchat](skills/muse-quickchat/SKILL.md) | 「？ 〜」 | 使い捨てのサイドチャットで答え、「メインに送って」「残す」「捨てる」で後始末 |
| [muse-saver](skills/muse-saver/SKILL.md) | 「節約オン」「節約状況」 | タスクごとの推定の重さを記録。節約モード中は重いタスクの前に軽いやり方を提案 |
| [muse-approval-diet](skills/muse-approval-diet/SKILL.md) | 「承認ダイエット」 | 承認の履歴を数え、承認の要らない届け先への切り替えを提案（購入は対象外） |
| [muse-lifeline](skills/muse-lifeline/SKILL.md) | 毎月1日／「別経路」 | 障害時の別経路を用意し、平時に一度通して点検。復旧後は二重送信を確認してから動く |
| [muse-cleanup](skills/muse-cleanup/SKILL.md) | 毎月最終日曜／「お掃除」 | 残った画像、眠っているチャット、止まった定期タスク、古い記憶を2段階の確認で片付け |
| [muse-home](skills/muse-home/SKILL.md) | 毎朝7時 | ホームSpaceを更新 |
| [muse-meter](skills/muse-meter/SKILL.md) | 毎晩22時／「家計簿」 | トークン家計簿Spaceを更新 |
| [muse-launcher](skills/muse-launcher/SKILL.md) | 毎朝7時／自動 | ランチャーSpaceを更新 |
| [muse-hub](skills/muse-hub/SKILL.md) | 「朝」・同期 | 自前コネクタとの連携と、state の同期 |

### Space

| Space | 画面 |
|---|---|
| ホーム | やりかけ、サイドチャット、定期タスク、最近決まったこと、コマンドのボタン |
| トークン家計簿 | 7日・14日・30日の推定の重さ、日別グラフ、使い道、重かったタスク、節約のヒント |
| ランチャー | コマンドとサイドチャットの検索（カタカナ・ひらがな、全角・半角を区別しない）、お気に入り |

### muse-hub（自前コネクタ）

詳しくは [connector/README.md](connector/README.md)。状態とメモの同期、気象庁の天気、祝日と連休、「朝」用のブリーフィング、Muse 用の OpenAPI、スマホ用ダッシュボード。ランタイムの依存パッケージはゼロです。

## しくみ

```
 Muse の中                                          Muse の外
┌───────────────────────────────────────────┐     ┌──────────────────────────┐
│ muse-tidy / shortcuts / saver / lifeline  │     │ muse-hub (Workers + KV)  │
│        │ 自分の担当のキーだけ書く         │     │  /api/state  /api/notes  │
│        ▼                                  │PATCH│  /api/briefing …         │
│ ~/workspace/home/state.json ──────────────┼────▶│        │                 │
│        │                                  │     │        ▼                 │
│        ▼                                  │     │  スマホのダッシュボード  │
│ muse-home / meter / launcher ──▶ Spaces   │◀────┤  メモ（Museが拾う）      │
└───────────────────────────────────────────┘     └──────────────────────────┘
```

- Skill 同士は `state.json` を共有し、それぞれ自分の担当のキーだけを書き換えます。
- Space は HTML 1ファイルで、データは埋め込みの JSON ブロックだけ。Muse はそのブロックだけを書き換えるので見た目が崩れません。集計ロジックは DOM に触らないブロックに分けて、Node でテストしています。
- muse-hub がなくても、Skill と Space だけで動きます。

## 導入（スマホだけでできます）

Muse には Skill のインストールボタンがないので、ファイルの中身を埋め込んだプロンプトを貼って、Muse 自身に保存してもらいます。[install/](install/) のファイルを開き、線から下をコピーして Muse のメインチャットに貼ってください。

1. まずは基本の3つ：`muse-tidy` → `muse-shortcuts` → `muse-home`
2. 好みで追加：`muse-quickchat`、`muse-saver` → `muse-meter`、`muse-approval-diet`、`muse-lifeline`、`muse-cleanup`、`muse-launcher`
3. muse-hub を使うなら、[デプロイ](connector/README.md#デプロイ)してから `muse-hub`

## 開発

```sh
python3 scripts/build_install.py   # skills/ から install/ の導入プロンプトを作り直す
python3 scripts/check.py           # front matter、Space の state、導入プロンプトが最新か
node --test tests/*.test.mjs       # Space の集計・検索ロジック
cd connector && npm test           # muse-hub
```

push のたびに GitHub Actions で全部のチェックが走ります。

## 方針

- **公式の拡張ポイントだけを使う。** 非公式の自動操作は規約上のリスクがあり、仕様変更で壊れやすいので使いません。
- **スマホだけで完結させる。** 必要なのは Muse アプリと、使うなら muse-hub の URL だけです。
- **送信・購入・削除はさせない。** 削除は必ず2段階で確認し、承認を黙って省くやり方は提案しません。
- **推定は推定と書く。** トークン家計簿の数字は Muse の自己申告による目安です。

## ライセンス

[MIT](LICENSE)
