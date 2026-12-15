export interface Env {
  HUB: KVNamespace;
  HUB_TOKEN: string;
  VIEW_TOKEN: string;
  DEFAULT_OFFICE?: string;
}

export type Role = "write" | "read";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function json(data: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function errorResponse(e: unknown): Response {
  if (e instanceof HttpError) return json({ error: e.message }, { status: e.status });
  console.error(e);
  return json({ error: "internal error" }, { status: 500 });
}

/** Constant-time comparison so the token can't be guessed byte by byte from timing. */
export function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/**
 * HUB_TOKEN can read and write; VIEW_TOKEN can only read.
 * Throws 401 when the token is missing or wrong, 403 when a read token tries to write.
 */
export function authorize(req: Request, env: Env, need: Role): Role {
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") ?? "");
  const token = m?.[1]?.trim();
  if (!token) throw new HttpError(401, "missing bearer token");
  if (env.HUB_TOKEN && safeEqual(token, env.HUB_TOKEN)) return "write";
  if (env.VIEW_TOKEN && safeEqual(token, env.VIEW_TOKEN)) {
    if (need === "write") throw new HttpError(403, "read-only token");
    return "read";
  }
  throw new HttpError(401, "invalid token");
}

export async function readJson<T>(req: Request, maxBytes = 64 * 1024): Promise<T> {
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "body too large");
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new HttpError(400, "body must be JSON");
  }
}
