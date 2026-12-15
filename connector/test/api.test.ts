import { describe, expect, it } from "vitest";
import { handle } from "../src/index";
import { safeEqual } from "../src/http";
import { toJst } from "../src/state";
import { makeEnv, req } from "./helpers";

describe("auth", () => {
  it("rejects requests without a token", async () => {
    const res = await handle(req("GET", "/api/state"), makeEnv());
    expect(res.status).toBe(401);
  });

  it("rejects a wrong token", async () => {
    const res = await handle(req("GET", "/api/state", { token: "nope" }), makeEnv());
    expect(res.status).toBe(401);
  });

  it("lets the read token read but not write", async () => {
    const env = makeEnv();
    expect((await handle(req("GET", "/api/state", { token: "read-token" }), env)).status).toBe(200);
    const res = await handle(req("PATCH", "/api/state", { token: "read-token", body: { commands: [] } }), env);
    expect(res.status).toBe(403);
  });

  it("compares tokens of different lengths safely", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abcd")).toBe(false);
    expect(safeEqual("", "a")).toBe(false);
  });
});

describe("state", () => {
  it("starts empty", async () => {
    const res = await handle(req("GET", "/api/state", { token: "write-token" }), makeEnv());
    expect(await res.json()).toEqual({});
  });

  it("merges only the keys it is given, and null removes a key", async () => {
    const env = makeEnv();
    const w = (body: unknown) => handle(req("PATCH", "/api/state", { token: "write-token", body }), env);
    await w({ commands: ["朝"], open_items: [{ text: "a" }] });
    await w({ commands: ["朝", "夜"] });
    const s = (await (await w({ open_items: null })).json()) as Record<string, unknown>;
    expect(s.commands).toEqual(["朝", "夜"]);
    expect(s).not.toHaveProperty("open_items");
    expect(typeof s.updated_at).toBe("string");
  });

  it("rejects unknown keys and non-objects", async () => {
    const env = makeEnv();
    const bad = await handle(req("PATCH", "/api/state", { token: "write-token", body: { comands: [] } }), env);
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ error: "unknown keys: comands" });
    const arr = await handle(req("PATCH", "/api/state", { token: "write-token", body: [1] }), env);
    expect(arr.status).toBe(400);
    const notJson = await handle(req("PATCH", "/api/state", { token: "write-token", body: "{" }), env);
    expect(notJson.status).toBe(400);
  });

  it("writes times in Japan time", () => {
    expect(toJst(new Date("2026-12-14T22:00:00Z"))).toBe("2026-12-15T07:00:00+09:00");
  });
});

describe("notes", () => {
  it("adds newest first and tells who wrote it", async () => {
    const env = makeEnv();
    await handle(req("POST", "/api/notes", { token: "write-token", body: { text: "一つ目" } }), env);
    const res = await handle(req("POST", "/api/notes", { token: "read-token", body: { text: " 二つ目 ", tag: "買い物" } }), env);
    expect(res.status).toBe(201);
    const list = (await (await handle(req("GET", "/api/notes", { token: "read-token" }), env)).json()) as {
      notes: { text: string; source: string; tag?: string }[];
    };
    expect(list.notes.map((n) => n.text)).toEqual(["二つ目", "一つ目"]);
    expect(list.notes[0]).toMatchObject({ source: "dashboard", tag: "買い物" });
    expect(list.notes[1].source).toBe("muse");
  });

  it("filters by tag and limits", async () => {
    const env = makeEnv();
    for (const [text, tag] of [["a", "x"], ["b", "y"], ["c", "x"]]) {
      await handle(req("POST", "/api/notes", { token: "write-token", body: { text, tag } }), env);
    }
    const res = await handle(req("GET", "/api/notes?tag=x&limit=1", { token: "write-token" }), env);
    expect(((await res.json()) as { notes: { text: string }[] }).notes.map((n) => n.text)).toEqual(["c"]);
  });

  it("requires text", async () => {
    const res = await handle(req("POST", "/api/notes", { token: "write-token", body: { text: "  " } }), makeEnv());
    expect(res.status).toBe(400);
  });

  it("only the write token can delete", async () => {
    const env = makeEnv();
    const note = (await (await handle(req("POST", "/api/notes", { token: "write-token", body: { text: "a" } }), env)).json()) as { id: string };
    expect((await handle(req("DELETE", `/api/notes/${note.id}`, { token: "read-token" }), env)).status).toBe(403);
    expect((await handle(req("DELETE", `/api/notes/${note.id}`, { token: "write-token" }), env)).status).toBe(204);
    expect((await handle(req("DELETE", `/api/notes/${note.id}`, { token: "write-token" }), env)).status).toBe(404);
  });
});

describe("routing", () => {
  it("404 for unknown paths, 405 for wrong methods", async () => {
    const env = makeEnv();
    expect((await handle(req("GET", "/nope"), env)).status).toBe(404);
    expect((await handle(req("PUT", "/api/state", { token: "write-token" }), env)).status).toBe(405);
  });
});

describe("data routes", () => {
  it("briefing still answers when upstream sources fail", async () => {
    const env = makeEnv();
    await handle(req("PATCH", "/api/state", { token: "write-token", body: { open_items: [{ text: "x", waiting_on: "user" }] } }), env);
    const orig = globalThis.fetch;
    globalThis.fetch = (async () => new Response("", { status: 503 })) as typeof fetch;
    try {
      const res = await handle(req("GET", "/api/briefing", { token: "read-token" }), env);
      expect(res.status).toBe(200);
      expect(((await res.json()) as { lines: string[] }).lines).toEqual(["天気：取得できず", "あなたの番：x"]);
    } finally {
      globalThis.fetch = orig;
    }
  });

  it("weather and holidays need a token", async () => {
    const env = makeEnv();
    expect((await handle(req("GET", "/api/weather"), env)).status).toBe(401);
    expect((await handle(req("GET", "/api/holidays"), env)).status).toBe(401);
  });
});
