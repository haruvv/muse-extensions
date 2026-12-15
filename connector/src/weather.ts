import { HttpError } from "./http";

/**
 * 気象庁の府県予報（https://www.jma.go.jp/bosai/forecast/data/forecast/{office}.json）を、
 * Muse が1回の呼び出しで使える短い形にする。
 *
 * 元データの構造（要素0 = 3日分の短期予報）:
 *   timeSeries[0]: 天気（areas[].weathers, weatherCodes）
 *   timeSeries[1]: 6時間ごとの降水確率（areas[].pops）
 *   timeSeries[2]: 代表地点の朝の最低・日中の最高気温（areas[].temps）
 */
export interface Forecast {
  office: string;
  publishing_office: string;
  report_datetime: string;
  area: string;
  days: ForecastDay[];
}

export interface ForecastDay {
  date: string;
  weather: string;
  weather_code: string;
  pops: { from: string; pop: number }[];
  pop_max: number | null;
  temp_min: number | null;
  temp_max: number | null;
  umbrella: boolean;
}

interface JmaArea {
  area: { name: string; code: string };
  weathers?: string[];
  weatherCodes?: string[];
  pops?: string[];
  temps?: string[];
}
interface JmaSeries {
  timeDefines: string[];
  areas: JmaArea[];
}
interface JmaReport {
  publishingOffice: string;
  reportDatetime: string;
  timeSeries: JmaSeries[];
}

const OFFICE = /^\d{6}$/;
const UMBRELLA_POP = 40;

export function parseForecast(office: string, raw: unknown, areaCode?: string): Forecast {
  const report = (raw as JmaReport[])?.[0];
  if (!report?.timeSeries?.length) throw new HttpError(502, "unexpected JMA response");
  const [wx, popSeries, tempSeries] = report.timeSeries;

  const pick = <T extends JmaArea>(areas: T[] | undefined) =>
    (areaCode && areas?.find((a) => a.area.code === areaCode)) || areas?.[0];
  const wxArea = pick(wx.areas);
  if (!wxArea) throw new HttpError(502, "no area in JMA response");
  const popArea = popSeries ? popSeries.areas.find((a) => a.area.code === wxArea.area.code) ?? popSeries.areas[0] : undefined;
  const tempArea = tempSeries?.areas[0];

  const days: ForecastDay[] = wx.timeDefines.map((t, i) => {
    const date = t.slice(0, 10);
    const pops = (popSeries?.timeDefines ?? [])
      .map((from, j) => ({ from, pop: Number(popArea?.pops?.[j]) }))
      .filter((p) => p.from.slice(0, 10) === date && p.pop >= 0 && Number.isFinite(p.pop));
    const popMax = pops.length ? Math.max(...pops.map((p) => p.pop)) : null;

    // 気温は「当日の朝の最低, 当日の日中の最高」が日付ごとに並ぶ。同じ日付の値を小さい順に min/max とみなす。
    const temps = (tempSeries?.timeDefines ?? [])
      .map((d, j) => ({ d: d.slice(0, 10), v: Number(tempArea?.temps?.[j]) }))
      .filter((x) => x.d === date && Number.isFinite(x.v))
      .map((x) => x.v);
    const weather = (wxArea.weathers?.[i] ?? "").replace(/　/g, " ").trim();

    return {
      date,
      weather,
      weather_code: wxArea.weatherCodes?.[i] ?? "",
      pops,
      pop_max: popMax,
      temp_min: temps.length >= 2 ? Math.min(...temps) : null,
      temp_max: temps.length ? Math.max(...temps) : null,
      umbrella: (popMax ?? 0) >= UMBRELLA_POP || /雨|雪/.test(weather),
    };
  });

  return {
    office,
    publishing_office: report.publishingOffice,
    report_datetime: report.reportDatetime,
    area: wxArea.area.name,
    days,
  };
}

export async function fetchForecast(office: string, areaCode?: string, f: typeof fetch = fetch): Promise<Forecast> {
  if (!OFFICE.test(office)) throw new HttpError(400, "office must be a 6-digit JMA office code, e.g. 130000");
  const res = await f(`https://www.jma.go.jp/bosai/forecast/data/forecast/${office}.json`, {
    cf: { cacheTtl: 600, cacheEverything: true },
  } as RequestInit);
  if (res.status === 404) throw new HttpError(404, "unknown office code");
  if (!res.ok) throw new HttpError(502, `JMA returned ${res.status}`);
  return parseForecast(office, await res.json(), areaCode);
}

/** 「くもり時々雨 / 最高10℃・最低5℃ / 降水30% ☔」のような1行 */
export function summarizeDay(d: ForecastDay): string {
  const parts = [d.weather || "不明"];
  if (d.temp_max !== null) parts.push(d.temp_min !== null ? `最高${d.temp_max}℃・最低${d.temp_min}℃` : `最高${d.temp_max}℃`);
  if (d.pop_max !== null) parts.push(`降水${d.pop_max}%`);
  return parts.join(" / ") + (d.umbrella ? " ☔" : "");
}
