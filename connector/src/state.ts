import { HttpError } from "./http";

/**
 * The same shape as ~/workspace/home/state.json inside Muse.
 * Each skill owns some top-level keys, so PATCH replaces only the keys it is given.
 */
export type State = Record<string, unknown> & { updated_at?: string };

const KEY = "state";
// Keys the skills in this repository write. Anything else is rejected so a typo can't pile up junk.
export const KNOWN_KEYS = [
  "updated_at",
  "last_tidy",
  "side_chats",
  "open_items",
  "decisions_recent",
  "commands",
  "scheduled",
  "saver",
  "lifelines",
] as const;

export async function getState(kv: KVNamespace): Promise<State> {
  return ((await kv.get(KEY, "json")) as State | null) ?? {};
}

export async function patchState(kv: KVNamespace, patch: unknown, now: Date): Promise<State> {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
    throw new HttpError(400, "state patch must be an object");
  }
  const unknown = Object.keys(patch).filter((k) => !(KNOWN_KEYS as readonly string[]).includes(k));
  if (unknown.length) throw new HttpError(400, `unknown keys: ${unknown.join(", ")}`);

  const current = await getState(kv);
  const next: State = { ...current };
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete next[k];
    else next[k] = v;
  }
  next.updated_at = toJst(now);
  await kv.put(KEY, JSON.stringify(next));
  return next;
}

/** ISO 8601 in Japan time, e.g. 2026-12-15T07:00:00+09:00 */
export function toJst(d: Date): string {
  const t = new Date(d.getTime() + 9 * 3600 * 1000);
  return t.toISOString().replace(/\.\d{3}Z$/, "+09:00");
}

export function jstDate(d: Date): string {
  return toJst(d).slice(0, 10);
}
