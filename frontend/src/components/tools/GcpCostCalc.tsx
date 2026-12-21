import {
  calculateTotalGcpCost,
  type SqlInstanceType,
  USD_JPY,
} from "@/lib/gcp-cost";
import { useMemo, useState } from "react";

export default function GcpCostCalc() {
  const [cpu, setCpu] = useState(1);
  const [memory, setMemory] = useState(0.5);
  const [requests, setRequests] = useState(1000000);
  const [duration, setDuration] = useState(200);

  const [useSql, setUseSql] = useState(false);
  const [sqlType, setSqlType] = useState<SqlInstanceType>("micro");
  const [sqlStorage, setSqlStorage] = useState(10);

  const cost = useMemo(() => {
    return calculateTotalGcpCost(
      { cpu, memory, requests, duration },
      { enabled: useSql, type: sqlType, storageGb: sqlStorage },
    );
  }, [cpu, memory, requests, duration, useSql, sqlType, sqlStorage]);

  const runRatio = cost.total > 0 ? Math.round((cost.run / cost.total) * 100) : 0;
  const sqlRatio = cost.total > 0 ? 100 - runRatio : 0;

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
              <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                Request-based billing · asia-northeast1
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-6">
            <div className="sm:col-span-3">
              <label
                htmlFor="run-cpu"
                className="block text-xs font-mono font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5"
              >
                vCPU
              </label>
              <select
                id="run-cpu"
                value={cpu}
                onChange={(e) => setCpu(Number(e.target.value))}
                className="block w-full px-3 py-2 text-sm font-mono rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors"
              >
                <option value={1}>1 vCPU</option>
                <option value={2}>2 vCPU</option>
                <option value={4}>4 vCPU</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="run-memory"
                className="block text-xs font-mono font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5"
              >
                Memory
              </label>
              <select
                id="run-memory"
                value={memory}
                onChange={(e) => setMemory(Number(e.target.value))}
                className="block w-full px-3 py-2 text-sm font-mono rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors"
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
                  className="text-xs font-mono font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
                >
                  Monthly Requests
                </label>
                <span className="text-sm font-mono font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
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
              <div className="flex justify-between text-[11px] font-mono text-zinc-400 dark:text-zinc-500 mt-1.5 tabular-nums">
                <span>10K</span>
                <span>5M</span>
                <span>10M</span>
              </div>
            </div>

            <div className="sm:col-span-6">
              <label
                htmlFor="run-duration"
                className="block text-xs font-mono font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5"
              >
                Average Latency (ms)
              </label>
              <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 overflow-hidden transition-colors">
                <input
                  id="run-duration"
                  type="number"
                  min={0}
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="flex-1 min-w-0 block w-full px-3.5 py-2 bg-transparent text-zinc-950 dark:text-zinc-50 focus:outline-none text-sm font-mono tabular-nums"
                  placeholder="200"
                />
                <span className="inline-flex items-center px-3 border-l border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs font-mono">
                  ms
                </span>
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
                <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                  Managed RDB · 730h/mo
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={useSql}
              onClick={() => setUseSql((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950 ${
                useSql
                  ? "bg-blue-600 dark:bg-blue-500"
                  : "bg-zinc-200 dark:bg-zinc-700"
              }`}
            >
              <span className="sr-only">Cloud SQL を利用する</span>
              <span
                aria-hidden="true"
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-150 ${
                  useSql ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {useSql && (
            <div className="mt-5 pt-5 border-t border-zinc-100 dark:border-zinc-800 grid grid-cols-1 gap-5 sm:grid-cols-6">
              <div className="sm:col-span-3">
                <label
                  htmlFor="sql-type"
                  className="block text-xs font-mono font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5"
                >
                  Instance Type
                </label>
                <select
                  id="sql-type"
                  value={sqlType}
                  onChange={(e) =>
                    setSqlType(e.target.value as SqlInstanceType)
                  }
                  className="block w-full px-3 py-2 text-sm font-mono rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors"
                >
                  <option value="micro">db-f1-micro (共有 vCPU)</option>
                  <option value="small">db-g1-small (共有 vCPU)</option>
                  <option value="medium">db-n1-standard-1 (1 vCPU)</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="sql-storage"
                  className="block text-xs font-mono font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5"
                >
                  SSD Storage (GB)
                </label>
                <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 overflow-hidden transition-colors">
                  <input
                    id="sql-storage"
                    type="number"
                    min={10}
                    value={sqlStorage}
                    onChange={(e) => setSqlStorage(Number(e.target.value))}
                    className="flex-1 min-w-0 block w-full px-3.5 py-2 bg-transparent text-zinc-950 dark:text-zinc-50 focus:outline-none text-sm font-mono tabular-nums"
                  />
                  <span className="inline-flex items-center px-3 border-l border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs font-mono">
                    GB
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 右側：計算結果 */}
      <div className="lg:col-span-1">
        <div className="rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-hidden sticky top-20">
          <div className="p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Estimated Monthly
              </h3>
              <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 tabular-nums">
                $1 = ¥{USD_JPY}
              </span>
            </div>

            <div className="mt-4 flex items-baseline gap-1">
              <span className="text-4xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 font-mono tabular-nums">
                ¥{cost.total.toLocaleString()}
              </span>
              <span className="text-sm font-mono text-zinc-400 dark:text-zinc-500">
                /mo
              </span>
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
                      className="h-full bg-zinc-400 dark:bg-zinc-500 transition-all duration-200"
                      style={{ width: `${sqlRatio}%` }}
                    />
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/50 p-6">
            <ul className="space-y-3">
              <li className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
                  <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400" />
                  Cloud Run
                </span>
                <span className="font-mono font-semibold text-zinc-950 dark:text-zinc-50 tabular-nums">
                  ¥{cost.run.toLocaleString()}
                </span>
              </li>
              {cost.run === 0 && requests > 0 && (
                <li className="text-right">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60">
                    無料枠内（¥0）
                  </span>
                </li>
              )}
              <li className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
                  <span className="w-2 h-2 rounded-full bg-zinc-400 dark:bg-zinc-500" />
                  Cloud SQL
                </span>
                <span className="font-mono font-semibold text-zinc-950 dark:text-zinc-50 tabular-nums">
                  ¥{cost.sql.toLocaleString()}
                </span>
              </li>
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
            <p className="mt-3 text-[11px] text-zinc-400 dark:text-zinc-500 text-center leading-relaxed">
              ※ 概算値です。ネットワーク転送料・LB 等は含みません。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
