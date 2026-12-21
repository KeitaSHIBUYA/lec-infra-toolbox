import {
  calculateTotalGcpCost,
  type SqlInstanceType,
  USD_JPY,
} from "@/lib/gcp-cost";
import { useMemo, useState } from "react";

const FX_PRESETS = [140, 150, 160] as const;

export default function GcpCostCalc() {
  // 為替レート
  const [usdJpy, setUsdJpy] = useState(USD_JPY);

  // Cloud Run
  const [cpu, setCpu] = useState(1);
  const [memory, setMemory] = useState(0.5);
  const [requests, setRequests] = useState(1000000);
  const [duration, setDuration] = useState(150);

  // Cloud SQL
  const [useSql, setUseSql] = useState(false);
  const [sqlType, setSqlType] = useState<SqlInstanceType>("micro");
  const [sqlStorage, setSqlStorage] = useState(10);
  const [sqlHa, setSqlHa] = useState(false);
  const [sqlBackupGb, setSqlBackupGb] = useState(10);

  // Network (Cloud NAT / External ALB / Internet Egress)
  const [useCloudNat, setUseCloudNat] = useState(false);
  const [cloudNatDataGb, setCloudNatDataGb] = useState(10);
  const [useLb, setUseLb] = useState(false);
  const [lbForwardingRules, setLbForwardingRules] = useState(1);
  const [lbDataGb, setLbDataGb] = useState(50);
  const [egressGb, setEgressGb] = useState(0);

  const cost = useMemo(() => {
    return calculateTotalGcpCost(
      { cpu, memory, requests, duration },
      {
        enabled: useSql,
        type: sqlType,
        storageGb: sqlStorage,
        ha: sqlHa,
        backupGb: sqlBackupGb,
      },
      {
        cloudNatEnabled: useCloudNat,
        cloudNatDataGb,
        loadBalancerEnabled: useLb,
        lbForwardingRules,
        lbDataGb,
        egressGb,
      },
      usdJpy,
    );
  }, [
    cpu,
    memory,
    requests,
    duration,
    useSql,
    sqlType,
    sqlStorage,
    sqlHa,
    sqlBackupGb,
    useCloudNat,
    cloudNatDataGb,
    useLb,
    lbForwardingRules,
    lbDataGb,
    egressGb,
    usdJpy,
  ]);

  const runRatio = cost.total > 0 ? Math.round((cost.run / cost.total) * 100) : 0;
  const sqlRatio = cost.total > 0 ? Math.round((cost.sql / cost.total) * 100) : 0;
  const netRatio = cost.total > 0 ? Math.max(0, 100 - runRatio - sqlRatio) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* 左側：入力フォーム */}
      <div className="lg:col-span-2 space-y-5">
        {/* Cloud Run 設定 */}
        <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6">
          <div className="flex items-center gap-3 pb-4 mb-5 border-b border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 shrink-0">
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.75}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6.5 19h11a4.5 4.5 0 0 0 .9-8.91A6 6 0 0 0 6.82 8.2 4 4 0 0 0 6.5 19Z"
                />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                Cloud Run
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Request-based billing · asia-northeast1（無料枠自動控除）
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-6">
            <div className="sm:col-span-3">
              <label
                htmlFor="run-cpu"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                vCPU
              </label>
              <select
                id="run-cpu"
                value={cpu}
                onChange={(e) => setCpu(Number(e.target.value))}
                className="block w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors"
              >
                <option value={1}>1 vCPU</option>
                <option value={2}>2 vCPU</option>
                <option value={4}>4 vCPU</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="run-memory"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                Memory
              </label>
              <select
                id="run-memory"
                value={memory}
                onChange={(e) => setMemory(Number(e.target.value))}
                className="block w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors"
              >
                <option value={0.5}>512 MB</option>
                <option value={1}>1 GB</option>
                <option value={2}>2 GB</option>
                <option value={4}>4 GB</option>
              </select>
            </div>

            <div className="sm:col-span-6">
              <div className="flex items-baseline justify-between gap-2 mb-2">
                <label
                  htmlFor="run-requests"
                  className="text-xs font-medium text-zinc-600 dark:text-zinc-400"
                >
                  Monthly requests
                </label>
                <span className="text-sm font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                  {requests.toLocaleString()} req/mo
                </span>
              </div>
              <input
                id="run-requests"
                type="range"
                min="10000"
                max="10000000"
                step="10000"
                value={requests}
                onChange={(e) => setRequests(Number(e.target.value))}
                className="w-full sre-range cursor-pointer"
              />
              <div className="flex justify-between text-xs text-zinc-400 dark:text-zinc-500 mt-1.5 tabular-nums">
                <span>1 万</span>
                <span>500 万</span>
                <span>1,000 万</span>
              </div>
            </div>

            <div className="sm:col-span-6">
              <label
                htmlFor="run-duration"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                Average latency (ms)
              </label>
              <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 overflow-hidden transition-colors">
                <input
                  id="run-duration"
                  type="number"
                  min={0}
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="flex-1 min-w-0 block w-full px-3.5 py-2 bg-transparent text-zinc-950 dark:text-zinc-50 focus:outline-none text-sm tabular-nums"
                  placeholder="150"
                />
                <span className="inline-flex items-center px-3 border-l border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs">
                  ms
                </span>
              </div>
            </div>

            {/* Cloud Run 無料枠消化ゲージ */}
            <div className="sm:col-span-6 pt-3 border-t border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-medium text-zinc-600 dark:text-zinc-400">
                  Cloud Run 無料枠の消化率
                </span>
                <span
                  className={`font-medium ${
                    cost.run === 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-amber-600 dark:text-amber-400"
                  }`}
                >
                  {cost.run === 0 ? "すべて無料枠内" : "無料枠を超過（従量課金）"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3 text-[11px] tabular-nums">
                <FreeTierMeter label="vCPU 秒" pct={cost.runFreeTierUsage.cpuPct} />
                <FreeTierMeter
                  label="メモリ GB 秒"
                  pct={cost.runFreeTierUsage.memoryPct}
                />
                <FreeTierMeter
                  label="リクエスト数"
                  pct={cost.runFreeTierUsage.requestsPct}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Cloud SQL 設定 */}
        <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700/60 text-zinc-600 dark:text-zinc-300 shrink-0">
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.75}
                  aria-hidden="true"
                >
                  <ellipse cx="12" cy="5" rx="8" ry="3" />
                  <path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
                  <path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" />
                </svg>
              </div>
              <div>
                <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                  Cloud SQL
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  Enterprise · 730h/mo · HA / 自動バックアップ対応
                </p>
              </div>
            </div>

            <ToggleSwitch
              checked={useSql}
              onToggle={() => setUseSql((prev) => !prev)}
              label="Cloud SQL を利用する"
            />
          </div>

          {useSql && (
            <div className="mt-5 pt-5 border-t border-zinc-100 dark:border-zinc-800 grid grid-cols-1 gap-5 sm:grid-cols-6">
              <div className="sm:col-span-6">
                <label
                  htmlFor="sql-type"
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                >
                  Instance type（Enterprise 現行世代）
                </label>
                <select
                  id="sql-type"
                  value={sqlType}
                  onChange={(e) =>
                    setSqlType(e.target.value as SqlInstanceType)
                  }
                  className="block w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors"
                >
                  <option value="micro">
                    db-f1-micro（共有 vCPU / 0.6 GB・開発向け）
                  </option>
                  <option value="small">
                    db-g1-small（共有 vCPU / 1.7 GB・小規模向け）
                  </option>
                  <option value="custom-1-3840">
                    db-custom-1-3840（1 vCPU / 3.75 GB）
                  </option>
                  <option value="custom-2-7680">
                    db-custom-2-7680（2 vCPU / 7.5 GB）
                  </option>
                  <option value="custom-4-15360">
                    db-custom-4-15360（4 vCPU / 15 GB）
                  </option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="sql-storage"
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                >
                  SSD storage (GB)
                </label>
                <NumberWithUnit
                  id="sql-storage"
                  value={sqlStorage}
                  min={10}
                  onChange={setSqlStorage}
                  unit="GB"
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="sql-backup"
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                >
                  自動バックアップ容量 (GB)
                </label>
                <NumberWithUnit
                  id="sql-backup"
                  value={sqlBackupGb}
                  min={0}
                  onChange={setSqlBackupGb}
                  unit="GB"
                />
              </div>

              <div className="sm:col-span-6 flex items-center justify-between gap-4 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 px-4 py-3">
                <div>
                  <span className="block text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    高可用性構成（Regional HA）
                  </span>
                  <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                    スタンバイインスタンスが常時稼働するため、コンピュートと
                    SSD ストレージ料金が 2 倍になります。
                  </span>
                </div>
                <ToggleSwitch
                  checked={sqlHa}
                  onToggle={() => setSqlHa((prev) => !prev)}
                  label="Cloud SQL HA を有効化"
                />
              </div>
            </div>
          )}
        </div>

        {/* Network 設定（Cloud NAT / External ALB / Internet Egress） */}
        <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200/70 dark:border-amber-800/60 text-amber-600 dark:text-amber-400 shrink-0">
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.75}
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M3 12h18" />
                <path d="M12 3a14 14 0 0 1 0 18" />
                <path d="M12 3a14 14 0 0 0 0 18" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                Network（Cloud NAT / Load Balancer / Egress）
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                実務で見積もり漏れしやすい常時課金・転送量コスト
              </p>
            </div>
          </div>

          {/* Cloud NAT */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  Cloud NAT（固定外部 IP からのアウトバウンド）
                </span>
                <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                  ゲートウェイ固定費 約 $32/月 + 処理データ $0.045/GB
                </span>
              </div>
              <ToggleSwitch
                checked={useCloudNat}
                onToggle={() => setUseCloudNat((prev) => !prev)}
                label="Cloud NAT を利用する"
              />
            </div>
            {useCloudNat && (
              <div className="pl-0 sm:pl-4">
                <label
                  htmlFor="nat-data"
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                >
                  Cloud NAT 処理データ量（GB/月）
                </label>
                <NumberWithUnit
                  id="nat-data"
                  value={cloudNatDataGb}
                  min={0}
                  onChange={setCloudNatDataGb}
                  unit="GB"
                />
              </div>
            )}
          </div>

          {/* External Application Load Balancer */}
          <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  External Application Load Balancer
                </span>
                <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                  最小構成（5 ルールまで）約 $18.25/月 + 処理データ $0.008/GB
                </span>
              </div>
              <ToggleSwitch
                checked={useLb}
                onToggle={() => setUseLb((prev) => !prev)}
                label="External Application Load Balancer を利用する"
              />
            </div>
            {useLb && (
              <div className="pl-0 sm:pl-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="lb-rules"
                    className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                  >
                    フォワーディングルール数
                  </label>
                  <NumberWithUnit
                    id="lb-rules"
                    value={lbForwardingRules}
                    min={1}
                    onChange={setLbForwardingRules}
                    unit="rules"
                  />
                </div>
                <div>
                  <label
                    htmlFor="lb-data"
                    className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                  >
                    LB 処理データ量（GB/月）
                  </label>
                  <NumberWithUnit
                    id="lb-data"
                    value={lbDataGb}
                    min={0}
                    onChange={setLbDataGb}
                    unit="GB"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Internet Egress */}
          <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800">
            <label
              htmlFor="net-egress"
              className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
            >
              Internet Egress（外部送信データ量・Premium Tier 近似 $0.12/GB、1 GB 無料枠）
            </label>
            <NumberWithUnit
              id="net-egress"
              value={egressGb}
              min={0}
              onChange={setEgressGb}
              unit="GB/mo"
            />
          </div>
        </div>
      </div>

      {/* 右側：計算結果 */}
      <div className="lg:col-span-1">
        <div className="rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-hidden sticky top-20">
          <div className="p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                Estimated monthly
              </h3>
              <span className="text-xs text-zinc-400 dark:text-zinc-500 tabular-nums">
                ${cost.totalUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-1">
              <span className="text-4xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 tabular-nums">
                ¥{cost.total.toLocaleString()}
              </span>
              <span className="text-sm text-zinc-400 dark:text-zinc-500">
                /mo
              </span>
            </div>

            {/* 無料枠 ¥0 運用可否バナー */}
            <div className="mt-4">
              {cost.isFreeTierEligible ? (
                <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  無料枠内で月 ¥0 運用できる構成です
                </div>
              ) : cost.run === 0 ? (
                <div className="rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/60 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
                  Cloud Run は無料枠内（¥0）。常時課金リソース（SQL / ネットワーク）のみ発生します。
                </div>
              ) : null}
            </div>

            {/* 為替レート調整 */}
            <div className="mt-4 pt-4 border-t border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center justify-between gap-2 mb-2">
                <label
                  htmlFor="fx-rate"
                  className="text-xs font-medium text-zinc-500 dark:text-zinc-400"
                >
                  為替レート（USD/JPY）
                </label>
                <div className="flex items-center gap-1">
                  {FX_PRESETS.map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => setUsdJpy(rate)}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium tabular-nums border transition-colors ${
                        usdJpy === rate
                          ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70"
                          : "bg-zinc-50 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700 hover:text-zinc-900 dark:hover:text-zinc-100"
                      }`}
                    >
                      ¥{rate}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 overflow-hidden">
                <span className="inline-flex items-center px-2.5 border-r border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs">
                  $1 =
                </span>
                <input
                  id="fx-rate"
                  type="number"
                  min={50}
                  max={300}
                  step={1}
                  value={usdJpy}
                  onChange={(e) => setUsdJpy(Number(e.target.value))}
                  className="flex-1 min-w-0 block w-full px-3 py-1.5 bg-transparent text-zinc-950 dark:text-zinc-50 focus:outline-none text-sm tabular-nums"
                />
                <span className="inline-flex items-center px-2.5 border-l border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs">
                  円
                </span>
              </div>
            </div>

            {/* 内訳比率バー */}
            {cost.total > 0 && (
              <div className="mt-4">
                <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden flex">
                  {runRatio > 0 && (
                    <div
                      className="h-full bg-blue-600 dark:bg-blue-400 transition-all duration-200"
                      style={{ width: `${runRatio}%` }}
                    />
                  )}
                  {sqlRatio > 0 && (
                    <div
                      className="h-full bg-zinc-500 dark:bg-zinc-400 transition-all duration-200"
                      style={{ width: `${sqlRatio}%` }}
                    />
                  )}
                  {netRatio > 0 && (
                    <div
                      className="h-full bg-amber-500 dark:bg-amber-400 transition-all duration-200"
                      style={{ width: `${netRatio}%` }}
                    />
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/50 p-6">
            <ul className="space-y-2.5">
              <li className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
                  <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400" />
                  Cloud Run
                </span>
                <span className="font-semibold text-zinc-950 dark:text-zinc-50 tabular-nums">
                  ¥{cost.run.toLocaleString()}
                </span>
              </li>
              <li className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
                  <span className="w-2 h-2 rounded-full bg-zinc-500 dark:bg-zinc-400" />
                  Cloud SQL{useSql && sqlHa ? " (HA)" : ""}
                </span>
                <span className="font-semibold text-zinc-950 dark:text-zinc-50 tabular-nums">
                  ¥{cost.sql.toLocaleString()}
                </span>
              </li>
              <li className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
                  <span className="w-2 h-2 rounded-full bg-amber-500 dark:bg-amber-400" />
                  Network 合計
                </span>
                <span className="font-semibold text-zinc-950 dark:text-zinc-50 tabular-nums">
                  ¥{cost.network.toLocaleString()}
                </span>
              </li>
              {cost.network > 0 && (
                <li className="pl-4 space-y-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {cost.nat > 0 && (
                    <div className="flex justify-between">
                      <span>Cloud NAT</span>
                      <span>¥{cost.nat.toLocaleString()}</span>
                    </div>
                  )}
                  {cost.lb > 0 && (
                    <div className="flex justify-between">
                      <span>External ALB</span>
                      <span>¥{cost.lb.toLocaleString()}</span>
                    </div>
                  )}
                  {cost.egress > 0 && (
                    <div className="flex justify-between">
                      <span>Internet Egress</span>
                      <span>¥{cost.egress.toLocaleString()}</span>
                    </div>
                  )}
                </li>
              )}
            </ul>

            <div className="mt-6">
              <a
                href="https://cloud.google.com/products/calculator?hl=ja"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 w-full rounded-lg py-2.5 px-4 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 dark:focus:ring-offset-zinc-950 transition-colors"
              >
                <span>公式 Calculator で詳細試算</span>
                <svg
                  className="w-3.5 h-3.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M7 17 17 7m0 0H9m8 0v8"
                  />
                </svg>
              </a>
            </div>
            <p className="mt-3 text-xs text-zinc-400 dark:text-zinc-500 text-center leading-relaxed">
              ※ 2026 年 12 月時点の東京リージョン（asia-northeast1）近似単価による概算値です。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

const ToggleSwitch = ({
  checked,
  onToggle,
  label,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onToggle}
    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950 ${
      checked
        ? "bg-blue-600 dark:bg-blue-500"
        : "bg-zinc-200 dark:bg-zinc-700"
    }`}
  >
    <span className="sr-only">{label}</span>
    <span
      aria-hidden="true"
      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-150 ${
        checked ? "translate-x-5" : "translate-x-0"
      }`}
    />
  </button>
);

const NumberWithUnit = ({
  id,
  value,
  min,
  onChange,
  unit,
}: {
  id: string;
  value: number;
  min: number;
  onChange: (val: number) => void;
  unit: string;
}) => (
  <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 overflow-hidden transition-colors">
    <input
      id={id}
      type="number"
      min={min}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="flex-1 min-w-0 block w-full px-3.5 py-2 bg-transparent text-zinc-950 dark:text-zinc-50 focus:outline-none text-sm tabular-nums"
    />
    <span className="inline-flex items-center px-3 border-l border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs">
      {unit}
    </span>
  </div>
);

const FreeTierMeter = ({ label, pct }: { label: string; pct: number }) => {
  const clamped = Math.min(100, Math.max(0, pct));
  const over = pct > 100;
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-zinc-500 dark:text-zinc-400">{label}</span>
        <span
          className={`font-medium ${
            over
              ? "text-amber-600 dark:text-amber-400"
              : "text-zinc-700 dark:text-zinc-300"
          }`}
        >
          {pct}%
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
        <div
          className={`h-full transition-all duration-200 ${
            over
              ? "bg-amber-500 dark:bg-amber-400"
              : "bg-emerald-500 dark:bg-emerald-400"
          }`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
};
