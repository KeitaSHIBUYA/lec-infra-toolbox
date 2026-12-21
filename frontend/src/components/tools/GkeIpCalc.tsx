import {
  type TerraformCidrMode,
  calculateGkeIpPlan,
  generateTerraformSnippet,
} from "@/lib/gke-ip";
import { useMemo, useState } from "react";

const PRESETS = [
  {
    label: "小規模検証",
    maxNodes: 5,
    maxPodsPerNode: 32,
    maxServices: 64,
  },
  {
    label: "標準本番",
    maxNodes: 20,
    maxPodsPerNode: 110,
    maxServices: 256,
  },
  {
    label: "高密度 Pod 構成",
    maxNodes: 30,
    maxPodsPerNode: 64,
    maxServices: 500,
  },
  {
    label: "大規模クラスタ",
    maxNodes: 100,
    maxPodsPerNode: 110,
    maxServices: 1000,
  },
] as const;

const PODS_PER_NODE_OPTIONS = [8, 16, 32, 64, 110, 256] as const;

export default function GkeIpCalc() {
  const [maxNodes, setMaxNodes] = useState(20);
  const [maxPodsPerNode, setMaxPodsPerNode] = useState(110);
  const [maxServices, setMaxServices] = useState(256);
  const [tfMode, setTfMode] = useState<TerraformCidrMode>("recommended");
  const [copied, setCopied] = useState(false);

  const result = useMemo(
    () =>
      calculateGkeIpPlan({
        maxNodes,
        maxPodsPerNode,
        maxServices,
      }),
    [maxNodes, maxPodsPerNode, maxServices],
  );

  const terraformSnippet = useMemo(() => {
    if (result.error !== null) return "";
    return generateTerraformSnippet(result, tfMode);
  }, [result, tfMode]);

  const handleCopy = async () => {
    if (!terraformSnippet) return;
    try {
      await navigator.clipboard.writeText(terraformSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="space-y-6">
      {/* 入力エリア */}
      <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        <div className="p-5 sm:p-7 border-b border-zinc-200 dark:border-zinc-800 space-y-5">
          {/* プリセット */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mr-1">
              Presets
            </span>
            {PRESETS.map((preset) => {
              const isActive =
                maxNodes === preset.maxNodes &&
                maxPodsPerNode === preset.maxPodsPerNode &&
                maxServices === preset.maxServices;
              return (
                <button
                  type="button"
                  key={preset.label}
                  onClick={() => {
                    setMaxNodes(preset.maxNodes);
                    setMaxPodsPerNode(preset.maxPodsPerNode);
                    setMaxServices(preset.maxServices);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors border ${
                    isActive
                      ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70"
                      : "bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* 最大 Node 数 */}
            <div>
              <label
                htmlFor="gke-max-nodes"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                最大 Node 数（1 〜 15,000）
              </label>
              <input
                id="gke-max-nodes"
                type="number"
                min={1}
                max={15000}
                value={Number.isNaN(maxNodes) ? "" : maxNodes}
                onChange={(e) => setMaxNodes(Number(e.target.value))}
                className="block w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 text-base font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors"
              />
              <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                オートスケール上限＋ノード追加時の想定台数
              </p>
            </div>

            {/* Node あたり最大 Pod 数 */}
            <div>
              <label
                htmlFor="gke-max-pods"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                Node あたり最大 Pod 数（8 〜 256）
              </label>
              <input
                id="gke-max-pods"
                type="number"
                min={8}
                max={256}
                value={Number.isNaN(maxPodsPerNode) ? "" : maxPodsPerNode}
                onChange={(e) => setMaxPodsPerNode(Number(e.target.value))}
                className="block w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 text-base font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors"
              />
              <div className="mt-2 flex flex-wrap gap-1">
                {PODS_PER_NODE_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setMaxPodsPerNode(opt)}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium tabular-nums border transition-colors ${
                      maxPodsPerNode === opt
                        ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70"
                        : "bg-zinc-50 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 border-zinc-200/80 dark:border-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {/* 最大 Service 数 */}
            <div>
              <label
                htmlFor="gke-max-services"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                最大 Service 数（1 〜 65,536）
              </label>
              <input
                id="gke-max-services"
                type="number"
                min={1}
                max={65536}
                value={Number.isNaN(maxServices) ? "" : maxServices}
                onChange={(e) => setMaxServices(Number(e.target.value))}
                className="block w-full px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 text-base font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors"
              />
              <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                ClusterIP を持つ Kubernetes Service の想定上限
              </p>
            </div>
          </div>
        </div>

        {/* 計算結果エリア */}
        <div className="bg-zinc-50/70 dark:bg-zinc-950/50 p-5 sm:p-7">
          {result.error !== null ? (
            <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 p-4 text-sm text-rose-700 dark:text-rose-300">
              {result.error}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Primary: Nodes */}
              <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      Primary range
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                      Nodes
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-zinc-950 dark:text-zinc-50 tabular-nums tracking-tight">
                      /{result.nodes.recommendedPrefix}
                    </span>
                    <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                      推奨
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    利用可能 {result.nodes.recommendedUsableIps.toLocaleString()}{" "}
                    IP（GCP 予約 4 IP 控除済）
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                  <span>最小 CIDR</span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    /{result.nodes.minPrefix}（
                    {result.nodes.minUsableIps.toLocaleString()} IP）
                  </span>
                </div>
              </div>

              {/* Secondary: Pods */}
              <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      Secondary range
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                      Pods
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-zinc-950 dark:text-zinc-50 tabular-nums tracking-tight">
                      /{result.pods.recommendedPrefix}
                    </span>
                    <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                      推奨
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    最大{" "}
                    {result.pods.recommendedMaxNodesSupported.toLocaleString()}{" "}
                    Nodes 分（1 Node = /{result.pods.nodePodPrefix}・
                    {result.pods.ipsPerNode} IP）
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                  <span>最小 CIDR</span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    /{result.pods.minPrefix}（
                    {result.pods.minMaxNodesSupported.toLocaleString()} Nodes）
                  </span>
                </div>
              </div>

              {/* Secondary: Services */}
              <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      Secondary range
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                      Services
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-zinc-950 dark:text-zinc-50 tabular-nums tracking-tight">
                      /{result.services.recommendedPrefix}
                    </span>
                    <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                      推奨
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    最大 {result.services.recommendedCapacityIps.toLocaleString()}{" "}
                    Services（GKE 範囲 /27〜/16）
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                  <span>最小 CIDR</span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    /{result.services.minPrefix}（
                    {result.services.minCapacityIps.toLocaleString()} IP）
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Terraform スニペット出力 */}
      {result.error === null && (
        <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Terraform snippet（google_compute_subnetwork）
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                RFC 1918 の重複しない例示アドレスを割り当てています。既存 VPC
                に合わせて変更してください。
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setTfMode("recommended")}
                  className={`px-2.5 py-1 rounded font-medium transition-colors ${
                    tfMode === "recommended"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                  }`}
                >
                  推奨 CIDR
                </button>
                <button
                  type="button"
                  onClick={() => setTfMode("minimum")}
                  className={`px-2.5 py-1 rounded font-medium transition-colors ${
                    tfMode === "minimum"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                  }`}
                >
                  最小 CIDR
                </button>
              </div>
              <button
                type="button"
                onClick={handleCopy}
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
            <code>{terraformSnippet}</code>
          </pre>
        </div>
      )}
    </div>
  );
}
