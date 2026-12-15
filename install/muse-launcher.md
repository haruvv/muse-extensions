# muse-launcher の導入プロンプト

この下の線から最後までをコピーして、Muse のメインチャットに貼ってください。

---

Skill「muse-launcher」を導入してください。

1. 下の 2 個のファイルを、内容を一切変えずに `~/workspace/skills/muse-launcher/` に保存してください。
2. `~/workspace/home/` がなければ作ってください。
3. SKILL.md の「更新の手順」を1回実行して、Space「ランチャー」を作ってください。
4. 毎日 7:00（Asia/Tokyo）に更新する定期タスクを登録してください。

送信・購入・削除はしないでください。

### SKILL.md

~~~~markdown
---
name: muse-launcher
description: ランチャーSpaceを作り、更新する。導入時、muse-tidy・muse-quickchat・muse-shortcutsがサイドチャットやコマンドを増減したとき、毎日7:00（日本時間）の定期実行、ユーザーが「ランチャー更新」と言ったときに使う。コマンドとサイドチャットを1画面で検索し、タップでコピーして使えるようにする。
---

# muse-launcher（ランチャーSpace）

コマンドとサイドチャットを探して呼び出すための画面。サイドチャットは名前の【分類】ごとにまとまり、☆でお気に入りに入れると一番上に来る（お気に入りは端末のSpace内に保存）。検索はカタカナとひらがな、全角と半角を区別しない。

Spaceからは直接チャットを開けないことがあるので、ボタンは「コピー」にしてある。コマンドはそのまま貼って送る。「続ける」は「【家計】カード管理 で続けたい」をコピーするので、メインチャットに貼れば Muse がそのサイドチャットに案内する。

## 更新の手順

1. `~/workspace/home/state.json` から `side_chats` を、`~/workspace/home/commands.json` と muse-shortcuts の初期値から使えるコマンドを集める。
2. 次のJSONで `index.html` の `<script id="state" type="application/json">` ブロックを置き換える。
   ```json
   {
     "updated_at": "今の時刻（+09:00）",
     "commands": [{"name": "朝", "hint": "天気・予定・メール"}],
     "side_chats": [{"name": "【家計】カード管理", "purpose": "…", "last_active": "YYYY-MM-DD"}]
   }
   ```
   - 後ろに内容を続けるコマンド（「メモ」「？」「あとで」）は、`name` の最後に半角スペースを付ける。
   - muse-quickchat、muse-saver、muse-tidy、muse-cleanup が入っていれば、「？ 」「節約状況」「整理して」「お掃除」も加える。
3. Space「ランチャー」を作る（初回）か更新する。初回はタブへの固定を勧める。
4. 定期実行や自動の更新のときは通知しない。

## 「○○ で続けたい」と言われたら

その名前のサイドチャットがあれば、そこへ移って「続きをどうぞ」と1行返す。なければ似た名前を2つまで挙げる。

## 守ること

- 見た目とスクリプトは変えない。書き換えるのは state ブロックだけ。
- 外部の画像やスクリプトを読み込まない。
~~~~

### index.html

~~~~html
<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>ランチャー</title>
<style>
  :root {
    color-scheme: light dark;
    --bg: light-dark(#f6f6f3, #121212);
    --card: light-dark(#ffffff, #1e1e1e);
    --text: light-dark(#1b1b1b, #ededed);
    --sub: light-dark(#6b6b6b, #a0a0a0);
    --line: light-dark(#e6e6e1, #2c2c2c);
    --accent: light-dark(#1a5fd0, #7fb0ff);
    --chip: light-dark(#eef3fc, #1d2a40);
    --star: light-dark(#d08a00, #ffc94d);
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; background: var(--bg); color: var(--text);
    font: 15px/1.5 -apple-system, "Hiragino Sans", "Noto Sans JP", system-ui, sans-serif;
    padding: max(16px, env(safe-area-inset-top)) 16px max(24px, env(safe-area-inset-bottom));
  }
  h1 { font-size: 22px; margin: 0 0 12px; }
  .search {
    position: sticky; top: 0; z-index: 1; background: var(--bg); padding-bottom: 10px;
  }
  .search input {
    width: 100%; font: inherit; font-size: 16px; padding: 10px 14px; border-radius: 12px;
    border: 1px solid var(--line); background: var(--card); color: var(--text);
  }
  section { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; margin-bottom: 12px; }
  h2 { font-size: 13px; color: var(--sub); margin: 0 0 8px; font-weight: 600; display: flex; justify-content: space-between; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  button.chip { border: 0; background: var(--chip); color: var(--accent); padding: 8px 14px; border-radius: 999px; font: inherit; font-weight: 600; }
  button.chip small { font-weight: 400; color: var(--sub); margin-left: 4px; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; align-items: center; gap: 10px; padding: 9px 0; border-top: 1px solid var(--line); }
  li:first-child { border-top: 0; }
  li .body { flex: 1; min-width: 0; }
  li .name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .meta { color: var(--sub); font-size: 12px; }
  button.icon { border: 0; background: none; font-size: 18px; padding: 4px; color: var(--sub); }
  button.icon.on { color: var(--star); }
  button.open { border: 1px solid var(--line); background: none; color: var(--accent); border-radius: 8px; padding: 4px 10px; font: inherit; font-size: 13px; }
  .empty { color: var(--sub); }
  .toast { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); background: var(--text); color: var(--bg); padding: 8px 14px; border-radius: 10px; font-size: 13px; opacity: 0; transition: opacity .2s; pointer-events: none; }
  .toast.show { opacity: 1; }
  @media (prefers-reduced-motion: reduce) { .toast { transition: none; } }
</style>
</head>
<body>
<h1>ランチャー</h1>
<div class="search"><input id="q" type="search" placeholder="コマンドやチャットを探す" autocomplete="off"></div>

<section>
  <h2>コマンド<span>タップでコピー</span></h2>
  <div class="chips" id="commands"></div>
</section>

<div id="groups"></div>

<div class="toast" id="toast"></div>

<!-- Muse（muse-launcher Skill）がこのブロックだけを書き換える。 -->
<script id="state" type="application/json">
{
  "updated_at": "2026-12-15T07:00:00+09:00",
  "commands": [
    {"name": "朝", "hint": "天気・予定・メール"},
    {"name": "夜", "hint": "今日のふりかえり"},
    {"name": "予定", "hint": ""},
    {"name": "メモ ", "hint": "後ろに内容"},
    {"name": "？ ", "hint": "使い捨てで聞く"},
    {"name": "整理して", "hint": ""},
    {"name": "節約状況", "hint": ""},
    {"name": "お掃除", "hint": ""}
  ],
  "side_chats": [
    {"name": "【家計】カード管理", "purpose": "引き落としと明細の確認", "last_active": "2026-12-15"},
    {"name": "【旅行】年末帰省", "purpose": "新幹線と実家の予定", "last_active": "2026-12-14"},
    {"name": "【健康】ジム記録", "purpose": "", "last_active": "2026-12-02"},
    {"name": "【使い捨て】新幹線の予約開始", "purpose": "", "last_active": "2026-12-15"}
  ]
}
</script>

<!-- 並べ替えと検索のロジック。DOMに触らないので、Nodeでもテストできる（tests/launcher.test.mjs）。 -->
<script id="logic">
var Launcher = (function () {
  function category(name) {
    var m = /^【(.+?)】\s*(.*)$/.exec(String(name || ""));
    return m ? { category: m[1], title: m[2] || m[1] } : { category: "その他", title: String(name || "") };
  }

  // カタカナ→ひらがな、全角英数→半角、小文字化。「カード」でも「かーど」でも見つかるように。
  function norm(s) {
    return String(s || "")
      .replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); })
      .replace(/[！-～]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xfee0); })
      .toLowerCase().trim();
  }

  function matches(q, fields) {
    var nq = norm(q);
    if (!nq) return true;
    var hay = norm(fields.join(" "));
    return nq.split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
  }

  var ORDER = ["使い捨て"]; // 最後に回す分類

  function groups(chats, favorites, q) {
    favorites = favorites || [];
    var map = {};
    (chats || []).forEach(function (c) {
      if (!matches(q, [c.name, c.purpose])) return;
      var cat = category(c.name);
      var fav = favorites.indexOf(c.name) !== -1;
      var key = fav ? "★ お気に入り" : cat.category;
      (map[key] = map[key] || []).push({ name: c.name, title: cat.title, purpose: c.purpose || "", last_active: c.last_active || "", favorite: fav });
    });
    var keys = Object.keys(map).sort(function (a, b) {
      var fa = a === "★ お気に入り" ? -1 : ORDER.indexOf(a) !== -1 ? 1 : 0;
      var fb = b === "★ お気に入り" ? -1 : ORDER.indexOf(b) !== -1 ? 1 : 0;
      if (fa !== fb) return fa - fb;
      return latest(map[b]).localeCompare(latest(map[a]));
    });
    return keys.map(function (k) {
      return { category: k, chats: map[k].sort(function (a, b) { return b.last_active.localeCompare(a.last_active); }) };
    });
  }

  function latest(list) {
    return list.reduce(function (m, c) { return c.last_active > m ? c.last_active : m; }, "");
  }

  function commands(list, q) {
    return (list || []).filter(function (c) { return matches(q, [c.name, c.hint]); });
  }

  function openPrompt(name) { return name + " で続けたい"; }

  return { category: category, norm: norm, matches: matches, groups: groups, commands: commands, openPrompt: openPrompt };
})();
if (typeof module !== "undefined") module.exports = Launcher;
</script>

<script>
  var s = JSON.parse(document.getElementById("state").textContent);
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var KEY = "muse-launcher:favorites";
  var favs = [];
  try { favs = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { favs = []; }

  function md(d) { var m = /^\d{4}-(\d{2})-(\d{2})/.exec(d || ""); return m ? (+m[1]) + "/" + (+m[2]) : ""; }

  function render() {
    var q = $("q").value;
    var cmds = Launcher.commands(s.commands, q);
    $("commands").innerHTML = cmds.length ? cmds.map(function (c) {
      return '<button class="chip" data-copy="' + esc(c.name) + '">' + esc(c.name.trim()) + (c.hint ? "<small>" + esc(c.hint) + "</small>" : "") + "</button>";
    }).join("") : '<span class="empty">見つかりません</span>';

    var gs = Launcher.groups(s.side_chats, favs, q);
    $("groups").innerHTML = gs.length ? gs.map(function (g) {
      return "<section><h2>" + esc(g.category) + "<span>" + g.chats.length + "</span></h2><ul>" + g.chats.map(function (c) {
        return '<li><button class="icon' + (c.favorite ? " on" : "") + '" data-fav="' + esc(c.name) + '" aria-label="お気に入り">' + (c.favorite ? "★" : "☆") + "</button>" +
          '<div class="body"><div class="name">' + esc(c.title) + '</div><div class="meta">' + esc(c.purpose) + (c.last_active ? (c.purpose ? " · " : "") + "最終 " + md(c.last_active) : "") + "</div></div>" +
          '<button class="open" data-copy="' + esc(Launcher.openPrompt(c.name)) + '">続ける</button></li>';
      }).join("") + "</ul></section>";
    }).join("") : '<section><p class="empty">チャットが見つかりません</p></section>';
  }

  function toast(t) { var el = $("toast"); el.textContent = t; el.classList.add("show"); setTimeout(function () { el.classList.remove("show"); }, 1400); }

  document.body.addEventListener("click", function (e) {
    var c = e.target.closest("[data-copy]");
    if (c) {
      navigator.clipboard.writeText(c.dataset.copy).then(function () { toast("コピーしました：" + c.dataset.copy.trim()); }, function () { toast("コピーできませんでした"); });
      return;
    }
    var f = e.target.closest("[data-fav]");
    if (f) {
      var n = f.dataset.fav, i = favs.indexOf(n);
      if (i === -1) favs.push(n); else favs.splice(i, 1);
      try { localStorage.setItem(KEY, JSON.stringify(favs)); } catch (err) {}
      render();
    }
  });
  $("q").addEventListener("input", render);
  render();
</script>
</body>
</html>
~~~~
