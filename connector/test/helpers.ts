import type { Env } from "../src/http";

/** In-memory stand-in for a KV namespace: only the calls muse-hub uses. */
export class MemoryKV {
  data = new Map<string, string>();
  async get(key: string, type?: "text" | "json") {
    const v = this.data.get(key);
    if (v === undefined) return null;
    return type === "json" ? JSON.parse(v) : v;
  }
  async put(key: string, value: string) {
    this.data.set(key, value);
  }
  async delete(key: string) {
    this.data.delete(key);
  }
}

export function makeEnv(overrides: Partial<Env> = {}): Env & { HUB: MemoryKV & KVNamespace } {
  return {
    HUB: new MemoryKV() as unknown as MemoryKV & KVNamespace,
    HUB_TOKEN: "write-token",
    VIEW_TOKEN: "read-token",
    DEFAULT_OFFICE: "130000",
    ...overrides,
  } as Env & { HUB: MemoryKV & KVNamespace };
}

export function req(method: string, path: string, opts: { token?: string; body?: unknown } = {}): Request {
  const headers = new Headers();
  if (opts.token) headers.set("authorization", `Bearer ${opts.token}`);
  if (opts.body !== undefined) headers.set("content-type", "application/json");
  return new Request(`https://hub.example${path}`, {
    method,
    headers,
    body: opts.body === undefined ? undefined : typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body),
  });
}
