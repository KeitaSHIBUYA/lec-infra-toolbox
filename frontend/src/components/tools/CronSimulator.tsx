import {
  type CronTimeZone,
  DEFAULT_CRON_EXPRESSION,
  DEFAULT_CRON_TIMEZONE,
  buildCronShareSearch,
  formatDateInTimeZone,
  parseCron,
  parseCronShareSearch,
} from "@/lib/cron";
import { useEffect, useMemo, useState } from "react";

interface CronPreset {
  label: string;
  value: string;
  timeZone?: CronTimeZone;
}

const PRESETS: readonly CronPreset[] = [
  { label: "毎分", value: "* * * * *" },
  { label: "5 分おき", value: "*/5 * * * *" },
  { label: "毎時 0 分", value: "0 * * * *" },
  { label: "毎日 09:00 (JST)", value: "0 9 * * *", timeZone: "Asia/Tokyo" },
  { label: "平日 09:00 (JST)", value: "0 9 * * 1-5", timeZone: "Asia/Tokyo" },
  { label: "毎月 1 日 12:00", value: "0 12 1 * *" },
  {
    label: "Cloud Scheduler: 毎日 04:00 JST",
    value: "0 4 * * *",
    timeZone: "Asia/Tokyo",
  },
  {
    label: "GitHub Actions: 毎日 09:00 JST (UTC)",
    value: "0 0 * * *",
    timeZone: "UTC",
  },
  {
    label: "GitHub Actions: 平日 09:00 JST (UTC)",
    value: "0 0 * * 1-5",
    timeZone: "UTC",
  },
];

const FIELDS = [
  { name: "分", range: "0-59" },
  { name: "時", range: "0-23" },
  { name: "日", range: "1-31" },
  { name: "月", range: "1-12" },
  { name: "曜日", range: "0-6" },
] as const;

export default function CronSimulator() {
  const [expression, setExpression] = useState(DEFAULT_CRON_EXPRESSION);
  const [timeZone, setTimeZone] = useState<CronTimeZone>(DEFAULT_CRON_TIMEZONE);
  const [copiedExpr, setCopiedExpr] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // 共有 URL のクエリパラメータ（?expr=...&tz=...）を初期表示時に復元
  useEffect(() => {
    if (typeof window === "undefined" || !window.location.search) return;
    const restored = parseCronShareSearch(window.location.search);
    setExpression(restored.expression);
    setTimeZone(restored.timeZone);
  }, []);

  const { description, descriptionEn, nextRuns, error } = useMemo(() => {
    const result = parseCron(expression, 5, undefined, timeZone);

    if (result.error !== null) {
      return {
        description: "",
        descriptionEn: "",
        nextRuns: [] as { jst: string; utc: string; iso: string }[],
        error: result.error,
      };
    }

    return {
      description: result.description,
      descriptionEn: result.descriptionEn,
      nextRuns: result.nextRuns.map((date) => ({
        jst: formatDateInTimeZone(date, "Asia/Tokyo"),
        utc: formatDateInTimeZone(date, "UTC"),
        iso: date.toISOString(),
      })),
      error: "",
    };
  }, [expression, timeZone]);

  const handleCopyExpr = async () => {
    try {
      await navigator.clipboard.writeText(expression.trim());
      setCopiedExpr(true);
      setTimeout(() => setCopiedExpr(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  const handleShareUrl = async () => {
    if (typeof window === "undefined") return;
    const search = buildCronShareSearch(expression, timeZone);
    const shareUrl = `${window.location.origin}${window.location.pathname}${search}`;
    try {
      window.history.replaceState(null, "", search);
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const tzLabel = timeZone === "Asia/Tokyo" ? "JST (Asia/Tokyo)" : "UTC";

  return (
    <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
      {/* 入力エリア */}
      <div className="p-5 sm:p-7 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <label
            htmlFor="cron-expression"
            className="text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            Cron expression (5-field)
          </label>

          <div className="flex flex-wrap items-center gap-2">
            {/* タイムゾーン切替 */}
            <div
              role="group"
              aria-label="解釈タイムゾーン"
              className="inline-flex rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => setTimeZone("Asia/Tokyo")}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  timeZone === "Asia/Tokyo"
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                }`}
              >
                JST
              </button>
              <button
                type="button"
                onClick={() => setTimeZone("UTC")}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  timeZone === "UTC"
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                }`}
              >
                UTC
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyExpr}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                copiedExpr
                  ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70"
                  : "bg-zinc-50 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              {copiedExpr ? "Copied" : "Copy"}
            </button>

            <button
              type="button"
              onClick={handleShareUrl}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                copiedUrl
                  ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70"
                  : "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70 hover:bg-blue-100 dark:hover:bg-blue-950/80"
              }`}
            >
              {copiedUrl ? "URL copied" : "Share URL"}
            </button>
          </div>
        </div>

        <input
          id="cron-expression"
          type="text"
          value={expression}
          onChange={(e) => setExpression(e.target.value)}
          className="block w-full text-2xl sm:text-3xl px-4 py-3.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 tracking-wider text-center tabular-nums font-medium transition-colors"
          placeholder="* * * * *"
        />

        <div className="mt-3 grid grid-cols-5 gap-2 max-w-md mx-auto text-center">
          {FIELDS.map((field) => (
            <div
              key={field.name}
              className="rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 py-1.5 px-1"
            >
              <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {field.name}
              </div>
              <div className="text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
                {field.range}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap gap-1.5 justify-center">
          {PRESETS.map((preset) => {
            const isActive =
              expression.trim() === preset.value &&
              (!preset.timeZone || preset.timeZone === timeZone);
            return (
              <button
                type="button"
                key={preset.label}
                onClick={() => {
                  setExpression(preset.value);
                  if (preset.timeZone) {
                    setTimeZone(preset.timeZone);
                  }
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
      </div>

      {/* 結果エリア */}
      <div className="bg-zinc-50/70 dark:bg-zinc-950/50 p-5 sm:p-7">
        {error ? (
          <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 p-4 text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2.5">
            <svg
              className="w-4 h-4 shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 8v4m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
              />
            </svg>
            <span>{error}</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    Schedule summary
                  </h3>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                    {tzLabel}
                  </span>
                </div>
                <p className="text-lg sm:text-xl font-bold text-zinc-950 dark:text-zinc-50 leading-snug tracking-tight tabular-nums text-pretty break-keep">
                  {description}
                </p>
                {descriptionEn && (
                  <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {descriptionEn}
                  </p>
                )}
              </div>
              <p className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                現在は <strong>{tzLabel}</strong> 基準で解釈しています。GitHub
                Actions は UTC 固定、Cloud Scheduler はジョブごとにタイムゾーン指定が可能です。
              </p>
            </div>

            <div className="lg:col-span-7 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  Next runs（JST ⇔ UTC）
                </h3>
                <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                  直近 5 回
                </span>
              </div>
              <ol className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {nextRuns.map((run, idx) => (
                  <li
                    key={run.iso}
                    className="py-2 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 text-sm tabular-nums"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 shrink-0">
                        {idx + 1}
                      </span>
                      <span
                        className={`text-xs px-1.5 py-0.5 rounded shrink-0 font-medium ${
                          timeZone === "Asia/Tokyo"
                            ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300"
                            : "bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        JST
                      </span>
                      <span
                        className={
                          timeZone === "Asia/Tokyo"
                            ? "font-medium text-zinc-900 dark:text-zinc-100"
                            : "text-zinc-700 dark:text-zinc-300"
                        }
                      >
                        {run.jst}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 pl-7 sm:pl-0 shrink-0">
                      <span
                        className={`text-xs px-1.5 py-0.5 rounded shrink-0 font-medium ${
                          timeZone === "UTC"
                            ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300"
                            : "bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        UTC
                      </span>
                      <span
                        className={
                          timeZone === "UTC"
                            ? "font-medium text-zinc-900 dark:text-zinc-100"
                            : "text-zinc-500 dark:text-zinc-400"
                        }
                      >
                        {run.utc}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
