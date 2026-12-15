# muse-home の導入プロンプト

この下の線から最後までをコピーして、Muse のメインチャットに貼ってください。

---

Skill「muse-home」を導入してください。

1. 下の 2 個のファイルを、内容を一切変えずに `~/workspace/skills/muse-home/` に保存してください。
2. `~/workspace/home/` がなければ作ってください。
3. SKILL.md の「初回の導入」の手順をそのまま実行してください。
4. 確認できたこと・できなかったことを、1行ずつ教えてください。

送信・購入・削除はしないでください。

### SKILL.md

~~~~markdown
---
name: muse-home
description: ホームSpace（自分専用ダッシュボード）を作り、毎日更新する。導入時、毎日7:00（日本時間）の定期実行、muse-tidyの整理が終わったとき、ユーザーが「ホーム更新」「ホームを更新して」と言ったときに使う。
---

# muse-home（ホームSpace）

Museのタブに固定する1画面のダッシュボード。やりかけ、サイドチャットの一覧、定期タスク、最近決まったこと、コマンドのボタンを並べる。

## 仕組み

- 画面は同じフォルダの `index.html`。見た目とスクリプトは変えない。
- 中身は `index.html` の中の `<script id="state" type="application/json">` ブロックだけ。更新のたびに、このブロックの中身を書き換えてSpaceを作り直す（または更新する）。
- 材料は `~/workspace/home/state.json`。muse-tidy と muse-shortcuts がそれぞれのキーを書き込んでいる。

## 初回の導入

1. `index.html` を `~/workspace/skills/muse-home/index.html` に保存する。
2. 次の2つを確認して、結果をユーザーに1行ずつ伝える。確認できないことは推測で埋めない。
   - 自分のサイドチャットの一覧（名前）を取得できるか。
   - 自分の定期タスクの一覧（名前と実行時刻）を取得できるか。
3. 下の「更新の手順」を1回実行して、「ホーム」という名前のSpaceを作る。ユーザーにタブへの固定を勧める。
4. 毎日 7:00（Asia/Tokyo）にこのSkillを実行する定期タスクを登録する。

## 更新の手順

1. `~/workspace/home/state.json` を読む。なければ空のものとして扱う。
2. 次のキーを埋める。
   - `side_chats`：サイドチャットの一覧を取得できるならそれを正とし、`purpose` は state.json の値を引き継ぐ。取得できなければ state.json の値をそのまま使う。
   - `scheduled`：定期タスクの一覧を取得できるならそれを使う。できなければ、このSkillとmuse-tidyの分（「毎日 7:00」「毎週日曜 21:00」）と、ユーザーが会話で頼んだ定期タスクのうち覚えているもの。
   - `open_items`、`decisions_recent`：state.json の値（muse-tidy が管理）。前回の整理以降に会話で済んだと分かったものは消してよい。
   - `commands`：state.json の値（muse-shortcuts が管理）。なければ初期値 `["朝","夜","予定","メール","メモ","あとで","整理して"]`。
   - `updated_at`：今の時刻（+09:00）。
3. 例として入っている「（例）」の項目は、実データが1件でもあれば消す。
4. 組み立てたJSONで `index.html` の state ブロックを置き換え、Space「ホーム」を更新する。state.json にも `side_chats` と `scheduled` を書き戻す（他のキーは残す）。
5. 定期実行のときはユーザーに通知しない。手動のときだけ「🏠 ホームを更新しました」の1行で返す。

## 守ること

- Spaceから外部にデータを送らない。外部の画像やスクリプトを読み込まない。
- 見た目を変えたいと頼まれたら、`<style>` の中だけを変える。
~~~~

### index.html

~~~~html
<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>ホーム</title>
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
  .updated { color: var(--sub); font-size: 12px; }
  section { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; margin-bottom: 12px; }
  h2 { font-size: 13px; color: var(--sub); margin: 0 0 8px; font-weight: 600; letter-spacing: .02em; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { padding: 8px 0; border-top: 1px solid var(--line); }
  li:first-child { border-top: 0; padding-top: 0; }
  .meta { color: var(--sub); font-size: 12px; }
  .you { color: var(--warn); font-weight: 600; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  button.chip {
    border: 0; background: var(--chip); color: var(--accent);
    padding: 8px 14px; border-radius: 999px; font: inherit; font-weight: 600;
  }
  button.chip:active { opacity: .6; }
  .empty { color: var(--sub); }
  .toast {
    position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%);
    background: var(--text); color: var(--bg); padding: 8px 14px; border-radius: 10px;
    font-size: 13px; opacity: 0; transition: opacity .2s; pointer-events: none;
  }
  .toast.show { opacity: 1; }
  @media (prefers-reduced-motion: reduce) { .toast { transition: none; } }
</style>
</head>
<body>
<header>
  <h1>ホーム</h1>
  <span class="updated" id="updated"></span>
</header>

<section>
  <h2>コマンド（タップでコピー）</h2>
  <div class="chips" id="commands"></div>
</section>

<section>
  <h2>やりかけ</h2>
  <ul id="open"></ul>
</section>

<section>
  <h2>サイドチャット</h2>
  <ul id="chats"></ul>
</section>

<section>
  <h2>定期タスク</h2>
  <ul id="tasks"></ul>
</section>

<section>
  <h2>最近決まったこと</h2>
  <ul id="decisions"></ul>
</section>

<div class="toast" id="toast"></div>

<!-- Muse（muse-home Skill）がこのブロックだけを書き換える。 -->
<script id="state" type="application/json">
{
  "updated_at": "2026-12-15T07:00:00+09:00",
  "commands": ["朝", "夜", "予定", "メール", "メモ", "あとで", "整理して"],
  "open_items": [
    {"text": "（例）加湿器の比較", "waiting_on": "user", "since": "2026-12-12", "chat": "メイン"}
  ],
  "side_chats": [
    {"name": "（例）【家計】カード管理", "purpose": "引き落としと明細の確認", "last_active": "2026-12-15"}
  ],
  "scheduled": [
    {"name": "今週のまとめ（muse-tidy）", "when": "毎週日曜 21:00"},
    {"name": "ホーム更新（muse-home）", "when": "毎日 7:00"}
  ],
  "decisions_recent": [
    {"date": "2026-12-15", "text": "（例）年末の帰省は12/29出発"}
  ]
}
</script>

<script>
  const s = JSON.parse(document.getElementById('state').textContent);
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const md = (d) => { const m = /^\d{4}-(\d{2})-(\d{2})/.exec(d || ''); return m ? `${+m[1]}/${+m[2]}` : ''; };

  if (s.updated_at) {
    const d = new Date(s.updated_at);
    $('updated').textContent = isNaN(d) ? '' :
      `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} 更新`;
  }

  const list = (id, items, render, emptyText) => {
    $(id).innerHTML = items && items.length
      ? items.map((x) => `<li>${render(x)}</li>`).join('')
      : `<li class="empty">${emptyText}</li>`;
  };

  list('open', s.open_items, (x) =>
    `${esc(x.text)}<div class="meta">${x.waiting_on === 'user' ? '<span class="you">あなたの番</span>' : 'Museが対応中'} · ${esc(x.chat || 'メイン')} · ${md(x.since)}〜</div>`,
    'やりかけはありません');

  list('chats', s.side_chats, (x) =>
    `${esc(x.name)}<div class="meta">${esc(x.purpose || '')}${x.last_active ? ' · 最終 ' + md(x.last_active) : ''}</div>`,
    'サイドチャットはまだありません');

  list('tasks', s.scheduled, (x) =>
    `${esc(x.name)}<div class="meta">${esc(x.when || '')}</div>`,
    '定期タスクはありません');

  list('decisions', s.decisions_recent, (x) =>
    `${esc(x.text)}<div class="meta">${md(x.date)}</div>`,
    'まだありません');

  const toast = (t) => { const el = $('toast'); el.textContent = t; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 1400); };
  $('commands').innerHTML = (s.commands || []).map((c) => `<button class="chip" data-c="${esc(c)}">${esc(c)}</button>`).join('');
  $('commands').addEventListener('click', async (e) => {
    const b = e.target.closest('button.chip'); if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.c); toast(`「${b.dataset.c}」をコピーしました`); }
    catch { toast('コピーできませんでした'); }
  });
</script>
</body>
</html>
~~~~
