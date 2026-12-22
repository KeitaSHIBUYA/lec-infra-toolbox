import {
  GKE_MACHINE_PRESETS,
  type PackingBottleneck,
  type QosSnippetPreset,
  calculateGkeNodePacking,
  formatMiBToGiB,
  generatePodResourcesYaml,
} from "@/lib/gke-node-packing";
import { useMemo, useState } from "react";

const POD_REQUEST_PRESETS = [
  { label: "軽量 API (250m / 512Mi)", cpuM: 250, memMi: 512 },
  { label: "標準 Web (500m / 1Gi)", cpuM: 500, memMi: 1024 },
  { label: "重量ワーカー (1000m / 2Gi)", cpuM: 1000, memMi: 2048 },
  { label: "メモリ重視 (500m / 4Gi)", cpuM: 500, memMi: 4096 },
] as const;

const BOTTLENECK_META: Record<
  PackingBottleneck,
  { label: string; badgeClass: string; hint: string }
> = {
  cpu: {
    label: "CPU ボトルネック",
    badgeClass:
      "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/70",
    hint: "メモリより先に CPU が上限に達します。C3 や Compute-optimized 系、または CPU request の見直しが有効です。",
  },
  memory: {
    label: "Memory ボトルネック",
    badgeClass:
      "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70",
    hint: "CPU より先にメモリが上限に達します。e2-highmem 系を選ぶと CPU の余剰ロスを抑えられます。",
  },
  maxPods: {
    label: "maxPods 上限ボトルネック",
    badgeClass:
      "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70",
    hint: "CPU・メモリに余裕があっても Node あたり最大 Pod 数で頭打ちになります。maxPodsPerNode 変更や Pod 集約を検討してください。",
  },
  none: {
    label: "計算不可",
    badgeClass:
      "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700",
    hint: "",
  },
};

export default function GkeNodePackingCalc() {
  const [selectedPresetId, setSelectedPresetId] = useState("e2-standard-4");
  const [vCpu, setVCpu] = useState(4);
  const [memoryGiB, setMemoryGiB] = useState(16);
  const [maxPodsPerNode, setMaxPodsPerNode] = useState(110);

  const [podCpuRequestM, setPodCpuRequestM] = useState(500);
  const [podMemoryRequestMi, setPodMemoryRequestMi] = useState(1024);
  const [daemonSetCpuM, setDaemonSetCpuM] = useState(200);
  const [daemonSetMemoryMi, setDaemonSetMemoryMi] = useState(384);
  const [daemonSetPodCount, setDaemonSetPodCount] = useState(6);
  const [targetTotalPods, setTargetTotalPods] = useState(20);

  const [qosPreset, setQosPreset] = useState<QosSnippetPreset>("burstable");
  const [copied, setCopied] = useState(false);

  const plan = useMemo(
    () =>
      calculateGkeNodePacking({
        vCpu,
        memoryGiB,
        podCpuRequestM,
        podMemoryRequestMi,
        daemonSetCpuM,
        daemonSetMemoryMi,
        daemonSetPodCount,
        maxPodsPerNode,
        targetTotalPods,
      }),
    [
      vCpu,
      memoryGiB,
      podCpuRequestM,
      podMemoryRequestMi,
      daemonSetCpuM,
      daemonSetMemoryMi,
      daemonSetPodCount,
      maxPodsPerNode,
      targetTotalPods,
    ],
  );

  const activePreset = GKE_MACHINE_PRESETS.find(
    (p) => p.id === selectedPresetId && p.vCpu === vCpu && p.memoryGiB === memoryGiB,
  );
  const machineLabel = activePreset
    ? `${activePreset.label} (${vCpu} vCPU / ${memoryGiB} GiB)`
    : `Custom (${vCpu} vCPU / ${memoryGiB} GiB)`;

  const yamlSnippet = useMemo(() => {
    if (plan.error !== null) return "";
    return generatePodResourcesYaml(plan, qosPreset, machineLabel);
  }, [plan, qosPreset, machineLabel]);

  const handleSelectMachine = (preset: (typeof GKE_MACHINE_PRESETS)[number]) => {
    setSelectedPresetId(preset.id);
    setVCpu(preset.vCpu);
    setMemoryGiB(preset.memoryGiB);
  };

  const handleCopyYaml = async () => {
    if (!yamlSnippet) return;
    try {
      await navigator.clipboard.writeText(yamlSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="space-y-6">
      {/* 入力カード */}
      <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        {/* 1. マシンタイプ & ノード仕様 */}
        <div className="p-5 sm:p-7 border-b border-zinc-200 dark:border-zinc-800 space-y-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                1. GKE ノードマシンタイプ
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {machineLabel}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {GKE_MACHINE_PRESETS.map((preset) => {
                const isActive =
                  selectedPresetId === preset.id &&
                  vCpu === preset.vCpu &&
                  memoryGiB === preset.memoryGiB;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleSelectMachine(preset)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium tabular-nums border transition-colors ${
                      isActive
                        ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-700 ring-1 ring-blue-500/20"
                        : "bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="node-vcpu"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                ノード vCPU
              </label>
              <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 overflow-hidden">
                <input
                  id="node-vcpu"
                  type="number"
                  min={1}
                  max={224}
                  value={Number.isNaN(vCpu) ? "" : vCpu}
                  onChange={(e) => {
                    setSelectedPresetId("custom");
                    setVCpu(Number(e.target.value));
                  }}
                  className="flex-1 min-w-0 px-3.5 py-2 bg-transparent text-zinc-950 dark:text-zinc-50 text-sm sm:text-base font-medium tabular-nums focus:outline-none"
                />
                <span className="inline-flex items-center px-3 border-l border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs">
                  vCPU
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="node-memory"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                ノードメモリ
              </label>
              <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 overflow-hidden">
                <input
                  id="node-memory"
                  type="number"
                  min={1}
                  max={2048}
                  value={Number.isNaN(memoryGiB) ? "" : memoryGiB}
                  onChange={(e) => {
                    setSelectedPresetId("custom");
                    setMemoryGiB(Number(e.target.value));
                  }}
                  className="flex-1 min-w-0 px-3.5 py-2 bg-transparent text-zinc-950 dark:text-zinc-50 text-sm sm:text-base font-medium tabular-nums focus:outline-none"
                />
                <span className="inline-flex items-center px-3 border-l border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs">
                  GiB
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="node-max-pods"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                最大 Pod 数 / Node（デフォルト 110）
              </label>
              <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 overflow-hidden">
                <input
                  id="node-max-pods"
                  type="number"
                  min={8}
                  max={256}
                  value={Number.isNaN(maxPodsPerNode) ? "" : maxPodsPerNode}
                  onChange={(e) => setMaxPodsPerNode(Number(e.target.value))}
                  className="flex-1 min-w-0 px-3.5 py-2 bg-transparent text-zinc-950 dark:text-zinc-50 text-sm sm:text-base font-medium tabular-nums focus:outline-none"
                />
                <span className="inline-flex items-center px-3 border-l border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs">
                  Pods
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Pod リクエスト・DaemonSet・目標総 Pod 数 */}
        <div className="p-5 sm:p-7 border-b border-zinc-200 dark:border-zinc-800 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              2. ワークロード Pod requests &amp; DaemonSet 予約
            </span>
            <div className="flex flex-wrap gap-1.5">
              {POD_REQUEST_PRESETS.map((p) => {
                const isActive =
                  podCpuRequestM === p.cpuM && podMemoryRequestMi === p.memMi;
                return (
                  <button
                    key={p.label}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      setPodCpuRequestM(p.cpuM);
                      setPodMemoryRequestMi(p.memMi);
                    }}
                    className={`px-2 py-1 rounded text-[11px] font-medium tabular-nums border transition-colors ${
                      isActive
                        ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-700"
                        : "bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="pod-cpu"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                Pod あたり CPU request
              </label>
              <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 overflow-hidden">
                <input
                  id="pod-cpu"
                  type="number"
                  min={10}
                  step={50}
                  value={Number.isNaN(podCpuRequestM) ? "" : podCpuRequestM}
                  onChange={(e) => setPodCpuRequestM(Number(e.target.value))}
                  className="flex-1 min-w-0 px-3.5 py-2 bg-transparent text-zinc-950 dark:text-zinc-50 text-sm sm:text-base font-medium tabular-nums focus:outline-none"
                />
                <span className="inline-flex items-center px-3 border-l border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs">
                  m
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="pod-mem"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                Pod あたり Memory request
              </label>
              <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 overflow-hidden">
                <input
                  id="pod-mem"
                  type="number"
                  min={16}
                  step={64}
                  value={
                    Number.isNaN(podMemoryRequestMi) ? "" : podMemoryRequestMi
                  }
                  onChange={(e) =>
                    setPodMemoryRequestMi(Number(e.target.value))
                  }
                  className="flex-1 min-w-0 px-3.5 py-2 bg-transparent text-zinc-950 dark:text-zinc-50 text-sm sm:text-base font-medium tabular-nums focus:outline-none"
                />
                <span className="inline-flex items-center px-3 border-l border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs">
                  Mi
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="target-pods"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                目標総 Pod 数（クラスタ全体）
              </label>
              <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 overflow-hidden">
                <input
                  id="target-pods"
                  type="number"
                  min={1}
                  max={50000}
                  value={Number.isNaN(targetTotalPods) ? "" : targetTotalPods}
                  onChange={(e) => setTargetTotalPods(Number(e.target.value))}
                  className="flex-1 min-w-0 px-3.5 py-2 bg-transparent text-zinc-950 dark:text-zinc-50 text-sm sm:text-base font-medium tabular-nums focus:outline-none"
                />
                <span className="inline-flex items-center px-3 border-l border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs">
                  Pods
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="ds-cpu"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                DaemonSet 予約 CPU（Node あたり）
              </label>
              <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 overflow-hidden">
                <input
                  id="ds-cpu"
                  type="number"
                  min={0}
                  step={50}
                  value={Number.isNaN(daemonSetCpuM) ? "" : daemonSetCpuM}
                  onChange={(e) => setDaemonSetCpuM(Number(e.target.value))}
                  className="flex-1 min-w-0 px-3.5 py-2 bg-transparent text-zinc-950 dark:text-zinc-50 text-sm font-medium tabular-nums focus:outline-none"
                />
                <span className="inline-flex items-center px-3 border-l border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs">
                  m
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="ds-mem"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                DaemonSet 予約メモリ（Node あたり）
              </label>
              <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 overflow-hidden">
                <input
                  id="ds-mem"
                  type="number"
                  min={0}
                  step={64}
                  value={
                    Number.isNaN(daemonSetMemoryMi) ? "" : daemonSetMemoryMi
                  }
                  onChange={(e) => setDaemonSetMemoryMi(Number(e.target.value))}
                  className="flex-1 min-w-0 px-3.5 py-2 bg-transparent text-zinc-950 dark:text-zinc-50 text-sm font-medium tabular-nums focus:outline-none"
                />
                <span className="inline-flex items-center px-3 border-l border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs">
                  Mi
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="ds-pods"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                DaemonSet Pod 数（kube-system 等）
              </label>
              <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 overflow-hidden">
                <input
                  id="ds-pods"
                  type="number"
                  min={0}
                  max={100}
                  value={
                    Number.isNaN(daemonSetPodCount) ? "" : daemonSetPodCount
                  }
                  onChange={(e) => setDaemonSetPodCount(Number(e.target.value))}
                  className="flex-1 min-w-0 px-3.5 py-2 bg-transparent text-zinc-950 dark:text-zinc-50 text-sm font-medium tabular-nums focus:outline-none"
                />
                <span className="inline-flex items-center px-3 border-l border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs">
                  Pods
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 計算結果 KPI エリア */}
        <div className="bg-zinc-50/70 dark:bg-zinc-950/50 p-5 sm:p-7">
          {plan.error !== null ? (
            <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 p-4 text-sm text-rose-700 dark:text-rose-300">
              {plan.error}
            </div>
          ) : (
            <div className="space-y-5">
              {/* 主要 KPI 3 カード */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 1 ノード収容可能 Pod 数 */}
                <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                        Max pods / node
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${BOTTLENECK_META[plan.bottleneck].badgeClass}`}
                      >
                        {BOTTLENECK_META[plan.bottleneck].label}
                      </span>
                    </div>
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span className="text-3xl font-bold text-zinc-950 dark:text-zinc-50 tabular-nums tracking-tight">
                        {plan.maxWorkloadPodsPerNode.toLocaleString()}
                      </span>
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        Workload Pods / Node
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      CPU 上限 {plan.capacityByDimension.byCpu} / Memory 上限{" "}
                      {plan.capacityByDimension.byMemory} / Pod 枠{" "}
                      {plan.capacityByDimension.byMaxPods}
                    </p>
                  </div>
                </div>

                {/* 必要ノード数 */}
                <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                      必要ノード数（目標 {plan.input.targetTotalPods} Pods）
                    </span>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-3xl font-bold text-zinc-950 dark:text-zinc-50 tabular-nums tracking-tight">
                        {plan.clusterSizing.minNodesRequired > 0
                          ? `${plan.clusterSizing.minNodesRequired} 台`
                          : "収容不可"}
                      </span>
                      {plan.clusterSizing.recommendedNodesHa > 0 && (
                        <span className="text-xs font-medium text-blue-600 dark:text-blue-400 tabular-nums">
                          N+1 推奨: {plan.clusterSizing.recommendedNodesHa} 台
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {plan.clusterSizing.minNodesRequired > 0
                        ? `最小構成の総収容枠 ${plan.clusterSizing.totalWorkloadCapacity} Pods（余剰 ${plan.clusterSizing.sparePodSlots} 枠）`
                        : "Pod request がノードの Allocatable 容量を超えています"}
                    </p>
                  </div>
                  {plan.clusterSizing.minNodesRequired > 0 && (
                    <a
                      href="/gke-ip-calc"
                      className="mt-3 pt-2.5 border-t border-zinc-100 dark:border-zinc-800 inline-flex items-center justify-between text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <span>このノード数で GKE IP 設計をする</span>
                      <span>→</span>
                    </a>
                  )}
                </div>

                {/* Allocatable 実効リソース */}
                <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                      GKE Allocatable（予約控除後）
                    </span>
                    <div className="mt-2 space-y-1 text-sm tabular-nums">
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-500 dark:text-zinc-400">
                          CPU
                        </span>
                        <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                          {plan.allocatable.allocatableCpuM.toLocaleString()}m
                          <span className="ml-1 text-xs font-normal text-zinc-400 dark:text-zinc-500">
                            (予約 -{plan.allocatable.systemReservedCpuM}m)
                          </span>
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-500 dark:text-zinc-400">
                          Memory
                        </span>
                        <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                          {plan.allocatable.allocatableMemoryMi.toLocaleString()}
                          Mi
                          <span className="ml-1 text-xs font-normal text-zinc-400 dark:text-zinc-500">
                            ({formatMiBToGiB(plan.allocatable.allocatableMemoryMi)}
                            )
                          </span>
                        </span>
                      </div>
                    </div>
                    <p className="mt-2 text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
                      メモリ予約内訳: System{" "}
                      {plan.allocatable.systemReservedMemoryMi.toLocaleString()}
                      Mi + Eviction {plan.allocatable.evictionMemoryMi}Mi
                    </p>
                  </div>
                </div>
              </div>

              {/* ボトルネック分析と充填率バー */}
              <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    ノード充填率（Allocatable 基準）
                  </h3>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {BOTTLENECK_META[plan.bottleneck].hint}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
                  <UtilizationBar
                    label="CPU 充填率"
                    percent={plan.packingEfficiency.cpuUtilizationPercent}
                    detail={`${plan.packingEfficiency.totalUsedCpuM.toLocaleString()}m / ${plan.allocatable.allocatableCpuM.toLocaleString()}m（Workload ${plan.packingEfficiency.workloadCpuM.toLocaleString()}m）`}
                    isBottleneck={plan.bottleneckDimensions.includes("cpu")}
                  />
                  <UtilizationBar
                    label="Memory 充填率"
                    percent={plan.packingEfficiency.memoryUtilizationPercent}
                    detail={`${plan.packingEfficiency.totalUsedMemoryMi.toLocaleString()}Mi / ${plan.allocatable.allocatableMemoryMi.toLocaleString()}Mi（Workload ${plan.packingEfficiency.workloadMemoryMi.toLocaleString()}Mi）`}
                    isBottleneck={plan.bottleneckDimensions.includes("memory")}
                  />
                  <UtilizationBar
                    label="Pod スロット充填率"
                    percent={plan.packingEfficiency.podSlotUtilizationPercent}
                    detail={`${plan.packingEfficiency.totalPodsPerNode} / ${plan.input.maxPodsPerNode} Pods（DaemonSet ${plan.input.daemonSetPodCount} 含む）`}
                    isBottleneck={plan.bottleneckDimensions.includes("maxPods")}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* コピペ用 Kubernetes YAML スニペット */}
      {plan.error === null && (
        <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Kubernetes Pod resources YAML スニペット
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Deployment / StatefulSet の container 定義にそのまま貼り付けできます
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setQosPreset("burstable")}
                  className={`px-2.5 py-1 rounded font-medium transition-colors ${
                    qosPreset === "burstable"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                  }`}
                >
                  Burstable
                </button>
                <button
                  type="button"
                  onClick={() => setQosPreset("guaranteed")}
                  className={`px-2.5 py-1 rounded font-medium transition-colors ${
                    qosPreset === "guaranteed"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                  }`}
                >
                  Guaranteed
                </button>
              </div>
              <button
                type="button"
                onClick={handleCopyYaml}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                  copied
                    ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70"
                    : "bg-zinc-50 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-200 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
              >
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          </div>
          <pre className="p-5 overflow-x-auto bg-zinc-950 text-zinc-100 text-xs sm:text-sm leading-relaxed font-mono">
            <code>{yamlSnippet}</code>
          </pre>
        </div>
      )}
    </div>
  );
}

const UtilizationBar = ({
  label,
  percent,
  detail,
  isBottleneck,
}: {
  label: string;
  percent: number;
  detail: string;
  isBottleneck: boolean;
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="font-medium text-zinc-700 dark:text-zinc-300">
        {label}
        {isBottleneck && (
          <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300">
            律速
          </span>
        )}
      </span>
      <span className="font-semibold text-zinc-900 dark:text-zinc-100">
        {percent}%
      </span>
    </div>
    <div className="h-2 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
      <div
        className={`h-full transition-all duration-200 ${
          isBottleneck
            ? "bg-amber-500 dark:bg-amber-400"
            : "bg-blue-600 dark:bg-blue-400"
        }`}
        style={{ width: `${Math.min(100, percent)}%` }}
      />
    </div>
    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{detail}</p>
  </div>
);
