import { test } from "node:test";
import assert from "node:assert/strict";
import { loadLogic, loadState } from "./load.mjs";

const Meter = loadLogic("skills/muse-meter/index.html", "Meter");
const plain = (x) => JSON.parse(JSON.stringify(x));
const row = (at, weight, extra = {}) => ({ at: `${at}T12:00:00+09:00`, task: "t", weight, kind: "会話", ...extra });

test("points: 軽=1, 中=3, 重=10, 不明=0", () => {
  assert.equal(Meter.total([row("2026-12-15", "軽"), row("2026-12-15", "中"), row("2026-12-15", "重"), row("2026-12-15", "?")]), 14);
});

test("inRange: 当日を含むN日、offsetで前の期間", () => {
  const rows = [row("2026-12-09", "軽"), row("2026-12-08", "軽"), row("2026-12-15", "軽")];
  assert.equal(Meter.inRange(rows, "2026-12-15", 7, 0).length, 2);
  assert.equal(Meter.inRange(rows, "2026-12-15", 7, 7).length, 1);
});

test("addDays: 月をまたぐ", () => {
  assert.equal(Meter.addDays("2026-12-01", -1), "2026-11-30");
  assert.equal(Meter.addDays("2026-12-31", 1), "2027-01-01");
});

test("byDay: 日数ぶんの枠を作り、記録のない日は0", () => {
  const d = Meter.byDay([row("2026-12-15", "重")], "2026-12-15", 3);
  assert.deepEqual(plain(d).map((x) => x.date), ["2026-12-13", "2026-12-14", "2026-12-15"]);
  assert.equal(d[2]["重"], 10);
  assert.equal(d[0]["重"] + d[0]["中"] + d[0]["軽"], 0);
});

test("byKind: 重い順", () => {
  const k = Meter.byKind([row("2026-12-15", "軽", { kind: "会話" }), row("2026-12-15", "重", { kind: "生成" })]);
  assert.deepEqual(plain(k).map((x) => x.kind), ["生成", "会話"]);
});

test("tips: 何度も動く重めの定期タスクと、ブラウザの多さを指摘する", () => {
  const rows = Array.from({ length: 4 }, (_, i) => row(`2026-12-1${i}`, "中", { task: "価格チェック", kind: "ブラウザ", scheduled: true }));
  const tips = Meter.tips(rows);
  assert.ok(tips.some((t) => t.includes("価格チェック")));
  assert.ok(tips.some((t) => t.includes("ブラウザ")));
});

test("tips: 軽い記録だけなら何も言わない", () => {
  assert.deepEqual(plain(Meter.tips([row("2026-12-15", "軽")])), []);
});

test("例のデータで描画に必要な値がそろう", () => {
  const s = loadState("skills/muse-meter/index.html");
  const rows = Meter.inRange(s.usage, s.today, 7, 0);
  assert.ok(Meter.total(rows) > 0);
});
