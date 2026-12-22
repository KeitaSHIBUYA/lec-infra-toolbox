import { describe, expect, it } from "vitest";
import {
  GKE_EVICTION_MEMORY_MIB,
  calculateGkeNodeAllocatable,
  calculateGkeNodePacking,
  calculateGkeReservedCpuM,
  calculateGkeSystemReservedMemoryMi,
  generatePodResourcesYaml,
} from "../gke-node-packing";

describe("GKE Allocatable・ノードパッキング計算機", () => {
  describe("calculateGkeReservedCpuM", () => {
    it("GKE 公式の段階的 CPU 予約式通りに millicores を算出する", () => {
      // 1 vCPU: 6% = 60m
      expect(calculateGkeReservedCpuM(1)).toBe(60);
      // 2 vCPU: 60 + 10 = 70m
      expect(calculateGkeReservedCpuM(2)).toBe(70);
      // 4 vCPU: 60 + 10 + 10 = 80m
      expect(calculateGkeReservedCpuM(4)).toBe(80);
      // 8 vCPU: 60 + 10 + 10 + 10 = 90m
      expect(calculateGkeReservedCpuM(8)).toBe(90);
      // 16 vCPU: 60 + 10 + 10 + 30 = 110m
      expect(calculateGkeReservedCpuM(16)).toBe(110);
    });
  });

  describe("calculateGkeSystemReservedMemoryMi", () => {
    it("4 GiB 未満は固定 255 MiB、4 GiB 以上は GKE 公式の段階式で算出する", () => {
      expect(calculateGkeSystemReservedMemoryMi(2)).toBe(255);
      // 4 GiB: 4 * 0.25 = 1 GiB = 1024 MiB
      expect(calculateGkeSystemReservedMemoryMi(4)).toBe(1024);
      // 8 GiB: 1024 + 819.2 = 1843 MiB
      expect(calculateGkeSystemReservedMemoryMi(8)).toBe(1843);
      // 16 GiB: 1024 + 819.2 + 819.2 = 2662 MiB
      expect(calculateGkeSystemReservedMemoryMi(16)).toBe(2662);
      // 32 GiB: 1024 + 819.2 + 819.2 + 983.04 = 3645 MiB
      expect(calculateGkeSystemReservedMemoryMi(32)).toBe(3645);
    });
  });

  describe("calculateGkeNodeAllocatable", () => {
    it("e2-standard-4 (4 vCPU / 16 GiB) の Allocatable を eviction 100 MiB 込みで正確に算出する", () => {
      const alloc = calculateGkeNodeAllocatable(4, 16);
      expect(alloc.totalCpuM).toBe(4000);
      expect(alloc.systemReservedCpuM).toBe(80);
      expect(alloc.allocatableCpuM).toBe(3920);

      expect(alloc.totalMemoryMi).toBe(16384);
      expect(alloc.systemReservedMemoryMi).toBe(2662);
      expect(alloc.evictionMemoryMi).toBe(GKE_EVICTION_MEMORY_MIB);
      expect(alloc.totalReservedMemoryMi).toBe(2762);
      expect(alloc.allocatableMemoryMi).toBe(13622);
    });
  });

  describe("calculateGkeNodePacking", () => {
    it("CPU ボトルネックのケースで収容 Pod 数・充填率・必要ノード数を算出する", () => {
      const res = calculateGkeNodePacking({
        vCpu: 4,
        memoryGiB: 16,
        podCpuRequestM: 500,
        podMemoryRequestMi: 512,
        daemonSetCpuM: 200,
        daemonSetMemoryMi: 512,
        daemonSetPodCount: 6,
        maxPodsPerNode: 110,
        targetTotalPods: 20,
      });

      expect(res.error).toBeNull();
      if (res.error !== null) return;

      // usableCpu = 3920 - 200 = 3720 -> floor(3720 / 500) = 7
      // usableMem = 13622 - 512 = 13110 -> floor(13110 / 512) = 25
      // usablePods = 110 - 6 = 104
      expect(res.capacityByDimension.byCpu).toBe(7);
      expect(res.capacityByDimension.byMemory).toBe(25);
      expect(res.capacityByDimension.byMaxPods).toBe(104);
      expect(res.maxWorkloadPodsPerNode).toBe(7);
      expect(res.bottleneck).toBe("cpu");
      expect(res.clusterSizing.minNodesRequired).toBe(3); // ceil(20 / 7) = 3
      expect(res.clusterSizing.recommendedNodesHa).toBe(4);
      expect(res.clusterSizing.sparePodSlots).toBe(1);
    });

    it("Memory ボトルネックのケースを正しく判定する", () => {
      const res = calculateGkeNodePacking({
        vCpu: 4,
        memoryGiB: 16,
        podCpuRequestM: 200,
        podMemoryRequestMi: 2048,
        daemonSetCpuM: 200,
        daemonSetMemoryMi: 512,
        daemonSetPodCount: 6,
        maxPodsPerNode: 110,
        targetTotalPods: 15,
      });

      expect(res.error).toBeNull();
      if (res.error !== null) return;

      // usableMem = 13110 -> floor(13110 / 2048) = 6
      expect(res.capacityByDimension.byMemory).toBe(6);
      expect(res.maxWorkloadPodsPerNode).toBe(6);
      expect(res.bottleneck).toBe("memory");
      expect(res.clusterSizing.minNodesRequired).toBe(3);
    });

    it("maxPodsPerNode がボトルネックになる小規模 Pod 密集ケースを正しく判定する", () => {
      const res = calculateGkeNodePacking({
        vCpu: 8,
        memoryGiB: 32,
        podCpuRequestM: 50,
        podMemoryRequestMi: 64,
        daemonSetCpuM: 200,
        daemonSetMemoryMi: 256,
        daemonSetPodCount: 6,
        maxPodsPerNode: 32,
        targetTotalPods: 50,
      });

      expect(res.error).toBeNull();
      if (res.error !== null) return;

      expect(res.capacityByDimension.byMaxPods).toBe(26);
      expect(res.maxWorkloadPodsPerNode).toBe(26);
      expect(res.bottleneck).toBe("maxPods");
      expect(res.clusterSizing.minNodesRequired).toBe(2);
    });

    it("不正な入力に対してエラーを返す", () => {
      expect(
        calculateGkeNodePacking({
          vCpu: 0,
          memoryGiB: 16,
          podCpuRequestM: 500,
          podMemoryRequestMi: 512,
          daemonSetCpuM: 200,
          daemonSetMemoryMi: 512,
          daemonSetPodCount: 6,
          maxPodsPerNode: 110,
          targetTotalPods: 10,
        }).error,
      ).toBeTruthy();

      expect(
        calculateGkeNodePacking({
          vCpu: 4,
          memoryGiB: 16,
          podCpuRequestM: 500,
          podMemoryRequestMi: 512,
          daemonSetCpuM: 200,
          daemonSetMemoryMi: 512,
          daemonSetPodCount: 6,
          maxPodsPerNode: 4,
          targetTotalPods: 10,
        }).error,
      ).toBeTruthy();
    });
  });

  describe("generatePodResourcesYaml", () => {
    it("Guaranteed / Burstable の YAML スニペットを生成できる", () => {
      const plan = calculateGkeNodePacking({
        vCpu: 4,
        memoryGiB: 16,
        podCpuRequestM: 500,
        podMemoryRequestMi: 1024,
        daemonSetCpuM: 200,
        daemonSetMemoryMi: 384,
        daemonSetPodCount: 6,
        maxPodsPerNode: 110,
        targetTotalPods: 20,
      });

      expect(plan.error).toBeNull();
      if (plan.error !== null) return;

      const guaranteed = generatePodResourcesYaml(
        plan,
        "guaranteed",
        "e2-standard-4",
      );
      expect(guaranteed).toContain("QoS Class: Guaranteed");
      expect(guaranteed).toContain('cpu: "500m"');
      expect(guaranteed).toContain('memory: "1024Mi"');

      const burstable = generatePodResourcesYaml(
        plan,
        "burstable",
        "e2-standard-4",
      );
      expect(burstable).toContain("QoS Class: Burstable");
      expect(burstable).toContain('cpu: "1000m"');
      expect(burstable).toContain('memory: "1536Mi"');
    });
  });
});
