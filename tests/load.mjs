// Load the DOM-free <script id="logic"> block of a Space so it can be tested in Node.
import { readFileSync } from "node:fs";
import vm from "node:vm";

export function loadLogic(path, name) {
  const html = readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  const m = html.match(/<script id="logic">([\s\S]*?)<\/script>/);
  if (!m) throw new Error(`${path}: logic block not found`);
  const ctx = { module: { exports: {} } };
  vm.runInNewContext(m[1], ctx);
  return ctx.module.exports ?? ctx[name];
}

export function loadState(path) {
  const html = readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  const m = html.match(/<script id="state" type="application\/json">([\s\S]*?)<\/script>/);
  return JSON.parse(m[1]);
}
