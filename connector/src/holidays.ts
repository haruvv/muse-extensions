import { HttpError } from "./http";

/** 内閣府の「国民の祝日」を配信している holidays-jp の API（{"2026-01-01": "元日", ...}） */
const SOURCE = "https://holidays-jp.github.io/api/v1/date.json";
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface Holiday {
  date: string;
  name: string;
  weekday: string;
}

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

export function weekday(date: string): string {
  return WEEKDAYS[new Date(date + "T00:00:00Z").getUTCDay()];
}

export function holidaysBetween(all: Record<string, string>, from: string, to: string): Holiday[] {
  if (!DATE.test(from) || !DATE.test(to)) throw new HttpError(400, "from and to must be YYYY-MM-DD");
  if (from > to) throw new HttpError(400, "from must be on or before to");
  return Object.keys(all)
    .filter((d) => d >= from && d <= to)
    .sort()
    .map((date) => ({ date, name: all[date], weekday: weekday(date) }));
}

export function nextHoliday(all: Record<string, string>, today: string): (Holiday & { days_until: number }) | null {
  const date = Object.keys(all).sort().find((d) => d >= today);
  if (!date) return null;
  const days = Math.round((Date.parse(date + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86400000);
  return { date, name: all[date], weekday: weekday(date), days_until: days };
}

/** 連休（土日と祝日が続く3日以上）を探す。旅行の計画に使う。 */
export function longWeekends(all: Record<string, string>, from: string, to: string): { start: string; end: string; days: number }[] {
  const out: { start: string; end: string; days: number }[] = [];
  let start: string | null = null;
  let len = 0;
  const d = new Date(from + "T00:00:00Z");
  const end = new Date(to + "T00:00:00Z");
  for (; d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const key = d.toISOString().slice(0, 10);
    const off = d.getUTCDay() === 0 || d.getUTCDay() === 6 || key in all;
    if (off) {
      if (start === null) start = key;
      len++;
    }
    if ((!off || key === to) && start !== null) {
      if (len >= 3) {
        const last = off ? key : new Date(d.getTime() - 86400000).toISOString().slice(0, 10);
        out.push({ start, end: last, days: len });
      }
      start = null;
      len = 0;
    }
  }
  return out;
}

export async function fetchHolidays(f: typeof fetch = fetch): Promise<Record<string, string>> {
  const res = await f(SOURCE, { cf: { cacheTtl: 86400, cacheEverything: true } } as RequestInit);
  if (!res.ok) throw new HttpError(502, `holiday source returned ${res.status}`);
  return (await res.json()) as Record<string, string>;
}
