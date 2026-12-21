import { describe, expect, it } from "vitest";
import {
  calculateGkeIpPlan,
  findMinPrefix,
  generateTerraformSnippet,
  getPerNodePodPrefix,
} from "../gke-ip";

describe("GKE サブネット / IP 設計計算機", () => {
  describe("getPerNodePodPrefix", () => {
    it("GKE デフォルト 110 Pods/Node で /24 (256 IP) を返す", () => {
      expect(getPerNodePodPrefix(110)).toBe(24);
    });

    it("各 Pod 上限に対して 2 倍 IP 予約ルール通りの CIDR を返す", () => {
      expect(getPerNodePodPrefix(8)).toBe(28); // 16 IP
      expect(getPerNodePodPrefix(16)).toBe(27); // 32 IP
      expect(getPerNodePodPrefix(32)).toBe(26); // 64 IP
      expect(getPerNodePodPrefix(64)).toBe(25); // 128 IP
      expect(getPerNodePodPrefix(128)).toBe(24); // 256 IP
      expect(getPerNodePodPrefix(256)).toBe(23); // 512 IP
    });
  });

  describe("findMinPrefix", () => {
    it("GCP VPC 予約 4 IP を控除して最小プレフィックスを算出する", () => {
      // /29 は 8 - 4 = 4 IP
      expect(findMinPrefix(4, 8, 29, 4)).toBe(29);
      // 5 台は /28 (16 - 4 = 12 IP) が必要
      expect(findMinPrefix(5, 8, 29, 4)).toBe(28);
      // 12 台は /28 にちょうど収まる
      expect(findMinPrefix(12, 8, 29, 4)).toBe(28);
      // 13 台は /27 (32 - 4 = 28 IP) が必要
      expect(findMinPrefix(13, 8, 29, 4)).toBe(27);
    });
  });

  describe("calculateGkeIpPlan", () => {
    it("標準本番構成（20 Nodes / 110 Pods / 256 Services）を正確に算出する", () => {
      const result = calculateGkeIpPlan({
        maxNodes: 20,
        maxPodsPerNode: 110,
        maxServices: 256,
      });

      expect(result.error).toBeNull();
      if (result.error !== null) return;

      // Nodes: 20 台 -> /27 (28 usable), 推奨 /26 (60 usable)
      expect(result.nodes.minPrefix).toBe(27);
      expect(result.nodes.minUsableIps).toBe(28);
      expect(result.nodes.recommendedPrefix).toBe(26);
      expect(result.nodes.recommendedUsableIps).toBe(60);

      // Pods: 20 * 256 = 5,120 -> /19 (8,192 IP, 32 Nodes), 推奨 /18 (16,384 IP, 64 Nodes)
      expect(result.pods.nodePodPrefix).toBe(24);
      expect(result.pods.ipsPerNode).toBe(256);
      expect(result.pods.requiredPodIps).toBe(5120);
      expect(result.pods.minPrefix).toBe(19);
      expect(result.pods.minMaxNodesSupported).toBe(32);
      expect(result.pods.recommendedPrefix).toBe(18);
      expect(result.pods.recommendedMaxNodesSupported).toBe(64);

      // Services: 256 -> /24 (256 IP), 推奨 /23 (512 IP)
      expect(result.services.minPrefix).toBe(24);
      expect(result.services.recommendedPrefix).toBe(23);
    });

    it("小規模構成（5 Nodes / 32 Pods / 30 Services）で最小サイズ制約を守る", () => {
      const result = calculateGkeIpPlan({
        maxNodes: 5,
        maxPodsPerNode: 32,
        maxServices: 30,
      });

      expect(result.error).toBeNull();
      if (result.error !== null) return;

      // Nodes: /28 (12 usable)
      expect(result.nodes.minPrefix).toBe(28);
      // Pods: 5 * 64 = 320 -> /23 (512 IP, 8 Nodes)
      expect(result.pods.nodePodPrefix).toBe(26);
      expect(result.pods.minPrefix).toBe(23);
      // Services: 最小は /27 (32 IP)
      expect(result.services.minPrefix).toBe(27);
      expect(result.services.recommendedPrefix).toBe(26);
    });

    it("範囲外の入力値に対してエラーを返す", () => {
      expect(
        calculateGkeIpPlan({ maxNodes: 0, maxPodsPerNode: 110, maxServices: 100 })
          .error,
      ).toBeTruthy();
      expect(
        calculateGkeIpPlan({ maxNodes: 10, maxPodsPerNode: 4, maxServices: 100 })
          .error,
      ).toBeTruthy();
      expect(
        calculateGkeIpPlan({
          maxNodes: 10,
          maxPodsPerNode: 110,
          maxServices: 70000,
        }).error,
      ).toBeTruthy();
    });
  });

  describe("generateTerraformSnippet", () => {
    it("推奨 CIDR と最小 CIDR で google_compute_subnetwork スニペットを生成する", () => {
      const result = calculateGkeIpPlan({
        maxNodes: 20,
        maxPodsPerNode: 110,
        maxServices: 256,
      });

      expect(result.error).toBeNull();
      if (result.error !== null) return;

      const recSnippet = generateTerraformSnippet(result, "recommended");
      expect(recSnippet).toContain('resource "google_compute_subnetwork"');
      expect(recSnippet).toContain('ip_cidr_range = "10.0.0.0/26"');
      expect(recSnippet).toContain('ip_cidr_range = "10.64.0.0/18"');
      expect(recSnippet).toContain('ip_cidr_range = "10.128.0.0/23"');

      const minSnippet = generateTerraformSnippet(result, "minimum");
      expect(minSnippet).toContain('ip_cidr_range = "10.0.0.0/27"');
      expect(minSnippet).toContain('ip_cidr_range = "10.64.0.0/19"');
      expect(minSnippet).toContain('ip_cidr_range = "10.128.0.0/24"');
    });
  });
});
