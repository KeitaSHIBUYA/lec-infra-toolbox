import { formatDateJa, parseCron } from "@/lib/cron";
import { useMemo, useState } from "react";

const PRESETS = [
  { label: "毎分", value: "* * * * *" },
  { label: "5分おき", value: "*/5 * * * *" },
  { label: "毎時 0 分", value: "0 * * * *" },
  { label: "毎日 09:00", value: "0 9 * * *" },
  { label: "平日 09:00", value: "0 9 * * 1-5" },
  { label: "毎月 1 日 12:00", value: "0 12 1 * *" },
] as const;

const FIELDS = [
  { name: "分", range: "0-59" },
  { name: "時", range: "0-23" },
  { name: "日", range: "1-31" },
  { name: "月", range: "1-12" },
  { name: "曜日", range: "0-6" },
] as const;

export default function CronSimulator() {
  const [expression, setExpression] = useState("0 9 * * *");
  const [copied, setCopied] = useState(false);

  const { description, descriptionEn, nextRuns, error } = useMemo(() => {
    const result = parseCron(expression);

    if (result.error) {
      return {
        description: "",
        descriptionEn: "",
        nextRuns: [] as string[],
        error: result.error,
      };
    }

    return {
      description: result.description || "",
      descriptionEn: result.descriptionEn || "",
      nextRuns: result.nextRuns?.map((date) => formatDateJa(date)) || [],
      error: "",
    };
  }, [expression]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(expression.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
      {/* 入力エリア */}
      <div className="p-5 sm:p-7 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-2 mb-2">
          <label
            htmlFor="cron-expression"
            className="text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            Cron expression (5-field)
          </label>
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
              copied
                ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70"
                : "bg-zinc-50 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            }`}
          >
            {copied ? "Copied" : "Copy"}
          </button>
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
            const isActive = expression.trim() === preset.value;
            return (
              <button
                type="button"
                key={preset.label}
                onClick={() => setExpression(preset.value)}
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-2">
                  Schedule summary
                </h3>
                <p className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-zinc-50 leading-snug tracking-tight tabular-nums">
                  {description}
                </p>
                {descriptionEn && (
                  <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {descriptionEn}
                  </p>
                )}
              </div>
              <p className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                現在時刻を基準に解釈しています。Cloud Scheduler や crontab
                設定時はタイムゾーン（JST / UTC）にご注意ください。
              </p>
            </div>

            <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5">
              <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-3">
                Next runs
              </h3>
              <ol className="space-y-2">
                {nextRuns.map((run, idx) => (
                  <li
                    key={run}
                    className="flex items-center gap-3 text-sm tabular-nums text-zinc-700 dark:text-zinc-300"
                  >
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 shrink-0">
                      {idx + 1}
                    </span>
                    <span>{run}</span>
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
