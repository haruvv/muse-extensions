import { describe, expect, it } from "vitest";
import { handle } from "../src/index";
import { sha256 } from "../src/tokens";
import { makeEnv, req } from "./helpers";

const kvEnv = () => makeEnv({ HUB_TOKEN: undefined, VIEW_TOKEN: undefined });

async function setup(env: ReturnType<typeof kvEnv>) {
  const res = await handle(req("POST", "/setup"), env);
  return { res, body: (await res.json()) as { hub_token: string; view_token: string; error?: string } };
}

describe("phone-only setup", () => {
  it("sends the dashboard to /setup until tokens exist", async () => {
    const env = kvEnv();
    const res = await handle(req("GET", "/"), env);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/setup");
    expect(await (await handle(req("GET", "/setup"), env)).text()).toContain("トークンを発行する");
  });

  it("API answers 503 before setup", async () => {
    const res = await handle(req("GET", "/api/state", { token: "anything" }), kvEnv());
    expect(res.status).toBe(503);
  });

  it("issues two tokens once and stores only their hashes", async () => {
    const env = kvEnv();
    const { res, body } = await setup(env);
    expect(res.status).toBe(201);
    expect(body.hub_token).toMatch(/^hub_[A-Za-z0-9_-]{32}$/);
    expect(body.view_token).toMatch(/^view_/);
    const stored = env.HUB.data.get("auth")!;
    expect(stored).not.toContain(body.hub_token);
    expect(JSON.parse(stored).write_hash).toBe(await sha256(body.hub_token));

    const again = await setup(env);
    expect(again.res.status).toBe(409);
    expect(await (await handle(req("GET", "/setup"), env)).text()).toContain("すでに設定済み");
    expect((await handle(req("GET", "/"), env)).status).toBe(200);
  });

  it("the issued tokens work with the right roles", async () => {
    const env = kvEnv();
    const { body } = await setup(env);
    expect((await handle(req("PATCH", "/api/state", { token: body.hub_token, body: { commands: [] } }), env)).status).toBe(200);
    expect((await handle(req("GET", "/api/state", { token: body.view_token }), env)).status).toBe(200);
    expect((await handle(req("PATCH", "/api/state", { token: body.view_token, body: { commands: [] } }), env)).status).toBe(403);
    expect((await handle(req("GET", "/api/state", { token: "hub_wrong" }), env)).status).toBe(401);
  });

  it("refuses setup from another site", async () => {
    const env = kvEnv();
    const r = new Request("https://hub.example/setup", { method: "POST", headers: { origin: "https://evil.example" } });
    expect((await handle(r, env)).status).toBe(403);
    expect(env.HUB.data.has("auth")).toBe(false);
  });

  it("is closed when wrangler secrets are set", async () => {
    const { res } = await setup(makeEnv());
    expect(res.status).toBe(409);
  });
});
