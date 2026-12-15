import { HttpError } from "./http";
import { toJst } from "./state";

export interface Note {
  id: string;
  at: string;
  text: string;
  tag?: string;
  source: "muse" | "dashboard";
}

const KEY = "notes";
const MAX_NOTES = 500;
const MAX_TEXT = 2000;

export async function listNotes(kv: KVNamespace, opts: { limit?: number; tag?: string } = {}): Promise<Note[]> {
  const all = ((await kv.get(KEY, "json")) as Note[] | null) ?? [];
  const filtered = opts.tag ? all.filter((n) => n.tag === opts.tag) : all;
  const limit = Math.min(Math.max(opts.limit ?? 20, 1), 100);
  return filtered.slice(0, limit);
}

export async function addNote(
  kv: KVNamespace,
  input: unknown,
  source: Note["source"],
  now: Date,
  id: string = crypto.randomUUID(),
): Promise<Note> {
  const body = input as { text?: unknown; tag?: unknown };
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) throw new HttpError(400, "text is required");
  if (text.length > MAX_TEXT) throw new HttpError(400, `text must be ${MAX_TEXT} characters or less`);
  const tag = typeof body.tag === "string" && body.tag.trim() ? body.tag.trim().slice(0, 30) : undefined;

  const note: Note = { id, at: toJst(now), text, source, ...(tag ? { tag } : {}) };
  const all = ((await kv.get(KEY, "json")) as Note[] | null) ?? [];
  await kv.put(KEY, JSON.stringify([note, ...all].slice(0, MAX_NOTES)));
  return note;
}

export async function deleteNote(kv: KVNamespace, id: string): Promise<boolean> {
  const all = ((await kv.get(KEY, "json")) as Note[] | null) ?? [];
  const next = all.filter((n) => n.id !== id);
  if (next.length === all.length) return false;
  await kv.put(KEY, JSON.stringify(next));
  return true;
}
