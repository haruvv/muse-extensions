import { HttpError } from "./http";

/**
 * トークンの置き場所は2通り。
 * 1. wrangler secret の HUB_TOKEN / VIEW_TOKEN（Mac から wrangler で入れる場合）
 * 2. KV の "auth"（スマホだけで導入する場合。/setup で一度だけ発行し、ハッシュだけを保存する）
 * secret があればそちらが優先され、/setup は使えなくなる。
 */
export interface StoredAuth {
  write_hash: string;
  read_hash: string;
  created_at: string;
}

const KEY = "auth";

export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomToken(prefix: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  // URL やコピーで崩れない文字だけ（base64url）
  const b64 = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${prefix}_${b64}`;
}

export async function getStoredAuth(kv: KVNamespace): Promise<StoredAuth | null> {
  return (await kv.get(KEY, "json")) as StoredAuth | null;
}

export function hasSecretTokens(env: { HUB_TOKEN?: string; VIEW_TOKEN?: string }): boolean {
  return !!(env.HUB_TOKEN && env.VIEW_TOKEN);
}

/** 一度だけトークンを発行する。すでに設定済みなら 409。 */
export async function setupTokens(
  kv: KVNamespace,
  env: { HUB_TOKEN?: string; VIEW_TOKEN?: string },
  now: string,
): Promise<{ hub_token: string; view_token: string }> {
  if (hasSecretTokens(env) || (await getStoredAuth(kv))) throw new HttpError(409, "already set up");
  const hub = randomToken("hub");
  const view = randomToken("view");
  const auth: StoredAuth = { write_hash: await sha256(hub), read_hash: await sha256(view), created_at: now };
  await kv.put(KEY, JSON.stringify(auth));
  // 書き込みの競合で別のリクエストが先に入っていたら、自分の分は無効として扱う
  const saved = await getStoredAuth(kv);
  if (saved?.write_hash !== auth.write_hash) throw new HttpError(409, "already set up");
  return { hub_token: hub, view_token: view };
}

export const SETUP_HTML = `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>muse-hub の初期設定</title>
<style>
  :root { color-scheme: light dark; --bg: light-dark(#f6f6f3,#121212); --card: light-dark(#fff,#1e1e1e); --text: light-dark(#1b1b1b,#ededed);
    --sub: light-dark(#6b6b6b,#a0a0a0); --line: light-dark(#e6e6e1,#2c2c2c); --accent: light-dark(#1a5fd0,#7fb0ff); --warn: light-dark(#a35a00,#ffb661); }
  body { margin: 0; background: var(--bg); color: var(--text); font: 15px/1.6 -apple-system, "Hiragino Sans", system-ui, sans-serif; padding: 20px 16px; }
  h1 { font-size: 22px; margin: 0 0 12px; }
  section { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 14px; margin-bottom: 12px; }
  button { font: inherit; font-size: 16px; border: 0; border-radius: 10px; padding: 10px 16px; background: var(--accent); color: var(--bg); font-weight: 600; }
  code { display: block; word-break: break-all; background: var(--bg); border: 1px solid var(--line); border-radius: 8px; padding: 8px; margin: 6px 0; font-size: 14px; }
  .sub { color: var(--sub); font-size: 13px; } .warn { color: var(--warn); font-weight: 600; }
  .row { display: flex; gap: 8px; align-items: center; } .row code { flex: 1; }
</style></head><body>
<h1>muse-hub の初期設定</h1>
<div id="start"><section>
  <p>Muse 用（読み書き）とダッシュボード用（読み取り専用）の2つのトークンを発行します。<b>表示されるのは一度だけ</b>なので、パスワード管理アプリなどに保存してください。</p>
  <button id="go">トークンを発行する</button>
  <p class="sub" id="err"></p>
</section></div>
<div id="done" hidden>
  <section><p class="warn">この画面を閉じると二度と表示されません。</p>
    <p><b>Muse 用（HUB_TOKEN）</b><br><span class="sub">Muse のカスタムコネクタに設定する</span></p>
    <div class="row"><code id="hub"></code><button data-copy="hub">コピー</button></div>
    <p><b>ダッシュボード用（VIEW_TOKEN）</b><br><span class="sub">このサイトのトップページで入力する</span></p>
    <div class="row"><code id="view"></code><button data-copy="view">コピー</button></div>
  </section>
  <section><p>次は Muse に <code>install/muse-hub.md</code> を貼って、コネクタを作ってもらいます。URL はこのサイトのアドレス（<span id="origin"></span>）です。</p>
    <p><a href="/">ダッシュボードを開く</a></p></section>
</div>
<script>
  document.getElementById("origin").textContent = location.origin;
  document.getElementById("go").addEventListener("click", function () {
    this.disabled = true;
    fetch("/setup", { method: "POST" }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); }).then(function (x) {
      if (!x.ok) { document.getElementById("err").textContent = x.j.error === "already set up" ? "すでに設定済みです。" : "失敗しました：" + x.j.error; return; }
      document.getElementById("hub").textContent = x.j.hub_token;
      document.getElementById("view").textContent = x.j.view_token;
      try { localStorage.setItem("muse-hub:token", x.j.view_token); } catch (e) {}
      document.getElementById("start").hidden = true; document.getElementById("done").hidden = false;
    });
  });
  document.body.addEventListener("click", function (e) {
    var b = e.target.closest("[data-copy]"); if (!b) return;
    navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent).then(function () { b.textContent = "済"; });
  });
</script></body></html>`;

export const SETUP_DONE_HTML = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>muse-hub</title></head>
<body style="font:15px/1.6 system-ui,sans-serif;padding:20px">
<p>muse-hub はすでに設定済みです。トークンを作り直すときは、Cloudflare の KV「HUB」から <code>auth</code> を削除してから、もう一度このページを開いてください。</p>
<p><a href="/">ダッシュボードへ</a></p></body></html>`;
