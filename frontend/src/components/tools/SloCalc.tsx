import {
  BUDGET_WINDOW_DAYS_OPTIONS,
  type BudgetWindowDays,
  type ErrorBudgetStatus,
  SLO_PRESETS,
  type SnippetFormat,
  calculateSloPlan,
  formatPercentClean,
  generatePromqlSloSnippet,
  generateTerraformSloSnippet,
} from "@/lib/slo";
import { useMemo, useState } from "react";

const STATUS_META: Record<
  ErrorBudgetStatus,
  {
    label: string;
    badgeClass: string;
    barClass: string;
  }
> = {
  healthy: {
    label: "正常（余裕あり）",
    badgeClass:
      "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70",
    barClass: "bg-emerald-500 dark:bg-emerald-400",
  },
  warning: {
    label: "注意（50% 以上消費）",
    badgeClass:
      "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/70",
    barClass: "bg-amber-500 dark:bg-amber-400",
  },
  exhausted: {
    label: "枯渇（SLO 違反）",
    badgeClass:
      "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70",
    barClass: "bg-rose-500 dark:bg-rose-400",
  },
};

export default function SloCalc() {
  const [sloInput, setSloInput] = useState("99.9");
  const [windowDays, setWindowDays] = useState<BudgetWindowDays>(30);
  const [consumedMinutes, setConsumedMinutes] = useState(0);
  const [snippetTab, setSnippetTab] = useState<SnippetFormat>("terraform");
  const [copied, setCopied] = useState(false);

  const sloNumber = Number(sloInput);

  const plan = useMemo(
    () => calculateSloPlan(sloNumber, windowDays, consumedMinutes),
    [sloNumber, windowDays, consumedMinutes],
  );

  const sliderMaxMinutes = useMemo(() => {
    if (plan.error !== null) return 60;
    const base = Math.ceil(plan.remainingBudget.budgetMinutes * 1.25);
    return Math.max(10, Math.min(base, 10000));
  }, [plan]);

  const snippet = useMemo(() => {
    if (plan.error !== null) return "";
    return snippetTab === "terraform"
      ? generateTerraformSloSnippet(plan)
      : generatePromqlSloSnippet(plan);
  }, [plan, snippetTab]);

  const handleCopySnippet = async () => {
    if (!snippet) return;
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="space-y-6">
      {/* 入力・サマリーカード */}
      <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        <div className="p-5 sm:p-7 border-b border-zinc-200 dark:border-zinc-800 space-y-5">
          {/* クイックプリセット */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mr-1">
              Presets
            </span>
            {SLO_PRESETS.map((preset) => {
              const isActive = Number(sloInput) === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSloInput(String(preset))}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium tabular-nums transition-colors border ${
                    isActive
                      ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70"
                      : "bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100"
                  }`}
                >
                  {preset}%
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* 目標 SLO 入力 */}
            <div>
              <label
                htmlFor="slo-target"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                目標 SLO（0 〜 100 未満）
              </label>
              <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 overflow-hidden transition-colors">
                <input
                  id="slo-target"
                  type="number"
                  min={0.001}
                  max={99.9999}
                  step={0.01}
                  value={sloInput}
                  onChange={(e) => setSloInput(e.target.value)}
                  className="flex-1 min-w-0 block w-full px-3.5 py-2.5 bg-transparent text-zinc-950 dark:text-zinc-50 text-base font-medium tabular-nums focus:outline-none"
                  placeholder="99.9"
                />
                <span className="inline-flex items-center px-3 border-l border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs font-medium">
                  %
                </span>
              </div>
              <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                任意の小数値（例: 99.95, 99.99）を直接入力できます
              </p>
            </div>

            {/* 評価ウィンドウ選択 */}
            <div>
              <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                評価ウィンドウ（残バジェット計算用）
              </span>
              <div
                role="group"
                aria-label="評価ウィンドウ"
                className="grid grid-cols-4 gap-1.5"
              >
                {BUDGET_WINDOW_DAYS_OPTIONS.map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setWindowDays(days)}
                    className={`py-2.5 rounded-lg text-xs sm:text-sm font-medium tabular-nums border transition-colors ${
                      windowDays === days
                        ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70"
                        : "bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {days} 日
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                Google Cloud Monitoring の標準は 28 日または 30 日です
              </p>
            </div>

            {/* 発生済みダウンタイム */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="slo-consumed"
                  className="text-xs font-medium text-zinc-600 dark:text-zinc-400"
                >
                  発生済みダウンタイム
                </label>
                {consumedMinutes > 0 && (
                  <button
                    type="button"
                    onClick={() => setConsumedMinutes(0)}
                    className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    リセット
                  </button>
                )}
              </div>
              <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 overflow-hidden transition-colors">
                <input
                  id="slo-consumed"
                  type="number"
                  min={0}
                  step={0.5}
                  value={Number.isNaN(consumedMinutes) ? "" : consumedMinutes}
                  onChange={(e) =>
                    setConsumedMinutes(Math.max(0, Number(e.target.value)))
                  }
                  className="flex-1 min-w-0 block w-full px-3.5 py-2.5 bg-transparent text-zinc-950 dark:text-zinc-50 text-base font-medium tabular-nums focus:outline-none"
                />
                <span className="inline-flex items-center px-3 border-l border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs font-medium">
                  分
                </span>
              </div>
              <input
                aria-label="発生済みダウンタイム（スライダー）"
                type="range"
                min={0}
                max={sliderMaxMinutes}
                step={sliderMaxMinutes <= 60 ? 0.5 : 1}
                value={Math.min(consumedMinutes, sliderMaxMinutes)}
                onChange={(e) => setConsumedMinutes(Number(e.target.value))}
                className="mt-2.5 w-full sre-range cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* KPI サマリー & 残バジェット可視化 */}
        <div className="bg-zinc-50/70 dark:bg-zinc-950/50 p-5 sm:p-7">
          {plan.error !== null ? (
            <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 p-4 text-sm text-rose-700 dark:text-rose-300">
              {plan.error}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 許容エラー率 */}
                <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5">
                  <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    Error budget ratio
                  </span>
                  <div className="mt-2 text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-zinc-50 tabular-nums tracking-tight">
                    {formatPercentClean(plan.errorBudgetPercent, 5)}
                  </div>
                  <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    100 万リクエストあたり{" "}
                    {plan.allowedErrorsPerMillion.toLocaleString()} エラーまで許容
                  </p>
                </div>

                {/* 評価期間の許容ダウンタイム */}
                <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5">
                  <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    評価期間の許容ダウンタイム（{plan.remainingBudget.windowDays} 日）
                  </span>
                  <div className="mt-2 text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-zinc-50 tabular-nums tracking-tight">
                    {plan.remainingBudget.budgetFormatted}
                  </div>
                  <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    合計{" "}
                    {Math.round(plan.remainingBudget.budgetMinutes * 100) / 100}{" "}
                    分（{Math.round(plan.remainingBudget.budgetSeconds * 10) / 10}{" "}
                    秒）
                  </p>
                </div>

                {/* 残エラーバジェット */}
                <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                      残エラーバジェット
                    </span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${STATUS_META[plan.remainingBudget.status].badgeClass}`}
                    >
                      {STATUS_META[plan.remainingBudget.status].label}
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-zinc-50 tabular-nums tracking-tight">
                      {plan.remainingBudget.remainingFormatted}
                    </span>
                    <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
                      ({plan.remainingBudget.remainingPercent}%)
                    </span>
                  </div>
                  <div className="mt-3">
                    <div className="h-2 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-200 ${STATUS_META[plan.remainingBudget.status].barClass}`}
                        style={{
                          width: `${Math.min(100, plan.remainingBudget.consumedPercent)}%`,
                        }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      <span>
                        消費済み: {plan.remainingBudget.consumedFormatted}（
                        {plan.remainingBudget.consumedPercent}%）
                      </span>
                      <span>残: {plan.remainingBudget.remainingPercent}%</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 期間別許容ダウンタイム一覧テーブル */}
      {plan.error === null && (
        <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                期間別 許容ダウンタイム一覧
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                SLO {plan.sloPercent}% 達成のために各期間で許容される最大停止時間
              </p>
            </div>
            <span className="text-xs text-zinc-400 dark:text-zinc-500 tabular-nums">
              Error budget: {formatPercentClean(plan.errorBudgetPercent, 5)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm tabular-nums">
              <thead>
                <tr className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 text-xs">
                  <th className="px-5 py-2.5 text-left font-semibold">期間</th>
                  <th className="px-5 py-2.5 text-left font-semibold">
                    許容ダウンタイム
                  </th>
                  <th className="px-5 py-2.5 text-right font-semibold">
                    換算（秒）
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800 text-zinc-700 dark:text-zinc-300">
                {plan.downtimes.map((row) => {
                  const isSelectedWindow = row.days === windowDays;
                  return (
                    <tr
                      key={row.id}
                      className={
                        isSelectedWindow
                          ? "bg-blue-50/40 dark:bg-blue-950/20"
                          : ""
                      }
                    >
                      <td className="px-5 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                        <span>{row.label}</span>
                        {isSelectedWindow && (
                          <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                            選択中
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 font-semibold text-blue-600 dark:text-blue-400">
                        {row.formatted}
                      </td>
                      <td className="px-5 py-3 text-right text-zinc-500 dark:text-zinc-400">
                        {(
                          Math.round(row.allowedSeconds * 100) / 100
                        ).toLocaleString()}{" "}
                        s
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Multi-window Multi-burn-rate アラート設計 + スニペット */}
      {plan.error === null && (
        <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Multi-window Burn Rate アラート推奨設計
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Google SRE Workbook 準拠（30 日ローリングウィンドウ基準）
              </p>
            </div>
          </div>

          {/* 3 ティアテーブル */}
          <div className="overflow-x-auto border-b border-zinc-200 dark:border-zinc-800">
            <table className="min-w-full text-xs sm:text-sm tabular-nums">
              <thead>
                <tr className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 text-xs">
                  <th className="px-4 py-2.5 text-left font-semibold">
                    Severity / Action
                  </th>
                  <th className="px-4 py-2.5 text-left font-semibold">
                    Long / Short
                  </th>
                  <th className="px-4 py-2.5 text-right font-semibold">
                    Burn Rate
                  </th>
                  <th className="px-4 py-2.5 text-right font-semibold">
                    発火エラー率
                  </th>
                  <th className="px-4 py-2.5 text-right font-semibold">
                    30 日予算消費
                  </th>
                  <th className="px-4 py-2.5 text-left font-semibold">
                    検知までの目安
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800 text-zinc-700 dark:text-zinc-300">
                {plan.burnRateTiers.map((tier) => {
                  const badgeStyle =
                    tier.id === "critical"
                      ? "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70"
                      : tier.id === "high"
                        ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/70"
                        : "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70";
                  return (
                    <tr key={tier.id}>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${badgeStyle}`}
                        >
                          {tier.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                        {tier.longWindow} / {tier.shortWindow}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-blue-600 dark:text-blue-400">
                        {tier.burnRate}x
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-zinc-900 dark:text-zinc-100">
                        &gt; {formatPercentClean(tier.triggerErrorRatePercent, 4)}
                      </td>
                      <td className="px-4 py-3 text-right text-zinc-600 dark:text-zinc-400">
                        {tier.budgetConsumptionPercent}%
                      </td>
                      <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                        {tier.detectionTimeLabel}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* スニペット切替 & コピー */}
          <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 bg-zinc-50/50 dark:bg-zinc-950/30">
            <div className="inline-flex rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSnippetTab("terraform")}
                className={`px-3 py-1 rounded font-medium transition-colors ${
                  snippetTab === "terraform"
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                }`}
              >
                Terraform (Cloud Monitoring)
              </button>
              <button
                type="button"
                onClick={() => setSnippetTab("promql")}
                className={`px-3 py-1 rounded font-medium transition-colors ${
                  snippetTab === "promql"
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                }`}
              >
                PromQL (Prometheus)
              </button>
            </div>
            <button
              type="button"
              onClick={handleCopySnippet}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                copied
                  ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70"
                  : "bg-white dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-200 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <pre className="p-5 overflow-x-auto bg-zinc-950 text-zinc-100 text-xs sm:text-sm leading-relaxed font-mono">
            <code>{snippet}</code>
          </pre>
        </div>
      )}
    </div>
  );
}
