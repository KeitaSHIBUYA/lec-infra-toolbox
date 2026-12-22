// GKE Node Allocatable・Pod requests/limits ノードパッキング計算ユーティリティ

export const GKE_EVICTION_MEMORY_MIB = 100;

export interface GkeMachinePreset {
  id: string;
  label: string;
  family: "E2" | "N2" | "C3" | "E2 Highmem";
  vCpu: number;
  memoryGiB: number;
}

export const GKE_MACHINE_PRESETS: readonly GkeMachinePreset[] = [
  { id: "e2-standard-2", label: "e2-standard-2", family: "E2", vCpu: 2, memoryGiB: 8 },
  { id: "e2-standard-4", label: "e2-standard-4", family: "E2", vCpu: 4, memoryGiB: 16 },
  { id: "e2-standard-8", label: "e2-standard-8", family: "E2", vCpu: 8, memoryGiB: 32 },
  { id: "n2-standard-4", label: "n2-standard-4", family: "N2", vCpu: 4, memoryGiB: 16 },
  { id: "n2-standard-8", label: "n2-standard-8", family: "N2", vCpu: 8, memoryGiB: 32 },
  { id: "n2-standard-16", label: "n2-standard-16", family: "N2", vCpu: 16, memoryGiB: 64 },
  { id: "c3-standard-4", label: "c3-standard-4", family: "C3", vCpu: 4, memoryGiB: 16 },
  { id: "c3-standard-8", label: "c3-standard-8", family: "C3", vCpu: 8, memoryGiB: 32 },
  { id: "e2-highmem-4", label: "e2-highmem-4", family: "E2 Highmem", vCpu: 4, memoryGiB: 32 },
  { id: "e2-highmem-8", label: "e2-highmem-8", family: "E2 Highmem", vCpu: 8, memoryGiB: 64 },
];

export interface GkeNodeAllocatable {
  totalCpuM: number;
  systemReservedCpuM: number;
  allocatableCpuM: number;
  totalMemoryMi: number;
  systemReservedMemoryMi: number;
  evictionMemoryMi: number;
  totalReservedMemoryMi: number;
  allocatableMemoryMi: number;
}

export interface GkeNodePackingInput {
  vCpu: number;
  memoryGiB: number;
  podCpuRequestM: number;
  podMemoryRequestMi: number;
  daemonSetCpuM: number;
  daemonSetMemoryMi: number;
  daemonSetPodCount: number;
  maxPodsPerNode: number;
  targetTotalPods: number;
}

export type PackingBottleneck = "cpu" | "memory" | "maxPods" | "none";

export interface GkeNodePackingPlan {
  input: GkeNodePackingInput;
  allocatable: GkeNodeAllocatable;
  usableForWorkloads: {
    cpuM: number;
    memoryMi: number;
    podSlots: number;
  };
  capacityByDimension: {
    byCpu: number;
    byMemory: number;
    byMaxPods: number;
  };
  maxWorkloadPodsPerNode: number;
  bottleneck: PackingBottleneck;
  bottleneckDimensions: Array<"cpu" | "memory" | "maxPods">;
  packingEfficiency: {
    workloadCpuM: number;
    totalUsedCpuM: number;
    cpuUtilizationPercent: number;
    workloadCpuPercent: number;
    workloadMemoryMi: number;
    totalUsedMemoryMi: number;
    memoryUtilizationPercent: number;
    workloadMemoryPercent: number;
    totalPodsPerNode: number;
    podSlotUtilizationPercent: number;
  };
  clusterSizing: {
    minNodesRequired: number;
    recommendedNodesHa: number;
    totalWorkloadCapacity: number;
    sparePodSlots: number;
  };
  error: null;
}

export interface GkeNodePackingError {
  input: GkeNodePackingInput;
  error: string;
}

export type GkeNodePackingResult = GkeNodePackingPlan | GkeNodePackingError;

export type QosSnippetPreset = "burstable" | "guaranteed";

/**
 * GKE 公式の CPU システム予約量（millicores）を算出
 * - 最初の 1 コアの 6%
 * - 2 コア目の 1%
 * - 3〜4 コア目の 0.5%
 * - 4 コア超の 0.25%
 */
export function calculateGkeReservedCpuM(vCpu: number): number {
  if (!Number.isFinite(vCpu) || vCpu <= 0) return 0;

  const tier1 = Math.min(vCpu, 1) * 0.06;
  const tier2 = Math.max(0, Math.min(vCpu - 1, 1)) * 0.01;
  const tier3 = Math.max(0, Math.min(vCpu - 2, 2)) * 0.005;
  const tier4 = Math.max(0, vCpu - 4) * 0.0025;

  return Math.round((tier1 + tier2 + tier3 + tier4) * 1000);
}

/**
 * GKE 公式のメモリシステム予約量（MiB、eviction 100 MiB を除く）を算出
 * - 4 GiB 未満: 255 MiB
 * - 4 GiB 以上:
 *   - 最初の 4 GiB の 25%
 *   - 次の 4 GiB (4〜8 GiB) の 20%
 *   - 次の 8 GiB (8〜16 GiB) の 10%
 *   - 次の 112 GiB (16〜128 GiB) の 6%
 *   - 128 GiB 超の 2%
 */
export function calculateGkeSystemReservedMemoryMi(memoryGiB: number): number {
  if (!Number.isFinite(memoryGiB) || memoryGiB <= 0) return 0;

  if (memoryGiB < 4) {
    return 255;
  }

  const tier1GiB = Math.min(memoryGiB, 4) * 0.25;
  const tier2GiB = Math.max(0, Math.min(memoryGiB - 4, 4)) * 0.2;
  const tier3GiB = Math.max(0, Math.min(memoryGiB - 8, 8)) * 0.1;
  const tier4GiB = Math.max(0, Math.min(memoryGiB - 16, 112)) * 0.06;
  const tier5GiB = Math.max(0, memoryGiB - 128) * 0.02;

  return Math.round((tier1GiB + tier2GiB + tier3GiB + tier4GiB + tier5GiB) * 1024);
}

/**
 * ノードの vCPU・メモリ容量（GiB）から GKE の実効 Allocatable リソースを算出
 */
export function calculateGkeNodeAllocatable(
  vCpu: number,
  memoryGiB: number,
): GkeNodeAllocatable {
  const totalCpuM = Math.round(vCpu * 1000);
  const systemReservedCpuM = calculateGkeReservedCpuM(vCpu);
  const allocatableCpuM = Math.max(0, totalCpuM - systemReservedCpuM);

  const totalMemoryMi = Math.round(memoryGiB * 1024);
  const systemReservedMemoryMi = calculateGkeSystemReservedMemoryMi(memoryGiB);
  const evictionMemoryMi = GKE_EVICTION_MEMORY_MIB;
  const totalReservedMemoryMi = systemReservedMemoryMi + evictionMemoryMi;
  const allocatableMemoryMi = Math.max(0, totalMemoryMi - totalReservedMemoryMi);

  return {
    totalCpuM,
    systemReservedCpuM,
    allocatableCpuM,
    totalMemoryMi,
    systemReservedMemoryMi,
    evictionMemoryMi,
    totalReservedMemoryMi,
    allocatableMemoryMi,
  };
}

/**
 * GKE ノードパッキング（1 ノードあたり最大 Pod 数・ボトルネック・充填率・必要ノード数）を算出
 */
export function calculateGkeNodePacking(
  input: GkeNodePackingInput,
): GkeNodePackingResult {
  const {
    vCpu,
    memoryGiB,
    podCpuRequestM,
    podMemoryRequestMi,
    daemonSetCpuM,
    daemonSetMemoryMi,
    daemonSetPodCount,
    maxPodsPerNode,
    targetTotalPods,
  } = input;

  if (!Number.isFinite(vCpu) || vCpu <= 0 || vCpu > 224) {
    return { input, error: "ノード vCPU は 1 〜 224 の範囲で入力してください" };
  }
  if (!Number.isFinite(memoryGiB) || memoryGiB < 1 || memoryGiB > 2048) {
    return {
      input,
      error: "ノードメモリは 1 〜 2,048 GiB の範囲で入力してください",
    };
  }
  if (!Number.isFinite(podCpuRequestM) || podCpuRequestM <= 0) {
    return {
      input,
      error: "Pod あたり CPU request (m) は 1 以上で入力してください",
    };
  }
  if (!Number.isFinite(podMemoryRequestMi) || podMemoryRequestMi <= 0) {
    return {
      input,
      error: "Pod あたり Memory request (Mi) は 1 以上で入力してください",
    };
  }
  if (!Number.isFinite(daemonSetCpuM) || daemonSetCpuM < 0) {
    return {
      input,
      error: "DaemonSet 予約 CPU (m) は 0 以上で入力してください",
    };
  }
  if (!Number.isFinite(daemonSetMemoryMi) || daemonSetMemoryMi < 0) {
    return {
      input,
      error: "DaemonSet 予約メモリ (Mi) は 0 以上で入力してください",
    };
  }
  if (
    !Number.isInteger(daemonSetPodCount) ||
    daemonSetPodCount < 0 ||
    daemonSetPodCount > 100
  ) {
    return {
      input,
      error: "DaemonSet Pod 数は 0 〜 100 の整数で入力してください",
    };
  }
  if (
    !Number.isInteger(maxPodsPerNode) ||
    maxPodsPerNode < 8 ||
    maxPodsPerNode > 256
  ) {
    return {
      input,
      error: "Node あたり最大 Pod 数は 8 〜 256 の整数で入力してください",
    };
  }
  if (
    !Number.isInteger(targetTotalPods) ||
    targetTotalPods < 1 ||
    targetTotalPods > 50000
  ) {
    return {
      input,
      error: "目標総 Pod 数は 1 〜 50,000 の整数で入力してください",
    };
  }

  const allocatable = calculateGkeNodeAllocatable(vCpu, memoryGiB);

  const usableCpuM = Math.max(0, allocatable.allocatableCpuM - daemonSetCpuM);
  const usableMemoryMi = Math.max(
    0,
    allocatable.allocatableMemoryMi - daemonSetMemoryMi,
  );
  const usablePodSlots = Math.max(0, maxPodsPerNode - daemonSetPodCount);

  const byCpu = Math.floor(usableCpuM / podCpuRequestM);
  const byMemory = Math.floor(usableMemoryMi / podMemoryRequestMi);
  const byMaxPods = usablePodSlots;

  const maxWorkloadPodsPerNode = Math.min(byCpu, byMemory, byMaxPods);

  const bottleneckDimensions: Array<"cpu" | "memory" | "maxPods"> = [];
  if (byCpu === maxWorkloadPodsPerNode) bottleneckDimensions.push("cpu");
  if (byMemory === maxWorkloadPodsPerNode) bottleneckDimensions.push("memory");
  if (byMaxPods === maxWorkloadPodsPerNode) {
    bottleneckDimensions.push("maxPods");
  }

  const bottleneck: PackingBottleneck =
    bottleneckDimensions.length > 0 ? bottleneckDimensions[0] : "none";

  const workloadCpuM = maxWorkloadPodsPerNode * podCpuRequestM;
  const totalUsedCpuM = Math.min(
    allocatable.allocatableCpuM,
    daemonSetCpuM + workloadCpuM,
  );
  const cpuUtilizationPercent =
    allocatable.allocatableCpuM > 0
      ? Math.round((totalUsedCpuM / allocatable.allocatableCpuM) * 1000) / 10
      : 0;
  const workloadCpuPercent =
    allocatable.allocatableCpuM > 0
      ? Math.round((workloadCpuM / allocatable.allocatableCpuM) * 1000) / 10
      : 0;

  const workloadMemoryMi = maxWorkloadPodsPerNode * podMemoryRequestMi;
  const totalUsedMemoryMi = Math.min(
    allocatable.allocatableMemoryMi,
    daemonSetMemoryMi + workloadMemoryMi,
  );
  const memoryUtilizationPercent =
    allocatable.allocatableMemoryMi > 0
      ? Math.round((totalUsedMemoryMi / allocatable.allocatableMemoryMi) * 1000) /
        10
      : 0;
  const workloadMemoryPercent =
    allocatable.allocatableMemoryMi > 0
      ? Math.round((workloadMemoryMi / allocatable.allocatableMemoryMi) * 1000) /
        10
      : 0;

  const totalPodsPerNode = daemonSetPodCount + maxWorkloadPodsPerNode;
  const podSlotUtilizationPercent =
    maxPodsPerNode > 0
      ? Math.round((totalPodsPerNode / maxPodsPerNode) * 1000) / 10
      : 0;

  const minNodesRequired =
    maxWorkloadPodsPerNode > 0
      ? Math.ceil(targetTotalPods / maxWorkloadPodsPerNode)
      : 0;
  const recommendedNodesHa = minNodesRequired > 0 ? minNodesRequired + 1 : 0;
  const totalWorkloadCapacity = minNodesRequired * maxWorkloadPodsPerNode;
  const sparePodSlots = Math.max(0, totalWorkloadCapacity - targetTotalPods);

  return {
    input,
    allocatable,
    usableForWorkloads: {
      cpuM: usableCpuM,
      memoryMi: usableMemoryMi,
      podSlots: usablePodSlots,
    },
    capacityByDimension: {
      byCpu,
      byMemory,
      byMaxPods,
    },
    maxWorkloadPodsPerNode,
    bottleneck,
    bottleneckDimensions,
    packingEfficiency: {
      workloadCpuM,
      totalUsedCpuM,
      cpuUtilizationPercent,
      workloadCpuPercent,
      workloadMemoryMi,
      totalUsedMemoryMi,
      memoryUtilizationPercent,
      workloadMemoryPercent,
      totalPodsPerNode,
      podSlotUtilizationPercent,
    },
    clusterSizing: {
      minNodesRequired,
      recommendedNodesHa,
      totalWorkloadCapacity,
      sparePodSlots,
    },
    error: null,
  };
}

/**
 * MiB 値を読みやすい表記（MiB / GiB）へ整形
 */
export function formatMiBToGiB(miB: number): string {
  if (!Number.isFinite(miB)) return "0 GiB";
  const gib = Math.round((miB / 1024) * 100) / 100;
  return `${gib} GiB`;
}

/**
 * コピペ用 Kubernetes Pod resources (requests / limits) YAML スニペットを生成
 */
export function generatePodResourcesYaml(
  plan: GkeNodePackingPlan,
  preset: QosSnippetPreset = "burstable",
  machineLabel: string = `${plan.input.vCpu} vCPU / ${plan.input.memoryGiB} GiB`,
): string {
  const cpuReq = Math.round(plan.input.podCpuRequestM);
  const memReq = Math.round(plan.input.podMemoryRequestMi);

  const cpuLimit = preset === "guaranteed" ? cpuReq : cpuReq * 2;
  const memLimit = preset === "guaranteed" ? memReq : Math.round(memReq * 1.5);
  const qosLabel = preset === "guaranteed" ? "Guaranteed" : "Burstable";

  return `# Node: ${machineLabel} (Allocatable: ${plan.allocatable.allocatableCpuM}m CPU / ${plan.allocatable.allocatableMemoryMi}Mi Memory)
# Packing: ${plan.maxWorkloadPodsPerNode} pods/node (Target ${plan.input.targetTotalPods} pods -> min ${plan.clusterSizing.minNodesRequired} nodes, N+1: ${plan.clusterSizing.recommendedNodesHa} nodes)
# QoS Class: ${qosLabel}
resources:
  requests:
    cpu: "${cpuReq}m"
    memory: "${memReq}Mi"
  limits:
    cpu: "${cpuLimit}m"
    memory: "${memLimit}Mi"`;
}
