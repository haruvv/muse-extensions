# muse-hub

Muse のカスタムコネクタとして使う、自分専用の小さな API です。Cloudflare Workers で動き、データは Workers KV に置きます。

- **Muse に機能を足す**：気象庁の天気、日本の祝日と連休、「朝」用のブリーフィング
- **Muse の外にも置き場所を作る**：Skill が共有する `state.json` とメモを同期し、Muse が落ちていてもスマホのブラウザから見られるダッシュボードを出す

<img src="../docs/images/hub-dashboard.png" alt="ダッシュボード" width="320">

## API

| メソッド | パス | トークン | 内容 |
|---|---|---|---|
| GET | `/` | なし | ダッシュボード（ホーム画面に追加できる） |
| GET | `/openapi.json` | なし | Muse に渡す API の仕様 |
| GET | `/api/briefing` | 読み | 天気・2週間以内の祝日・自分の番のやりかけを数行で |
| GET | `/api/weather?office=130000&area=130010` | 読み | 気象庁の3日分の予報 |
| GET | `/api/holidays?from=&to=` | 読み | 祝日、連休、次の祝日 |
| GET / PATCH | `/api/state` | 読み / 書き | Skill が共有する状態。PATCH は渡したキーだけを置き換え、`null` で消す |
| GET / POST | `/api/notes` | 読み | メモ。ダッシュボードからも追加できる |
| DELETE | `/api/notes/:id` | 書き | メモを消す |

トークンは2種類です。`HUB_TOKEN` は Muse 用の読み書き、`VIEW_TOKEN` はダッシュボード用の読み取り専用（メモの追加だけはできる）です。

## デプロイ

```sh
cd connector
npm install
npx wrangler login
npx wrangler kv namespace create HUB      # 出てきた id を wrangler.toml に書く
npx wrangler secret put HUB_TOKEN         # 長いランダムな文字列（例：openssl rand -hex 32）
npx wrangler secret put VIEW_TOKEN        # 別のランダムな文字列
npx wrangler deploy
```

自宅が東京以外なら、`wrangler.toml` の `DEFAULT_OFFICE` を[気象庁の府県予報区コード](https://www.jma.go.jp/bosai/common/const/area.json)に変えてください。

その後、Muse に [`install/muse-hub.md`](../install/muse-hub.md) を貼ると、Muse がカスタムコネクタを作ります。

## 開発

```sh
npm test           # Vitest（KV と外部 API はモック）
npm run typecheck
npm run dev        # wrangler dev。.dev.vars に HUB_TOKEN と VIEW_TOKEN を書いておく
```

## 設計メモ

- **外部依存なし。** ルーターも自前の数十行で、ランタイムの依存パッケージはゼロ。
- **state のキーは許可リスト制。** Skill が書くキー以外は 400 にして、Muse の書き間違いでゴミが溜まらないようにした。
- **ブリーフィングは落ちない。** 気象庁や祝日の取得に失敗しても、取れた情報だけで返す。
- **ダッシュボードは CSP で自分の API にしか通信できない。** トークンは端末の localStorage にだけ保存する。
- **外部 API はエッジでキャッシュ。** 天気は10分、祝日は1日。
