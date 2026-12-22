import { describe, expect, it } from "vitest";
import {
  calculateSloPlan,
  formatDurationJa,
  generatePromqlSloSnippet,
  generateTerraformSloSnippet,
} from "../slo";

describe("SLO / エラーバジェット & Burn Rate 計算機", () => {
  describe("formatDurationJa", () => {
    it("秒数を日本語の時間表記に整形する", () => {
      expect(formatDurationJa(0)).toBe("0 秒");
      expect(formatDurationJa(2592)).toBe("43 分 12 秒");
      expect(formatDurationJa(31536)).toBe("8 時間 45 分 36 秒");
      expect(formatDurationJa(86400 + 3600)).toBe("1 日 1 時間");
    });
  });

  describe("calculateSloPlan", () => {
    it("99.9% 指定時に 30 日許容ダウンタイムが 43 分 12 秒、年間（365 日）が 8 時間 45 分 36 秒になる", () => {
      const result = calculateSloPlan(99.9, 30, 0);
      expect(result.error).toBeNull();
      if (result.error !== null) return;

      expect(result.errorBudgetPercent).toBe(0.1);
      expect(result.errorBudgetRatio).toBe(0.001);
      expect(result.allowedErrorsPerMillion).toBe(1000);

      const monthly30 = result.downtimes.find((d) => d.id === "monthly30");
      const yearly = result.downtimes.find((d) => d.id === "yearly");

      expect(monthly30?.formatted).toBe("43 分 12 秒");
      expect(yearly?.formatted).toBe("8 時間 45 分 36 秒");
    });

    it("99.99% 指定時の 30 日・年間許容ダウンタイムを正確に算出する", () => {
      const result = calculateSloPlan(99.99, 30, 0);
      expect(result.error).toBeNull();
      if (result.error !== null) return;

      const monthly30 = result.downtimes.find((d) => d.id === "monthly30");
      const yearly = result.downtimes.find((d) => d.id === "yearly");

      expect(monthly30?.formatted).toBe("4 分 19.2 秒");
      expect(yearly?.formatted).toBe("52 分 33.6 秒");
    });

    it("発生済みダウンタイムに応じて残エラーバジェットとステータス（正常 / 注意 / 枯渇）を更新する", () => {
      // 99.9% / 30d = 43.2 分
      const healthy = calculateSloPlan(99.9, 30, 10);
      expect(healthy.error).toBeNull();
      if (healthy.error === null) {
        expect(healthy.remainingBudget.status).toBe("healthy");
        expect(healthy.remainingBudget.consumedPercent).toBeCloseTo(23.1, 1);
        expect(healthy.remainingBudget.remainingMinutes).toBeCloseTo(33.2, 1);
      }

      const warning = calculateSloPlan(99.9, 30, 30);
      expect(warning.error).toBeNull();
      if (warning.error === null) {
        expect(warning.remainingBudget.status).toBe("warning");
        expect(warning.remainingBudget.consumedPercent).toBeCloseTo(69.4, 1);
      }

      const exhausted = calculateSloPlan(99.9, 30, 50);
      expect(exhausted.error).toBeNull();
      if (exhausted.error === null) {
        expect(exhausted.remainingBudget.status).toBe("exhausted");
        expect(exhausted.remainingBudget.remainingMinutes).toBe(0);
        expect(exhausted.remainingBudget.remainingPercent).toBe(0);
      }
    });

    it("Google SRE Workbook 準拠の Multi-window Burn Rate 3 ティアを算出する", () => {
      const result = calculateSloPlan(99.9, 30, 0);
      expect(result.error).toBeNull();
      if (result.error !== null) return;

      expect(result.burnRateTiers).toHaveLength(3);
      expect(result.burnRateTiers[0]).toMatchObject({
        id: "critical",
        burnRate: 14.4,
        longWindow: "1h",
        shortWindow: "5m",
        triggerErrorRatePercent: 1.44,
      });
      expect(result.burnRateTiers[1]).toMatchObject({
        id: "high",
        burnRate: 6,
        longWindow: "6h",
        shortWindow: "30m",
        triggerErrorRatePercent: 0.6,
      });
      expect(result.burnRateTiers[2]).toMatchObject({
        id: "warning",
        burnRate: 1,
        longWindow: "3d",
        shortWindow: "6h",
        triggerErrorRatePercent: 0.1,
      });
    });

    it("範囲外の SLO 入力に対してエラーを返す", () => {
      expect(calculateSloPlan(0).error).toBeTruthy();
      expect(calculateSloPlan(100).error).toBeTruthy();
      expect(calculateSloPlan(101).error).toBeTruthy();
      expect(calculateSloPlan(-5).error).toBeTruthy();
      expect(calculateSloPlan(Number.NaN).error).toBeTruthy();
    });
  });

  describe("スニペット生成", () => {
    it("Terraform google_monitoring_alert_policy スニペットを生成できる", () => {
      const plan = calculateSloPlan(99.9, 30, 0);
      expect(plan.error).toBeNull();
      if (plan.error !== null) return;

      const tf = generateTerraformSloSnippet(plan);
      expect(tf).toContain('resource "google_monitoring_alert_policy"');
      expect(tf).toContain("select_slo_burn_rate");
      expect(tf).toContain("threshold_value = 14.4");
      expect(tf).toContain("threshold_value = 6");
      expect(tf).toContain("threshold_value = 1");
      expect(tf).toContain("43 分 12 秒");
    });

    it("PromQL Alerting Rules YAML スニペットを生成できる", () => {
      const plan = calculateSloPlan(99.9, 30, 0);
      expect(plan.error).toBeNull();
      if (plan.error !== null) return;

      const promql = generatePromqlSloSnippet(plan);
      expect(promql).toContain("SLOBurnRateCritical");
      expect(promql).toContain("SLOBurnRateHigh");
      expect(promql).toContain("SLOBurnRateWarning");
      expect(promql).toContain("(14.4 * 0.001)");
      expect(promql).toContain("(6 * 0.001)");
      expect(promql).toContain("(1 * 0.001)");
    });
  });
});
