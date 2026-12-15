import { describe, expect, it, vi } from "vitest";
import { fetchForecast, parseForecast, summarizeDay } from "../src/weather";
import { holidaysBetween, longWeekends, nextHoliday, weekday } from "../src/holidays";
import { buildBriefing } from "../src/briefing";
import { holidays, jmaTokyo } from "./fixtures";

describe("weather", () => {
  const f = parseForecast("130000", jmaTokyo);

  it("uses the first area by default", () => {
    expect(f.area).toBe("東京地方");
    expect(f.days.map((d) => d.date)).toEqual(["2026-12-15", "2026-12-16", "2026-12-17"]);
  });

  it("normalizes full-width spaces in weather text", () => {
    expect(f.days[2].weather).toBe("くもり 時々 雨");
  });

  it("collects pops and temps per day", () => {
    expect(f.days[0].pop_max).toBe(10);
    expect(f.days[1].pops).toHaveLength(4);
    expect(f.days[1].pop_max).toBe(20);
    expect(f.days[1]).toMatchObject({ temp_min: 5, temp_max: 10 });
    expect(f.days[2].pop_max).toBeNull();
  });

  it("suggests an umbrella for rain or high pop", () => {
    expect(f.days[1].umbrella).toBe(false);
    expect(f.days[2].umbrella).toBe(true);
    const izu = parseForecast("130000", jmaTokyo, "130020");
    expect(izu.area).toBe("伊豆諸島北部");
    expect(izu.days[0]).toMatchObject({ pop_max: 80, umbrella: true });
  });

  it("summarizes a day in one line", () => {
    expect(summarizeDay(f.days[1])).toBe("くもり / 最高10℃・最低5℃ / 降水20%");
    expect(summarizeDay(f.days[2])).toBe("くもり 時々 雨 ☔");
  });

  it("validates the office code before fetching", async () => {
    const spy = vi.fn();
    await expect(fetchForecast("tokyo", undefined, spy)).rejects.toMatchObject({ status: 400 });
    expect(spy).not.toHaveBeenCalled();
  });

  it("maps upstream errors", async () => {
    const notFound = vi.fn(async () => new Response("", { status: 404 }));
    await expect(fetchForecast("999999", undefined, notFound)).rejects.toMatchObject({ status: 404 });
    const down = vi.fn(async () => new Response("", { status: 503 }));
    await expect(fetchForecast("130000", undefined, down)).rejects.toMatchObject({ status: 502 });
    await expect(Promise.resolve().then(() => parseForecast("130000", {}))).rejects.toMatchObject({ status: 502 });
  });
});

describe("holidays", () => {
  it("knows the weekday", () => {
    expect(weekday("2027-01-01")).toBe("金");
  });

  it("lists holidays in a range", () => {
    expect(holidaysBetween(holidays, "2027-01-01", "2027-01-31").map((h) => h.name)).toEqual(["元日", "成人の日"]);
    expect(() => holidaysBetween(holidays, "2027-02-01", "2027-01-01")).toThrow();
    expect(() => holidaysBetween(holidays, "1/1", "2027-01-01")).toThrow();
  });

  it("finds the next holiday, including today", () => {
    expect(nextHoliday(holidays, "2026-12-15")).toMatchObject({ name: "元日", days_until: 17 });
    expect(nextHoliday(holidays, "2027-01-11")).toMatchObject({ name: "成人の日", days_until: 0 });
    expect(nextHoliday(holidays, "2028-01-01")).toBeNull();
  });

  it("finds long weekends of 3 days or more", () => {
    // 2027-01-09(土) 10(日) 11(月・成人の日)
    expect(longWeekends(holidays, "2027-01-04", "2027-01-17")).toEqual([{ start: "2027-01-09", end: "2027-01-11", days: 3 }]);
    // 範囲の最終日で終わる連休も拾う
    expect(longWeekends(holidays, "2027-01-04", "2027-01-11")).toEqual([{ start: "2027-01-09", end: "2027-01-11", days: 3 }]);
  });
});

describe("briefing", () => {
  const f = parseForecast("130000", jmaTokyo);

  it("puts weather, a near holiday and your open items in a few lines", () => {
    const b = buildBriefing("2026-12-16", f, nextHoliday(holidays, "2026-12-16"), {
      open_items: [
        { text: "加湿器の比較", waiting_on: "user" },
        { text: "請求書の確認", waiting_on: "muse" },
      ],
    });
    expect(b.lines).toEqual([
      "東京地方：くもり / 最高10℃・最低5℃ / 降水20%",
      "あなたの番：加湿器の比較",
    ]);
  });

  it("mentions a holiday only within two weeks", () => {
    const b = buildBriefing("2026-12-20", f, nextHoliday(holidays, "2026-12-20"), {});
    expect(b.lines).toContain("次の祝日：元日（1/1・金、あと12日）");
  });

  it("still answers when the weather could not be fetched", () => {
    const b = buildBriefing("2026-12-16", null, null, {});
    expect(b.lines).toEqual(["天気：取得できず"]);
    expect(b.umbrella).toBe(false);
  });

  it("caps the open item list at three", () => {
    const items = ["a", "b", "c", "d", "e"].map((text) => ({ text, waiting_on: "user" }));
    const b = buildBriefing("2026-12-16", f, null, { open_items: items });
    expect(b.lines.at(-1)).toBe("あなたの番：a、b、c ほか2件");
  });
});
