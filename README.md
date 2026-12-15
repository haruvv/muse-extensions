# muse-extensions

Meta の AI エージェント **Muse** を、スマホでもっと使いやすくするための自分用の拡張です。
アプリを別に入れたりサーバーを立てたりせず、Muse 公式の拡張ポイントである **Skills** と **Spaces** だけで作っています。

> Meta とは関係のない個人プロジェクトです。

<img src="docs/images/home-space.png" alt="ホームSpaceの画面" width="320">

## 解決したいこと

実際のユーザーの声を調べたところ（[調査まとめ](docs/research.md)）、スマホでの不満は主にこの4つでした。

1. メインチャットが1本の長いタイムラインになり、過去の話が埋もれる
2. メインチャットとサイドチャットの使い分けが分かりにくい
3. 同じお願いを毎回長く打つ必要があり、トークンも余計に減る
4. いま何がやりかけで、何が定期で動いているのかが一目で分からない

上手な人は「役割の名前を付けたサイドチャット」などで自衛しています。この拡張は、その自衛策を Muse 自身に覚えさせて、毎回気をつけなくても済むようにします。

## 中身

| Skill | 何をするか | 効く課題 |
|---|---|---|
| [muse-tidy](skills/muse-tidy/SKILL.md) | 毎週日曜21時に会話を「決まったこと・やりかけ・移した方がいい話題」に仕分けて報告。「移して」と返すとサイドチャットへの引き継ぎと決定事項の記録まで行う | 1, 2 |
| [muse-shortcuts](skills/muse-shortcuts/SKILL.md) | 「朝」「夜」「予定」「メール」「メモ」「あとで」の合言葉で定型の依頼を実行。コマンドは自分で追加できる。ブラウザ操作を避けてトークンを節約する | 3 |
| [muse-home](skills/muse-home/SKILL.md) | やりかけ・サイドチャット・定期タスク・最近決まったことを1画面にまとめたホームSpaceを作り、毎朝7時に更新する | 4 |

### しくみ

```
muse-tidy ──┐
            ├──▶ ~/workspace/home/state.json ──▶ muse-home ──▶ ホームSpace（index.html）
muse-shortcuts ┘
```

- 3つの Skill は Muse のワークスペースにある `state.json` を共有し、それぞれ自分の担当するキーだけを書き換えます。
- ホームSpace は HTML 1ファイルで、データは埋め込みの JSON ブロックだけです。Muse はそのブロックだけを書き換えるので、見た目が崩れません。外部の画像やスクリプトは読み込みません。
- Muse がサイドチャットや定期タスクの一覧を取得できない場合も、muse-tidy が記録した内容で動くようにしています。

## 導入（スマホだけでできます）

Muse には Skill のインストールボタンがないので、ファイルの中身を埋め込んだプロンプトを貼って、Muse 自身に保存してもらいます。

1. [install/muse-tidy.md](install/muse-tidy.md) を開き、線から下をコピーして Muse のメインチャットに貼る
2. 同じように [install/muse-shortcuts.md](install/muse-shortcuts.md) を貼る
3. 最後に [install/muse-home.md](install/muse-home.md) を貼り、できたホームSpaceをタブに固定する

ホームSpace は他の2つが書いたデータを読むので、この順番で入れてください。

## 開発

```sh
python3 scripts/build_install.py  # skills/ から install/ の導入プロンプトを作り直す
python3 scripts/check.py          # front matter、Space の state、導入プロンプトが最新かを確認
```

push のたびに GitHub Actions で同じチェックが走ります。

## 方針

- **公式の拡張ポイントだけを使う。** 非公式の自動操作は規約上のリスクがあり、仕様変更で壊れやすいので使いません。
- **スマホだけで完結させる。** デスクトップアプリや自前のサーバーは使いません。
- **送信・購入・削除はさせない。** どの Skill も、そうした操作は行わないように書いています。

## ライセンス

[MIT](LICENSE)
