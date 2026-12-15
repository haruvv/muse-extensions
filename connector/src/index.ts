import { authorize, Env, errorResponse, HttpError, json, readJson } from "./http";
import { getState, patchState } from "./state";
import { addNote, deleteNote, listNotes } from "./notes";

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

route("GET", "/api/state", async (req, env) => {
  authorize(req, env, "read");
  return json(await getState(env.HUB));
});

route("PATCH", "/api/state", async (req, env) => {
  authorize(req, env, "write");
  return json(await patchState(env.HUB, await readJson(req), new Date()));
});

route("GET", "/api/notes", async (req, env, url) => {
  authorize(req, env, "read");
  const limit = Number(url.searchParams.get("limit") ?? 20) || 20;
  const tag = url.searchParams.get("tag") ?? undefined;
  return json({ notes: await listNotes(env.HUB, { limit, tag }) });
});

route("POST", "/api/notes", async (req, env) => {
  // The dashboard uses the read-only token, but adding a note from the phone is the point of it,
  // so notes accept either token. They never trigger anything on their own.
  const role = authorize(req, env, "read");
  const note = await addNote(env.HUB, await readJson(req), role === "write" ? "muse" : "dashboard", new Date());
  return json(note, { status: 201 });
});

route("DELETE", "/api/notes/:id", async (req, env, _url, p) => {
  authorize(req, env, "write");
  if (!(await deleteNote(env.HUB, p.id))) throw new HttpError(404, "note not found");
  return new Response(null, { status: 204 });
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
