import { test } from "node:test";
import assert from "node:assert/strict";
import { loadLogic } from "./load.mjs";

const L = loadLogic("skills/muse-launcher/index.html", "Launcher");
const plain = (x) => JSON.parse(JSON.stringify(x));
const chats = [
  { name: "【家計】カード管理", purpose: "引き落とし", last_active: "2026-12-15" },
  { name: "【旅行】年末帰省", purpose: "新幹線", last_active: "2026-12-14" },
  { name: "【使い捨て】予約開始", purpose: "", last_active: "2026-12-16" },
  { name: "分類なし", purpose: "", last_active: "2026-12-01" },
];

test("category: 【】から分類とタイトルを取り出す", () => {
  assert.deepEqual(plain(L.category("【家計】カード管理")), { category: "家計", title: "カード管理" });
  assert.deepEqual(plain(L.category("分類なし")), { category: "その他", title: "分類なし" });
});

test("norm: カタカナ・全角・大文字を区別しない", () => {
  assert.equal(L.norm("カードＡＢＣ"), L.norm("かーどabc"));
});

test("matches: 複数の語はすべて含むときだけ一致", () => {
  assert.ok(L.matches("かーど 引き", ["【家計】カード管理", "引き落とし"]));
  assert.ok(!L.matches("かーど 旅行", ["【家計】カード管理", "引き落とし"]));
  assert.ok(L.matches("", ["なんでも"]));
});

test("groups: お気に入りが先頭、使い捨ては最後、他は新しい順", () => {
  const g = plain(L.groups(chats, ["【旅行】年末帰省"], ""));
  assert.equal(g[0].category, "★ お気に入り");
  assert.equal(g[0].chats[0].name, "【旅行】年末帰省");
  assert.equal(g.at(-1).category, "使い捨て");
  assert.deepEqual(g.slice(1, -1).map((x) => x.category), ["家計", "その他"]);
});

test("groups: 検索で絞り込む", () => {
  const g = plain(L.groups(chats, [], "しんかんせん"));
  assert.equal(g.length, 0, "ひらがなの読みまでは扱わない");
  const g2 = plain(L.groups(chats, [], "新幹線"));
  assert.deepEqual(g2.map((x) => x.category), ["旅行"]);
});

test("commands: ヒントでも検索できる", () => {
  const c = plain(L.commands([{ name: "朝", hint: "天気" }, { name: "夜", hint: "" }], "天気"));
  assert.deepEqual(c.map((x) => x.name), ["朝"]);
});
