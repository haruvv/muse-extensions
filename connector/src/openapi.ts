import { KNOWN_KEYS } from "./state";

/**
 * Muse に「この API でカスタムコネクタを作って」と渡すための OpenAPI。
 * description は Muse が読む指示なので、いつ・どう使うかを日本語で書いている。
 */
export function openapi(origin: string) {
  const bearer = [{ bearer: [] }];
  const err = { description: "エラー", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } };
  return {
    openapi: "3.1.0",
    info: {
      title: "muse-hub",
      version: "0.1.0",
      description:
        "muse-extensions の Skill が使う自分専用の API。state はワークスペースの ~/workspace/home/state.json と同じ形で、" +
        "書き換えたら必ずこちらにも PATCH して、Muse の外のダッシュボードと同期する。送信・購入・削除に関わる操作はない。",
    },
    servers: [{ url: origin }],
    security: bearer,
    components: {
      securitySchemes: { bearer: { type: "http", scheme: "bearer", description: "HUB_TOKEN（読み書き）" } },
      schemas: {
        Error: { type: "object", properties: { error: { type: "string" } }, required: ["error"] },
        State: {
          type: "object",
          description: "Skill ごとに担当するキーがある。自分の担当以外のキーは送らない。",
          properties: Object.fromEntries(KNOWN_KEYS.map((k) => [k, {}])),
          additionalProperties: false,
        },
        Note: {
          type: "object",
          properties: {
            id: { type: "string" },
            at: { type: "string", format: "date-time" },
            text: { type: "string" },
            tag: { type: "string" },
            source: { type: "string", enum: ["muse", "dashboard"] },
          },
        },
      },
    },
    paths: {
      "/api/briefing": {
        get: {
          operationId: "getBriefing",
          summary: "「朝」コマンド用の要約（天気・近い祝日・自分の番のやりかけ）",
          description: "muse-shortcuts の「朝」では、Web 検索より先にこれを1回だけ呼ぶ。lines をそのまま返せばよい。",
          parameters: [
            { name: "office", in: "query", schema: { type: "string", pattern: "^\\d{6}$" }, description: "気象庁の府県予報区コード。省略時は自宅の地域" },
            { name: "area", in: "query", schema: { type: "string" }, description: "一次細分区域コード（例：130010 東京地方）" },
          ],
          responses: { "200": { description: "OK" }, "401": err },
        },
      },
      "/api/weather": {
        get: {
          operationId: "getWeather",
          summary: "気象庁の3日分の予報",
          parameters: [
            { name: "office", in: "query", schema: { type: "string", pattern: "^\\d{6}$" } },
            { name: "area", in: "query", schema: { type: "string" } },
          ],
          responses: { "200": { description: "OK" }, "400": err, "404": err, "502": err },
        },
      },
      "/api/holidays": {
        get: {
          operationId: "getHolidays",
          summary: "日本の祝日、連休、次の祝日",
          description: "旅行や予定の相談で連休を探すときに使う。",
          parameters: [
            { name: "from", in: "query", schema: { type: "string", format: "date" } },
            { name: "to", in: "query", schema: { type: "string", format: "date" } },
          ],
          responses: { "200": { description: "OK" }, "400": err, "502": err },
        },
      },
      "/api/state": {
        get: { operationId: "getState", summary: "state を読む", responses: { "200": { description: "OK" } } },
        patch: {
          operationId: "patchState",
          summary: "state の一部のキーを置き換える（null でキーを消す）",
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/State" } } } },
          responses: { "200": { description: "更新後の state" }, "400": err, "403": err },
        },
      },
      "/api/notes": {
        get: {
          operationId: "listNotes",
          summary: "メモを新しい順に読む",
          description: "ユーザーが Muse の外（ダッシュボード）で書いたメモもここに入る。source が dashboard のものは、次に話したときに拾って扱う。",
          parameters: [
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
            { name: "tag", in: "query", schema: { type: "string" } },
          ],
          responses: { "200": { description: "OK" } },
        },
        post: {
          operationId: "addNote",
          summary: "メモを追加",
          description: "muse-shortcuts の「メモ ○○」で、ワークスペースのファイルに加えてこちらにも書く。",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { type: "object", properties: { text: { type: "string", maxLength: 2000 }, tag: { type: "string" } }, required: ["text"] },
              },
            },
          },
          responses: { "201": { description: "作成したメモ" }, "400": err },
        },
      },
      "/api/notes/{id}": {
        delete: {
          operationId: "deleteNote",
          summary: "メモを1件消す（ユーザーが頼んだときだけ）",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          responses: { "204": { description: "削除した" }, "404": err },
        },
      },
    },
  };
}
