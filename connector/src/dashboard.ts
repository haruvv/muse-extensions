/**
 * Muse の外から見るスマホ用ダッシュボード。Muse が落ちていても、やりかけ・決定事項・
 * 定期タスク・別経路の点検状況を見られて、メモも残せる（次に Muse が拾う）。
 * ホーム画面に追加できるよう、manifest とアイコンも返す。
 */
export const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1a5fd0"/><path d="M18 44V22l14 12 14-12v22" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export const MANIFEST = {
  name: "muse-hub",
  short_name: "hub",
  start_url: "/",
  display: "standalone",
  background_color: "#121212",
  theme_color: "#1a5fd0",
  icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
};

export const DASHBOARD_HTML = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#1a5fd0">
<meta name="apple-mobile-web-app-capable" content="yes">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/icon.svg">
<link rel="apple-touch-icon" href="/icon.svg">
<title>muse-hub</title>
<style>
  :root { color-scheme: light dark;
    --bg: light-dark(#f6f6f3, #121212); --card: light-dark(#fff, #1e1e1e); --text: light-dark(#1b1b1b, #ededed);
    --sub: light-dark(#6b6b6b, #a0a0a0); --line: light-dark(#e6e6e1, #2c2c2c); --accent: light-dark(#1a5fd0, #7fb0ff);
    --warn: light-dark(#a35a00, #ffb661); --ok: light-dark(#1d7a3d, #6fd08f); --ng: light-dark(#b3261e, #ff8a80); }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--text); font: 15px/1.5 -apple-system, "Hiragino Sans", "Noto Sans JP", system-ui, sans-serif;
    padding: max(16px, env(safe-area-inset-top)) 16px max(24px, env(safe-area-inset-bottom)); }
  header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 12px; }
  h1 { font-size: 22px; margin: 0; }
  .sub { color: var(--sub); font-size: 12px; }
  section { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; margin-bottom: 12px; }
  h2 { font-size: 13px; color: var(--sub); margin: 0 0 8px; font-weight: 600; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { padding: 8px 0; border-top: 1px solid var(--line); }
  li:first-child { border-top: 0; padding-top: 0; }
  .you { color: var(--warn); font-weight: 600; }
  .ok { color: var(--ok); } .ng { color: var(--ng); }
  .brief li { border: 0; padding: 2px 0; }
  form { display: flex; gap: 8px; }
  input, button { font: inherit; font-size: 16px; }
  input { flex: 1; min-width: 0; padding: 9px 12px; border-radius: 10px; border: 1px solid var(--line); background: var(--bg); color: var(--text); }
  button { border: 0; border-radius: 10px; padding: 9px 14px; background: var(--accent); color: var(--bg); font-weight: 600; }
  button.ghost { background: none; color: var(--sub); padding: 4px 0; font-size: 13px; font-weight: 400; }
  .empty { color: var(--sub); }
  .error { color: var(--ng); }
  #login { display: none; }
</style>
</head>
<body>
<header><h1>muse-hub</h1><span class="sub" id="updated"></span></header>

<section id="login">
  <h2>トークンを入れてください</h2>
  <p class="sub">VIEW_TOKEN（読み取り専用）を使います。この端末にだけ保存されます。</p>
  <form id="loginForm"><input id="token" type="password" autocomplete="off" placeholder="VIEW_TOKEN"><button>開く</button></form>
  <p class="error" id="loginError"></p>
</section>

<div id="app" hidden>
  <section><h2>今日</h2><ul class="brief" id="brief"><li class="empty">読み込み中…</li></ul></section>
  <section><h2>やりかけ</h2><ul id="open"></ul></section>
  <section><h2>最近決まったこと</h2><ul id="decisions"></ul></section>
  <section><h2>定期タスク</h2><ul id="scheduled"></ul></section>
  <section><h2>別経路の点検</h2><ul id="lifelines"></ul></section>
  <section>
    <h2>メモ（次に Muse が拾います）</h2>
    <form id="noteForm"><input id="note" maxlength="2000" placeholder="例：牛乳を買う"><button>追加</button></form>
    <ul id="notes" style="margin-top:8px"></ul>
  </section>
  <button class="ghost" id="logout">この端末からトークンを消す</button>
</div>

<script>
  var KEY = "muse-hub:token";
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var md = function (d) { var m = /^\\d{4}-(\\d{2})-(\\d{2})/.exec(d || ""); return m ? (+m[1]) + "/" + (+m[2]) : ""; };

  function api(path, opts) {
    opts = opts || {};
    var headers = { authorization: "Bearer " + localStorage.getItem(KEY) };
    if (opts.body) headers["content-type"] = "application/json";
    return fetch(path, { method: opts.method || "GET", headers: headers, body: opts.body ? JSON.stringify(opts.body) : undefined })
      .then(function (r) { if (r.status === 401) throw new Error("auth"); if (!r.ok) throw new Error(String(r.status)); return r.status === 204 ? null : r.json(); });
  }

  function list(id, items, render, empty) {
    $(id).innerHTML = items && items.length ? items.map(function (x) { return "<li>" + render(x) + "</li>"; }).join("") : '<li class="empty">' + empty + "</li>";
  }

  function load() {
    Promise.all([api("/api/state"), api("/api/notes?limit=10")]).then(function (r) {
      var s = r[0], n = r[1].notes;
      $("login").style.display = "none"; $("app").hidden = false;
      if (s.updated_at) $("updated").textContent = md(s.updated_at) + " " + s.updated_at.slice(11, 16) + " 同期";
      list("open", s.open_items, function (x) { return esc(x.text) + '<div class="sub">' + (x.waiting_on === "user" ? '<span class="you">あなたの番</span>' : "Museが対応中") + (x.since ? " · " + md(x.since) + "〜" : "") + "</div>"; }, "やりかけはありません");
      list("decisions", s.decisions_recent, function (x) { return esc(x.text) + '<div class="sub">' + md(x.date) + "</div>"; }, "まだありません");
      list("scheduled", s.scheduled, function (x) { return esc(x.name) + '<div class="sub">' + esc(x.when) + "</div>"; }, "まだ同期されていません");
      list("lifelines", s.lifelines, function (x) { return esc(x.name) + ' <span class="' + (x.ok === false ? "ng" : x.ok ? "ok" : "sub") + '">' + (x.ok === false ? "✕ 届かず" : x.ok ? "✓ 通じた" : "未点検") + "</span>" + (x.last_checked ? '<div class="sub">' + md(x.last_checked) + " に点検</div>" : ""); }, "まだ設定されていません");
      list("notes", n, function (x) { return esc(x.text) + '<div class="sub">' + md(x.at) + " " + x.at.slice(11, 16) + (x.source === "dashboard" ? " · ここから" : " · Museから") + "</div>"; }, "メモはありません");
    }).catch(function (e) {
      if (e.message === "auth") { localStorage.removeItem(KEY); showLogin("トークンが違うようです"); }
      else $("brief").innerHTML = '<li class="error">読み込めませんでした（' + esc(e.message) + "）</li>";
    });
    api("/api/briefing").then(function (b) {
      list("brief", b.lines, function (x) { return esc(x); }, "—");
    }).catch(function () { $("brief").innerHTML = '<li class="empty">天気を取得できませんでした</li>'; });
  }

  function showLogin(msg) { $("app").hidden = true; $("login").style.display = "block"; $("loginError").textContent = msg || ""; }

  $("loginForm").addEventListener("submit", function (e) {
    e.preventDefault(); var t = $("token").value.trim(); if (!t) return;
    localStorage.setItem(KEY, t); $("token").value = ""; load();
  });
  $("noteForm").addEventListener("submit", function (e) {
    e.preventDefault(); var t = $("note").value.trim(); if (!t) return;
    api("/api/notes", { method: "POST", body: { text: t } }).then(function () { $("note").value = ""; load(); });
  });
  $("logout").addEventListener("click", function () { localStorage.removeItem(KEY); showLogin(); });

  if (localStorage.getItem(KEY)) load(); else showLogin();
</script>
</body>
</html>`;
