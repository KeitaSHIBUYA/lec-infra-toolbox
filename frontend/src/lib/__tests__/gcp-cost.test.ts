import { describe, expect, it } from "vitest";
import {
  calculateCloudRunCost,
  calculateCloudSqlCost,
  calculateNetworkCost,
  calculateRunFreeTierUsage,
  calculateTotalGcpCost,
  DEFAULT_NETWORK_PARAMS,
  HOURS_PER_MONTH,
  PRICING,
  USD_JPY,
} from "../gcp-cost";

describe("GCP コスト計算", () => {
  describe("calculateCloudRunCost", () => {
    it("無料枠内の場合は 0 を返す", () => {
      const result = calculateCloudRunCost({
        cpu: 1,
        memory: 0.5,
        requests: 100000, // 10万リクエスト（無料枠 200万以下）
        duration: 100, // 100ms
      });

      expect(result).toBe(0);
    });

    it("無料枠を超えた場合は正しくコストを計算する", () => {
      const result = calculateCloudRunCost({
        cpu: 1,
        memory: 1,
        requests: 10000000, // 1000万リクエスト
        duration: 1000, // 1秒
      });

      const expectedCpu = 9820000 * PRICING.cloudRun.cpu;
      const expectedMem = 9640000 * PRICING.cloudRun.memory;
      const expectedReq = 8 * PRICING.cloudRun.request;
      const expected = expectedCpu + expectedMem + expectedReq;

      expect(result).toBeCloseTo(expected, 2);
    });

    it("リクエスト数が 0 の場合は 0 を返す", () => {
      const result = calculateCloudRunCost({
        cpu: 4,
        memory: 4,
        requests: 0,
        duration: 500,
      });

      expect(result).toBe(0);
    });

    it("実行時間が 0 の場合もリクエスト課金のみ考慮される", () => {
      const result = calculateCloudRunCost({
        cpu: 1,
        memory: 1,
        requests: 5000000, // 500万リクエスト（無料枠 200万を超える）
        duration: 0,
      });

      const expected = (3000000 / 1000000) * PRICING.cloudRun.request;

      expect(result).toBeCloseTo(expected, 4);
    });
  });

  describe("calculateRunFreeTierUsage", () => {
    it("無料枠の消化率をパーセンテージで返す", () => {
      // 1,000,000 req * 0.18s * 1 vCPU = 180,000 vCPU-sec -> 100%
      const usage = calculateRunFreeTierUsage({
        cpu: 1,
        memory: 1,
        requests: 1000000,
        duration: 180,
      });

      expect(usage.cpuPct).toBe(100);
      expect(usage.memoryPct).toBe(50);
      expect(usage.requestsPct).toBe(50);
    });
  });

  describe("calculateCloudSqlCost", () => {
    it("無効（enabled: false）の場合は 0 を返す", () => {
      const result = calculateCloudSqlCost({
        enabled: false,
        type: "micro",
        storageGb: 100,
      });

      expect(result).toBe(0);
    });

    it("micro インスタンスのコストを正しく計算する", () => {
      const result = calculateCloudSqlCost({
        enabled: true,
        type: "micro",
        storageGb: 10,
      });

      const expected =
        HOURS_PER_MONTH * PRICING.cloudSql.micro +
        10 * PRICING.cloudSql.storage;

      expect(result).toBeCloseTo(expected, 4);
    });

    it("small インスタンスのコストを正しく計算する", () => {
      const result = calculateCloudSqlCost({
        enabled: true,
        type: "small",
        storageGb: 50,
      });

      const expected =
        HOURS_PER_MONTH * PRICING.cloudSql.small +
        50 * PRICING.cloudSql.storage;

      expect(result).toBeCloseTo(expected, 4);
    });

    it("medium インスタンスのコストを正しく計算する", () => {
      const result = calculateCloudSqlCost({
        enabled: true,
        type: "medium",
        storageGb: 100,
      });

      const expected =
        HOURS_PER_MONTH * PRICING.cloudSql.medium +
        100 * PRICING.cloudSql.storage;

      expect(result).toBeCloseTo(expected, 4);
    });

    it("HA 有効時はコンピュートと SSD ストレージが 2 倍になり、バックアップ容量は 1 倍で加算される", () => {
      const single = calculateCloudSqlCost({
        enabled: true,
        type: "custom-2-7680",
        storageGb: 50,
        ha: false,
        backupGb: 0,
      });

      const withHaAndBackup = calculateCloudSqlCost({
        enabled: true,
        type: "custom-2-7680",
        storageGb: 50,
        ha: true,
        backupGb: 20,
      });

      expect(withHaAndBackup).toBeCloseTo(
        single * 2 + 20 * PRICING.cloudSql.backup,
        4,
      );
    });

    it("ストレージが 0 の場合はインスタンス料金のみ", () => {
      const result = calculateCloudSqlCost({
        enabled: true,
        type: "micro",
        storageGb: 0,
      });

      const expected = HOURS_PER_MONTH * PRICING.cloudSql.micro;

      expect(result).toBeCloseTo(expected, 4);
    });
  });

  describe("calculateNetworkCost", () => {
    it("すべてオフ・Egress 1 GB 以下なら 0 を返す", () => {
      const res = calculateNetworkCost({
        ...DEFAULT_NETWORK_PARAMS,
        egressGb: 1,
      });
      expect(res.totalUsd).toBe(0);
    });

    it("Cloud NAT・External ALB・Internet Egress を正しく計算する", () => {
      const res = calculateNetworkCost({
        cloudNatEnabled: true,
        cloudNatDataGb: 100,
        loadBalancerEnabled: true,
        lbForwardingRules: 6, // 5 ルール基本 + 1 追加ルール
        lbDataGb: 200,
        egressGb: 51, // 1 GB 無料枠控除 -> 50 GB 課金
      });

      const expectedNat =
        PRICING.network.cloudNatGatewayPerHour * HOURS_PER_MONTH +
        100 * PRICING.network.cloudNatDataPerGb;
      const expectedLb =
        (PRICING.network.lbBaseRulesPerHour +
          PRICING.network.lbExtraRulePerHour) *
          HOURS_PER_MONTH +
        200 * PRICING.network.lbDataPerGb;
      const expectedEgress = 50 * PRICING.network.egressPerGb;

      expect(res.natUsd).toBeCloseTo(expectedNat, 4);
      expect(res.lbUsd).toBeCloseTo(expectedLb, 4);
      expect(res.egressUsd).toBeCloseTo(expectedEgress, 4);
      expect(res.totalUsd).toBeCloseTo(
        expectedNat + expectedLb + expectedEgress,
        4,
      );
    });
  });

  describe("calculateTotalGcpCost", () => {
    it("Cloud Run のみの場合は SQL コストが 0", () => {
      const result = calculateTotalGcpCost(
        { cpu: 1, memory: 1, requests: 100000, duration: 200 },
        { enabled: false, type: "micro", storageGb: 10 },
      );

      expect(result.sql).toBe(0);
      expect(result.network).toBe(0);
      expect(result.total).toBe(result.run);
      expect(result.isFreeTierEligible).toBe(true);
      expect(result.currency).toBe("JPY");
    });

    it("Cloud Run + Cloud SQL の合計が正しい", () => {
      const result = calculateTotalGcpCost(
        { cpu: 1, memory: 1, requests: 10000000, duration: 1000 },
        { enabled: true, type: "micro", storageGb: 10 },
      );

      expect(result.total).toBe(result.run + result.sql);
      expect(result.currency).toBe("JPY");
    });

    it("為替レートを変更すると JPY 換算額に即座に反映される", () => {
      const at150 = calculateTotalGcpCost(
        { cpu: 1, memory: 0.5, requests: 100000, duration: 100 },
        { enabled: true, type: "micro", storageGb: 10 },
        DEFAULT_NETWORK_PARAMS,
        150,
      );
      const at160 = calculateTotalGcpCost(
        { cpu: 1, memory: 0.5, requests: 100000, duration: 100 },
        { enabled: true, type: "micro", storageGb: 10 },
        DEFAULT_NETWORK_PARAMS,
        160,
      );

      expect(at150.usdJpy).toBe(150);
      expect(at160.usdJpy).toBe(160);
      expect(at160.total).toBeGreaterThan(at150.total);
    });

    it("結果が JPY で丸められている", () => {
      const result = calculateTotalGcpCost(
        { cpu: 2, memory: 2, requests: 5000000, duration: 500 },
        { enabled: true, type: "small", storageGb: 25 },
      );

      expect(Number.isInteger(result.run)).toBe(true);
      expect(Number.isInteger(result.sql)).toBe(true);
      expect(Number.isInteger(result.total)).toBe(true);
    });

    it("無料枠内の Cloud Run + Cloud SQL の計算が正しい", () => {
      const result = calculateTotalGcpCost(
        { cpu: 1, memory: 0.5, requests: 100000, duration: 100 },
        { enabled: true, type: "micro", storageGb: 10 },
      );

      expect(result.run).toBe(0);
      const expectedSqlUsd =
        HOURS_PER_MONTH * PRICING.cloudSql.micro +
        10 * PRICING.cloudSql.storage;
      expect(result.sql).toBe(Math.round(expectedSqlUsd * USD_JPY));
      expect(result.total).toBe(result.sql);
      expect(result.isFreeTierEligible).toBe(false);
    });
  });
});
