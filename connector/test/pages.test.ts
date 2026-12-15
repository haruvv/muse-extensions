import { describe, expect, it } from "vitest";
import { handle } from "../src/index";
import { KNOWN_KEYS } from "../src/state";
import { makeEnv, req } from "./helpers";

describe("dashboard", () => {
  it("serves the page without a token, with a strict CSP", async () => {
    const res = await handle(req("GET", "/"), makeEnv());
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    const html = await res.text();
    expect(html).not.toMatch(/(src|href)="https?:/);
    expect(html).toContain('/manifest.webmanifest');
  });

  it("serves the manifest and icon for the home screen", async () => {
    const env = makeEnv();
    const m = await handle(req("GET", "/manifest.webmanifest"), env);
    expect(((await m.json()) as { display: string }).display).toBe("standalone");
    const i = await handle(req("GET", "/icon.svg"), env);
    expect(i.headers.get("content-type")).toBe("image/svg+xml");
  });

  it("the page's script parses", async () => {
    const html = await (await handle(req("GET", "/"), makeEnv())).text();
    const js = html.match(/<script>([\s\S]*?)<\/script>/)![1];
    expect(() => new Function(js)).not.toThrow();
  });
});

describe("openapi", () => {
  it("describes every route with this server's origin", async () => {
    const res = await handle(new Request("https://hub.example.workers.dev/openapi.json"), makeEnv());
    const spec = (await res.json()) as { servers: { url: string }[]; paths: Record<string, Record<string, { operationId: string }>> };
    expect(spec.servers[0].url).toBe("https://hub.example.workers.dev");
    const ops = Object.values(spec.paths).flatMap((p) => Object.values(p).map((o) => o.operationId));
    expect(ops.sort()).toEqual(["addNote", "deleteNote", "getBriefing", "getHolidays", "getState", "getWeather", "listNotes", "patchState"]);
  });

  it("lists exactly the state keys the API accepts", async () => {
    const spec = (await (await handle(req("GET", "/openapi.json"), makeEnv())).json()) as {
      components: { schemas: { State: { properties: Record<string, unknown> } } };
    };
    expect(Object.keys(spec.components.schemas.State.properties)).toEqual([...KNOWN_KEYS]);
  });
});
