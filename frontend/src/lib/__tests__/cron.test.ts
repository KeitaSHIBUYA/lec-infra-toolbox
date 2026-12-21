import { describe, expect, it } from "vitest";
import {
  buildCronShareSearch,
  describeCron,
  formatDateInTimeZone,
  formatDateJa,
  getNextRuns,
  isValidCronExpression,
  parseCron,
  parseCronShareSearch,
} from "../cron";

describe("Cron シミュレーター", () => {
  describe("describeCron", () => {
    it("毎分を自然な日本語で説明する", () => {
      expect(describeCron("* * * * *")).toBe("毎分実行");
    });

    it("毎日 09:00 を自然な日本語で説明する", () => {
      expect(describeCron("0 9 * * *")).toBe("毎日 09:00 に実行");
    });

    it("5 分おきを自然な日本語で説明する", () => {
      expect(describeCron("*/5 * * * *")).toBe("5 分ごとに実行");
    });

    it("毎時 0 分を自然な日本語で説明する", () => {
      expect(describeCron("0 * * * *")).toBe("毎時 0 分に実行");
    });

    it("平日のスケジュールを自然な日本語で説明する", () => {
      expect(describeCron("0 9 * * 1-5")).toBe("平日（月〜金）の 09:00 に実行");
    });

    it("毎月 1 日を自然な日本語で説明する", () => {
      expect(describeCron("0 12 1 * *")).toBe("毎月 1 日の 12:00 に実行");
    });

    it("時間帯レンジと分間隔の組み合わせを自然な日本語で説明する", () => {
      expect(describeCron("*/15 9-17 * * 1-5")).toBe(
        "平日（月〜金）の 9〜17 時台、15 分ごとに実行",
      );
    });

    it("無効な Cron 式でエラーを投げる", () => {
      expect(() => describeCron("invalid")).toThrow();
    });
  });

  describe("getNextRuns", () => {
    it("指定した回数分の次回実行日時を返す", () => {
      const baseDate = new Date("2025-01-12T10:00:00");
      const result = getNextRuns("0 * * * *", 5, baseDate);

      expect(result).toHaveLength(5);
      result.forEach((date) => {
        expect(date).toBeInstanceOf(Date);
      });
    });

    it("毎時 0 分のスケジュールが正しく計算される", () => {
      const baseDate = new Date("2025-01-12T10:30:00");
      const result = getNextRuns("0 * * * *", 3, baseDate);

      // 次の 11:00, 12:00, 13:00 が返されるはず
      expect(result[0].getHours()).toBe(11);
      expect(result[0].getMinutes()).toBe(0);
      expect(result[1].getHours()).toBe(12);
      expect(result[2].getHours()).toBe(13);
    });

    it("毎日 9:00 のスケジュールが正しく計算される", () => {
      const baseDate = new Date("2025-01-12T08:00:00");
      const result = getNextRuns("0 9 * * *", 3, baseDate);

      // 同日 9:00、翌日 9:00、翌々日 9:00
      expect(result[0].getHours()).toBe(9);
      expect(result[0].getMinutes()).toBe(0);
      expect(result[0].getDate()).toBe(12);
      expect(result[1].getDate()).toBe(13);
      expect(result[2].getDate()).toBe(14);
    });

    it("デフォルトで 5 回分を返す", () => {
      const result = getNextRuns("* * * * *");
      expect(result).toHaveLength(5);
    });

    it("無効な Cron 式でエラーを投げる", () => {
      expect(() => getNextRuns("invalid")).toThrow();
    });

    it("UTC で解釈した 0 0 * * * が JST では 09:00 になる", () => {
      const baseDate = new Date("2026-01-12T00:00:00Z");
      const runs = getNextRuns("0 0 * * *", 1, baseDate, "UTC");

      expect(formatDateInTimeZone(runs[0], "UTC")).toContain("00:00:00");
      expect(formatDateInTimeZone(runs[0], "Asia/Tokyo")).toContain("09:00:00");
    });

    it("Asia/Tokyo で解釈した 0 9 * * * が UTC では 00:00 になる", () => {
      const baseDate = new Date("2026-01-12T00:00:00Z");
      const runs = getNextRuns("0 9 * * *", 1, baseDate, "Asia/Tokyo");

      expect(formatDateInTimeZone(runs[0], "Asia/Tokyo")).toContain("09:00:00");
      expect(formatDateInTimeZone(runs[0], "UTC")).toContain("00:00:00");
    });
  });

  describe("isValidCronExpression", () => {
    it("有効な Cron 式を認識する", () => {
      expect(isValidCronExpression("* * * * *")).toBe(true);
      expect(isValidCronExpression("0 9 * * *")).toBe(true);
      expect(isValidCronExpression("*/5 * * * *")).toBe(true);
      expect(isValidCronExpression("0 9 * * 1-5")).toBe(true);
      expect(isValidCronExpression("0 0 1 * *")).toBe(true);
      expect(isValidCronExpression("30 4 1,15 * *")).toBe(true);
    });

    it("無効な Cron 式を拒否する", () => {
      expect(isValidCronExpression("")).toBe(false);
      expect(isValidCronExpression("invalid")).toBe(false);
      expect(isValidCronExpression("* * *")).toBe(false);
      expect(isValidCronExpression("60 * * * *")).toBe(false);
      expect(isValidCronExpression("* 24 * * *")).toBe(false);
    });
  });

  describe("parseCron", () => {
    it("有効な Cron 式を正しく解析する", () => {
      const baseDate = new Date("2025-01-12T10:00:00");
      const result = parseCron("0 9 * * *", 5, baseDate);

      expect(result.error).toBeNull();
      expect(result.description).toBeTruthy();
      expect(result.nextRuns).toHaveLength(5);
    });

    it("Asia/Tokyo と UTC のタイムゾーン指定付きでデフォルト式を解析できる", () => {
      const baseDate = new Date("2026-01-12T00:00:00Z");

      const jstResult = parseCron("0 9 * * *", 5, baseDate, "Asia/Tokyo");
      expect(jstResult.error).toBeNull();
      expect(jstResult.description).toBe("毎日 09:00 に実行");
      expect(jstResult.descriptionEn).toContain("09:00");
      expect(jstResult.nextRuns).toHaveLength(5);

      const utcResult = parseCron("0 0 * * *", 5, baseDate, "UTC");
      expect(utcResult.error).toBeNull();
      expect(utcResult.description).toBe("毎日 00:00 に実行");
      expect(utcResult.descriptionEn).toContain("00:00");
      expect(utcResult.nextRuns).toHaveLength(5);
    });

    it("空の Cron 式でエラーを返す", () => {
      const result = parseCron("");

      expect(result.error).toBe("Cron 式を入力してください");
      expect(result.description).toBeNull();
      expect(result.nextRuns).toBeNull();
    });

    it("無効な Cron 式でエラーを返す", () => {
      const result = parseCron("invalid");

      expect(result.error).toBe("Cron 式の形式が正しくありません");
      expect(result.description).toBeNull();
      expect(result.nextRuns).toBeNull();
    });

    it("スペースのみの Cron 式でエラーを返す", () => {
      const result = parseCron("   ");

      expect(result.error).toBe("Cron 式を入力してください");
    });
  });

  describe("URL 共有クエリ生成・復元", () => {
    it("Cron 式とタイムゾーンをクエリ文字列へ変換し復元できる", () => {
      const search = buildCronShareSearch("0 0 * * 1-5", "UTC");
      const parsed = parseCronShareSearch(search);

      expect(parsed.expression).toBe("0 0 * * 1-5");
      expect(parsed.timeZone).toBe("UTC");
    });

    it("クエリが空または不正なタイムゾーンの場合はデフォルトへフォールバックする", () => {
      expect(parseCronShareSearch("")).toEqual({
        expression: "0 9 * * *",
        timeZone: "Asia/Tokyo",
      });

      expect(parseCronShareSearch("?expr=*/5+*+*+*+*&tz=Invalid/Zone")).toEqual(
        {
          expression: "*/5 * * * *",
          timeZone: "Asia/Tokyo",
        },
      );
    });
  });

  describe("formatDateJa", () => {
    it("日本語フォーマットで日時を返す", () => {
      const date = new Date("2025-01-12T09:00:00");
      const result = formatDateJa(date);

      // フォーマットに年月日時分秒が含まれていることを確認
      expect(result).toContain("2025");
      expect(result).toContain("01");
      expect(result).toContain("12");
      expect(result).toContain("09");
      expect(result).toContain("00");
    });

    it("曜日が含まれている", () => {
      const date = new Date("2025-01-12T09:00:00"); // 日曜日
      const result = formatDateJa(date);

      // 曜日（短縮形）が含まれている
      expect(result).toMatch(/日|月|火|水|木|金|土/);
    });
  });
});
