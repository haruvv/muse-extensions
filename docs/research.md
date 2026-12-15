# Muse の使いにくさの調査（2026年12月）

拡張を作る前に、実際のユーザーの声とコミュニティの拡張を調べた。スマホで使う前提で、UI と日々の使い勝手に絞っている。

## ユーザーの声から見えた課題

| # | 課題 | 根拠 |
|---|---|---|
| 1 | メインチャットが1本の長いタイムラインになり、過去の話が埋もれる。メインチャットは削除できない | [note（ネタリエ）](https://note.com/mentaltuyoshi3/n/nc93897de1f89)、[twinfami](https://www.twinfami.com/2026_muse_1_firststep) |
| 2 | メインとサイドチャットの境界が分かりにくい。デザイナー自身も、いつ話題をメインから「出す」べきかユーザーが分からないことを認めている | [iMasters](https://imasters.com/design-ux/how-meta-designed-muse-to-not-feel-like-an-ai-app)、[Medium](https://chanelleh.medium.com/i-spent-two-months-with-meta-muses-beta-then-my-life-became-the-stress-test-3939c2506e75) |
| 3 | 何にトークンを使ったか分からず、週の上限に早く達して「残量不安」になる | [Medium](https://chanelleh.medium.com/i-spent-two-months-with-meta-muses-beta-then-my-life-became-the-stress-test-3939c2506e75)、[aiagent-navi](https://aiagent-navi.com/?p=25045) |
| 4 | 承認が多い。Gmail への定期配信は毎回許可が要るので、Google ドライブへの追記に切り替えている人がいる | [note（take3）](https://note.com/take3mori/n/n98e4d8969b44) |
| 5 | 同じお願いを毎回長く打つ必要がある | コミュニティのクライアントがプロンプトボタンや `/` 補完を用意している（[muse-switcher](https://github.com/lucaisgrowing/muse-switcher)） |
| 6 | 細かい不便：サイドチャットを消しても画像が残る、音声が割り込みすぎる、コネクタの再認証が多い | [twinfami](https://www.twinfami.com/2026_muse_1_firststep)、[App Store](https://apps.apple.com/us/app/muse-from-meta/id6760173601)、[Medium](https://chanelleh.medium.com/i-spent-two-months-with-meta-muses-beta-then-my-life-became-the-stress-test-3939c2506e75) |

## 上手な人の自衛策

- サイドチャットに「【生活】カード管理」のように役割の名前を付け、メインは単発の質問だけにする。
- 一度きりの質問は使い捨てのサイドチャットで聞き、役立った結果だけメインに送る。
- 定期配信の届け先を、承認の要らないドキュメントへの追記にする。

この拡張は、これらの自衛策を Skill として Muse に覚えさせ、毎回自分で気をつけなくても済むようにすることを狙っている。

## コミュニティの拡張

| 種類 | 例 | 備考 |
|---|---|---|
| 非公式クライアント | [muse-switcher](https://github.com/lucaisgrowing/muse-switcher)、[Muse4AI](https://github.com/andrew-babo/muse4ai) | 残量表示、プロンプトボタン、バックアップ。デスクトップ向け |
| 外部ツールからの利用 | [Muse-Chat-MCP](https://github.com/duclm1x1/Muse-Chat-MCP) | ブラウザを自動操作するので壊れやすく、規約上のリスクもある |
| Skills 集 | [awesome-muse-skills](https://github.com/aicodedecode/awesome-muse-skills) | SKILL.md を Muse に読ませるだけで使える |
| Spaces テンプレート | [muse-space](https://github.com/realfshaw-crypto/muse-space) | HTML 1ファイルのミニアプリ |
| 別の連絡経路 | [muse-discord](https://github.com/cszach/muse-discord)、[wechat-ilink-muse-bridge](https://github.com/gfydfhcf/wechat-ilink-muse-bridge) | 2026年12月14日の障害では、別の経路を用意していた人だけ連絡が取れた（[掲示板](https://25ch.jp/thread/6170)） |

一覧は [awesome-muse](https://github.com/cszach/awesome-muse) が詳しい。

## 方針

- スマホだけで完結させる。デスクトップアプリや自前のサーバーは使わない。
- 非公式の自動操作は使わず、公式の拡張ポイントである Skills（`~/workspace/skills/`）と Spaces だけを使う。
- トークンを節約するため、Web 検索やブラウザ操作は必要なときだけにする。
