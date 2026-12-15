import type { Forecast } from "./weather";
import { summarizeDay } from "./weather";
import type { Holiday } from "./holidays";
import type { State } from "./state";

/**
 * 「朝」コマンド用。天気・祝日・やりかけを1回の呼び出しでまとめて返す。
 * Muse がページを何枚も読まずに済むので、トークンの節約になる。
 */
export interface Briefing {
  date: string;
  weather: string | null;
  umbrella: boolean;
  next_holiday: string | null;
  open_items_for_you: string[];
  lines: string[];
}

export function buildBriefing(
  today: string,
  forecast: Forecast | null,
  next: (Holiday & { days_until: number }) | null,
  state: State,
): Briefing {
  const day = forecast?.days.find((d) => d.date === today) ?? forecast?.days[0] ?? null;
  const weather = day ? `${forecast!.area}：${summarizeDay(day)}` : null;

  let holiday: string | null = null;
  if (next) {
    holiday = next.days_until === 0 ? `今日は${next.name}` : `次の祝日：${next.name}（${md(next.date)}・${next.weekday}、あと${next.days_until}日）`;
  }

  const open = Array.isArray(state.open_items) ? (state.open_items as { text?: string; waiting_on?: string }[]) : [];
  const mine = open.filter((o) => o.waiting_on === "user" && o.text).map((o) => o.text as string);

  const lines = [
    weather ?? "天気：取得できず",
    ...(holiday && next && next.days_until <= 14 ? [holiday] : []),
    mine.length ? `あなたの番：${mine.slice(0, 3).join("、")}${mine.length > 3 ? ` ほか${mine.length - 3}件` : ""}` : null,
  ].filter((x): x is string => !!x);

  return { date: today, weather, umbrella: !!day?.umbrella, next_holiday: holiday, open_items_for_you: mine, lines };
}

function md(date: string): string {
  return `${+date.slice(5, 7)}/${+date.slice(8, 10)}`;
}
