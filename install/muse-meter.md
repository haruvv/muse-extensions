# muse-meter の導入プロンプト

この下の線から最後までをコピーして、Muse のメインチャットに貼ってください。

---

Skill「muse-meter」を導入してください。

1. 下の 2 個のファイルを、内容を一切変えずに `~/workspace/skills/muse-meter/` に保存してください。
2. `~/workspace/home/` がなければ作ってください。
3. SKILL.md の「導入時」の手順を実行してください。

送信・購入・削除はしないでください。

### SKILL.md

~~~~markdown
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
~~~~

### index.html

~~~~html
<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>トークン家計簿</title>
<style>
  :root {
    color-scheme: light dark;
    --bg: light-dark(#f6f6f3, #121212);
    --card: light-dark(#ffffff, #1e1e1e);
    --text: light-dark(#1b1b1b, #ededed);
    --sub: light-dark(#6b6b6b, #a0a0a0);
    --line: light-dark(#e6e6e1, #2c2c2c);
    --light: light-dark(#b9d3f7, #2f4c78);
    --mid: light-dark(#5b93e6, #5b8fd8);
    --heavy: light-dark(#1a4fa8, #a9c8ff);
    --accent: light-dark(#1a5fd0, #7fb0ff);
    --warn: light-dark(#a35a00, #ffb661);
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; background: var(--bg); color: var(--text);
    font: 15px/1.5 -apple-system, "Hiragino Sans", "Noto Sans JP", system-ui, sans-serif;
    padding: max(16px, env(safe-area-inset-top)) 16px max(24px, env(safe-area-inset-bottom));
  }
  header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 12px; }
  h1 { font-size: 22px; margin: 0; }
  .badge { font-size: 12px; padding: 2px 10px; border-radius: 999px; background: var(--line); color: var(--sub); }
  .badge.on { background: var(--accent); color: var(--bg); }
  section { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; margin-bottom: 12px; }
  h2 { font-size: 13px; color: var(--sub); margin: 0 0 8px; font-weight: 600; }
  .tabs { display: flex; gap: 6px; margin-bottom: 12px; }
  .tabs button { flex: 1; border: 1px solid var(--line); background: var(--card); color: var(--text); padding: 6px; border-radius: 10px; font: inherit; }
  .tabs button[aria-pressed="true"] { background: var(--text); color: var(--bg); border-color: var(--text); }
  .total { font-size: 28px; font-weight: 700; }
  .total small { font-size: 13px; color: var(--sub); font-weight: 400; margin-left: 4px; }
  .delta { font-size: 13px; color: var(--sub); }
  .bars { display: flex; align-items: flex-end; gap: 6px; height: 120px; margin-top: 8px; }
  .bar { flex: 1; display: flex; flex-direction: column-reverse; gap: 2px; height: 100%; }
  .seg { border-radius: 3px; min-height: 0; }
  .seg.l { background: var(--light); } .seg.m { background: var(--mid); } .seg.h { background: var(--heavy); }
  .labels { display: flex; gap: 6px; font-size: 11px; color: var(--sub); text-align: center; margin-top: 4px; }
  .labels span { flex: 1; }
  .legend { display: flex; gap: 12px; font-size: 12px; color: var(--sub); margin-top: 8px; }
  .legend i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 4px; vertical-align: -1px; }
  .row { display: flex; justify-content: space-between; align-items: center; padding: 7px 0; border-top: 1px solid var(--line); }
  .row:first-child { border-top: 0; }
  .meter { height: 6px; background: var(--line); border-radius: 3px; margin-top: 4px; overflow: hidden; }
  .meter b { display: block; height: 100%; background: var(--mid); }
  .meta { color: var(--sub); font-size: 12px; }
  .tip { color: var(--warn); }
  .empty { color: var(--sub); }
  .note { color: var(--sub); font-size: 11px; text-align: center; margin-top: 4px; }
</style>
</head>
<body>
<header>
  <h1>トークン家計簿</h1>
  <span class="badge" id="saver">節約モード オフ</span>
</header>

<div class="tabs" role="group" aria-label="期間">
  <button data-days="7" aria-pressed="true">7日</button>
  <button data-days="14" aria-pressed="false">14日</button>
  <button data-days="30" aria-pressed="false">30日</button>
</div>

<section>
  <h2>推定の重さ（軽=1・中=3・重=10）</h2>
  <div class="total" id="total"></div>
  <div class="delta" id="delta"></div>
  <div class="bars" id="bars"></div>
  <div class="labels" id="labels"></div>
  <div class="legend"><span><i class="seg l"></i>軽</span><span><i class="seg m"></i>中</span><span><i class="seg h"></i>重</span></div>
</section>

<section>
  <h2>何に使ったか</h2>
  <div id="kinds"></div>
</section>

<section>
  <h2>重かったタスク</h2>
  <div id="top"></div>
</section>

<section>
  <h2>節約のヒント</h2>
  <div id="tips"></div>
</section>

<p class="note" id="updated"></p>

<!-- Muse（muse-meter Skill）がこのブロックだけを書き換える。 -->
<script id="state" type="application/json">
{
  "updated_at": "2026-12-15T07:00:00+09:00",
  "today": "2026-12-15",
  "saver": {"on": false},
  "usage": [
    {"at": "2026-12-09T08:00:00+09:00", "task": "朝のまとめ", "weight": "軽", "kind": "定型", "scheduled": true},
    {"at": "2026-12-10T08:00:00+09:00", "task": "朝のまとめ", "weight": "軽", "kind": "定型", "scheduled": true},
    {"at": "2026-12-10T21:00:00+09:00", "task": "加湿器の比較", "weight": "重", "kind": "ブラウザ", "scheduled": false},
    {"at": "2026-12-11T08:00:00+09:00", "task": "朝のまとめ", "weight": "軽", "kind": "定型", "scheduled": true},
    {"at": "2026-12-11T12:00:00+09:00", "task": "価格チェック", "weight": "中", "kind": "ブラウザ", "scheduled": true},
    {"at": "2026-12-12T12:00:00+09:00", "task": "価格チェック", "weight": "中", "kind": "ブラウザ", "scheduled": true},
    {"at": "2026-12-12T19:00:00+09:00", "task": "年末の帰省ルート", "weight": "中", "kind": "調査", "scheduled": false},
    {"at": "2026-12-13T12:00:00+09:00", "task": "価格チェック", "weight": "中", "kind": "ブラウザ", "scheduled": true},
    {"at": "2026-12-13T15:00:00+09:00", "task": "年賀状の画像", "weight": "重", "kind": "生成", "scheduled": false},
    {"at": "2026-12-14T12:00:00+09:00", "task": "価格チェック", "weight": "中", "kind": "ブラウザ", "scheduled": true},
    {"at": "2026-12-14T21:00:00+09:00", "task": "今週のまとめ", "weight": "中", "kind": "整理", "scheduled": true},
    {"at": "2026-12-15T08:00:00+09:00", "task": "朝のまとめ", "weight": "軽", "kind": "定型", "scheduled": true},
    {"at": "2026-12-15T09:30:00+09:00", "task": "新幹線の予約開始日", "weight": "軽", "kind": "会話", "scheduled": false}
  ]
}
</script>

<!-- 集計ロジック。DOMに触らないので、Nodeでもテストできる（tests/meter.test.mjs）。 -->
<script id="logic">
var Meter = (function () {
  var POINTS = { "軽": 1, "中": 3, "重": 10 };

  function dayKey(iso) { return String(iso || "").slice(0, 10); }

  function addDays(key, n) {
    var d = new Date(key + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  function points(row) { return POINTS[row.weight] || 0; }

  function inRange(rows, today, days, offset) {
    var end = addDays(today, -(offset || 0));
    var start = addDays(end, -(days - 1));
    return rows.filter(function (r) { var k = dayKey(r.at); return k >= start && k <= end; });
  }

  function total(rows) { return rows.reduce(function (s, r) { return s + points(r); }, 0); }

  function byDay(rows, today, days) {
    var out = [];
    for (var i = days - 1; i >= 0; i--) {
      var key = addDays(today, -i);
      var day = { date: key, "軽": 0, "中": 0, "重": 0 };
      rows.forEach(function (r) { if (dayKey(r.at) === key && day[r.weight] !== undefined) day[r.weight] += points(r); });
      out.push(day);
    }
    return out;
  }

  function byKind(rows) {
    var map = {};
    rows.forEach(function (r) { var k = r.kind || "その他"; map[k] = (map[k] || 0) + points(r); });
    return Object.keys(map).map(function (k) { return { kind: k, points: map[k] }; })
      .sort(function (a, b) { return b.points - a.points; });
  }

  function topTasks(rows, n) {
    var map = {};
    rows.forEach(function (r) {
      var t = map[r.task] || (map[r.task] = { task: r.task, points: 0, count: 0, scheduled: !!r.scheduled });
      t.points += points(r); t.count += 1;
    });
    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return b.points - a.points || b.count - a.count; }).slice(0, n || 3);
  }

  function tips(rows) {
    var out = [];
    var all = total(rows) || 1;
    var sched = total(rows.filter(function (r) { return r.scheduled; }));
    topTasks(rows.filter(function (r) { return r.scheduled; }), 5).forEach(function (t) {
      if (t.count >= 4 && t.points >= 9) {
        out.push("定期の「" + t.task + "」が" + t.count + "回。頻度を半分にすると約" + Math.round(t.points / 2) + "減らせそう");
      }
    });
    var browser = total(rows.filter(function (r) { return r.kind === "ブラウザ"; }));
    if (browser / all >= 0.4) out.push("ブラウザ操作が全体の" + Math.round(browser / all * 100) + "%。コネクタで取れる情報はコネクタに");
    if (sched / all >= 0.5) out.push("定期タスクが全体の" + Math.round(sched / all * 100) + "%。結果を見ていないものは止める候補");
    return out;
  }

  return { POINTS: POINTS, addDays: addDays, inRange: inRange, total: total, byDay: byDay, byKind: byKind, topTasks: topTasks, tips: tips };
})();
if (typeof module !== "undefined") module.exports = Meter;
</script>

<script>
  var s = JSON.parse(document.getElementById("state").textContent);
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var today = s.today || new Date().toISOString().slice(0, 10);

  if (s.saver && s.saver.on) { $("saver").textContent = "節約モード オン"; $("saver").classList.add("on"); }
  if (s.updated_at) $("updated").textContent = "推定値です（Museの自己申告）。正確な残量はアプリの設定で確認してください。" ;

  function render(days) {
    var rows = Meter.inRange(s.usage || [], today, days, 0);
    var prev = Meter.inRange(s.usage || [], today, days, days);
    var t = Meter.total(rows), p = Meter.total(prev);
    $("total").innerHTML = t + "<small>pt / " + rows.length + "タスク</small>";
    $("delta").textContent = prev.length ? ("前の" + days + "日より " + (t >= p ? "+" : "") + (t - p) + "pt") : "";

    var daysData = Meter.byDay(rows, today, days);
    var max = Math.max.apply(null, daysData.map(function (d) { return d["軽"] + d["中"] + d["重"]; }).concat([1]));
    $("bars").innerHTML = daysData.map(function (d) {
      return '<div class="bar" title="' + d.date + '">' +
        ['軽', '中', '重'].map(function (w, i) { return '<div class="seg ' + 'lmh'[i] + '" style="height:' + (d[w] / max * 100) + '%"></div>'; }).join("") +
        "</div>";
    }).join("");
    var step = days > 14 ? 5 : days > 7 ? 2 : 1;
    $("labels").innerHTML = daysData.map(function (d, i) {
      return "<span>" + ((daysData.length - 1 - i) % step === 0 ? (+d.date.slice(8)) : "") + "</span>";
    }).join("");

    var kinds = Meter.byKind(rows), kmax = (kinds[0] && kinds[0].points) || 1;
    $("kinds").innerHTML = kinds.length ? kinds.map(function (k) {
      return '<div class="row" style="display:block"><div style="display:flex;justify-content:space-between"><span>' + esc(k.kind) + "</span><span>" + k.points + 'pt</span></div><div class="meter"><b style="width:' + (k.points / kmax * 100) + '%"></b></div></div>';
    }).join("") : '<p class="empty">記録がありません</p>';

    var top = Meter.topTasks(rows, 3);
    $("top").innerHTML = top.length ? top.map(function (x) {
      return '<div class="row"><div>' + esc(x.task) + '<div class="meta">' + x.count + "回" + (x.scheduled ? " · 定期" : "") + "</div></div><b>" + x.points + "pt</b></div>";
    }).join("") : '<p class="empty">記録がありません</p>';

    var tp = Meter.tips(rows);
    $("tips").innerHTML = tp.length ? tp.map(function (x) { return '<div class="row tip">' + esc(x) + "</div>"; }).join("") : '<p class="empty">いまのところ大きな無駄はなさそうです</p>';
  }

  document.querySelector(".tabs").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    document.querySelectorAll(".tabs button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
    render(+b.dataset.days);
  });
  render(7);
</script>
</body>
</html>
~~~~
