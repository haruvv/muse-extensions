import { authorize, Env, errorResponse, HttpError, json, readJson } from "./http";
import { getState, jstDate, patchState, toJst } from "./state";
import { addNote, deleteNote, listNotes } from "./notes";
import { fetchForecast } from "./weather";
import { fetchHolidays, holidaysBetween, longWeekends, nextHoliday } from "./holidays";
import { buildBriefing } from "./briefing";
import { openapi } from "./openapi";
import { DASHBOARD_HTML, ICON_SVG, MANIFEST } from "./dashboard";
import { getStoredAuth, hasSecretTokens, SETUP_DONE_HTML, SETUP_HTML, setupTokens } from "./tokens";

const PAGE_HEADERS = {
  "content-type": "text/html; charset=utf-8",
  // ダッシュボードは自分自身の API だけを呼ぶ。外部のスクリプトや画像は読み込まない。
  "content-security-policy":
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "cache-control": "no-store",
};

type Handler = (req: Request, env: Env, url: URL, params: Record<string, string>) => Promise<Response> | Response;
interface Route {
  method: string;
  pattern: RegExp;
  keys: string[];
  handler: Handler;
}

const routes: Route[] = [];
function route(method: string, path: string, handler: Handler) {
  const keys: string[] = [];
  const pattern = new RegExp("^" + path.replace(/:(\w+)/g, (_, k) => (keys.push(k), "([^/]+)")) + "$");
  routes.push({ method, pattern, keys, handler });
}

async function isSetUp(env: Env): Promise<boolean> {
  return hasSecretTokens(env) || !!(await getStoredAuth(env.HUB));
}

route("GET", "/", async (_req, env) => {
  if (!(await isSetUp(env))) return new Response(null, { status: 302, headers: { location: "/setup" } });
  return new Response(DASHBOARD_HTML, { headers: PAGE_HEADERS });
});

route("GET", "/setup", async (_req, env) =>
  new Response((await isSetUp(env)) ? SETUP_DONE_HTML : SETUP_HTML, { headers: PAGE_HEADERS }),
);

route("POST", "/setup", async (req, env) => {
  // 他のサイトのページから発行させられないよう、同じオリジンからの送信だけを受け付ける
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) throw new HttpError(403, "cross-origin setup is not allowed");
  return json(await setupTokens(env.HUB, env, toJst(new Date())), { status: 201 });
});
route("GET", "/manifest.webmanifest", () =>
  new Response(JSON.stringify(MANIFEST), { headers: { "content-type": "application/manifest+json" } }),
);
route("GET", "/icon.svg", () =>
  new Response(ICON_SVG, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=86400" } }),
);
route("GET", "/openapi.json", (_req, _env, url) => json(openapi(url.origin)));

route("GET", "/api/state", async (req, env) => {
  await authorize(req, env, "read");
  return json(await getState(env.HUB));
});

route("PATCH", "/api/state", async (req, env) => {
  await authorize(req, env, "write");
  return json(await patchState(env.HUB, await readJson(req), new Date()));
});

route("GET", "/api/notes", async (req, env, url) => {
  await authorize(req, env, "read");
  const limit = Number(url.searchParams.get("limit") ?? 20) || 20;
  const tag = url.searchParams.get("tag") ?? undefined;
  return json({ notes: await listNotes(env.HUB, { limit, tag }) });
});

route("POST", "/api/notes", async (req, env) => {
  // The dashboard uses the read-only token, but adding a note from the phone is the point of it,
  // so notes accept either token. They never trigger anything on their own.
  const role = await authorize(req, env, "read");
  const note = await addNote(env.HUB, await readJson(req), role === "write" ? "muse" : "dashboard", new Date());
  return json(note, { status: 201 });
});

route("DELETE", "/api/notes/:id", async (req, env, _url, p) => {
  await authorize(req, env, "write");
  if (!(await deleteNote(env.HUB, p.id))) throw new HttpError(404, "note not found");
  return new Response(null, { status: 204 });
});

route("GET", "/api/weather", async (req, env, url) => {
  await authorize(req, env, "read");
  const office = url.searchParams.get("office") ?? env.DEFAULT_OFFICE ?? "130000";
  return json(await fetchForecast(office, url.searchParams.get("area") ?? undefined));
});

route("GET", "/api/holidays", async (req, env, url) => {
  await authorize(req, env, "read");
  const today = jstDate(new Date());
  const from = url.searchParams.get("from") ?? today;
  const to = url.searchParams.get("to") ?? `${+today.slice(0, 4) + 1}${today.slice(4)}`;
  const all = await fetchHolidays();
  return json({
    holidays: holidaysBetween(all, from, to),
    long_weekends: longWeekends(all, from, to),
    next: nextHoliday(all, today),
  });
});

route("GET", "/api/briefing", async (req, env, url) => {
  await authorize(req, env, "read");
  const today = jstDate(new Date());
  const office = url.searchParams.get("office") ?? env.DEFAULT_OFFICE ?? "130000";
  // 天気や祝日が取れなくても、残りの情報だけで返す。
  const [forecast, all, state] = await Promise.all([
    fetchForecast(office, url.searchParams.get("area") ?? undefined).catch(() => null),
    fetchHolidays().catch(() => null),
    getState(env.HUB),
  ]);
  return json(buildBriefing(today, forecast, all ? nextHoliday(all, today) : null, state));
});

export async function handle(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  try {
    let pathMatched = false;
    for (const r of routes) {
      const m = r.pattern.exec(url.pathname);
      if (!m) continue;
      pathMatched = true;
      if (r.method !== req.method) continue;
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      return await r.handler(req, env, url, params);
    }
    throw new HttpError(pathMatched ? 405 : 404, pathMatched ? "method not allowed" : "not found");
  } catch (e) {
    return errorResponse(e);
  }
}

export default { fetch: handle } satisfies ExportedHandler<Env>;
