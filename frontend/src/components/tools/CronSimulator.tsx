import { formatDateJa, parseCron } from "@/lib/cron";
import { useMemo, useState } from "react";

const PRESETS = [
  { label: "毎分", value: "* * * * *" },
  { label: "5分おき", value: "*/5 * * * *" },
  { label: "毎時0分", value: "0 * * * *" },
  { label: "毎日 09:00", value: "0 9 * * *" },
  { label: "平日 09:00", value: "0 9 * * 1-5" },
  { label: "毎月1日 12:00", value: "0 12 1 * *" },
] as const;

export default function CronSimulator() {
  const [expression, setExpression] = useState("0 9 * * *");

  const { description, nextRuns, error } = useMemo(() => {
    const result = parseCron(expression);

    if (result.error) {
      return {
        description: "",
        nextRuns: [] as string[],
        error: result.error,
      };
    }

    return {
      description: result.description || "",
      nextRuns: result.nextRuns?.map((date) => formatDateJa(date)) || [],
      error: "",
    };
  }, [expression]);

  return (
    <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg overflow-hidden mb-12 border border-gray-200 dark:border-gray-700">
      <div className="p-6 sm:p-10">
        <div className="mb-8">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Cron 式を入力
          </label>
          <input
            type="text"
            value={expression}
            onChange={(e) => setExpression(e.target.value)}
            className="block w-full text-2xl sm:text-3xl px-4 py-4 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 font-mono tracking-widest text-center shadow-inner bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            placeholder="* * * * *"
          />
          <div className="mt-2 text-xs text-gray-400 dark:text-gray-500 font-mono text-center flex justify-center gap-4 sm:gap-8">
            <span>分</span>
            <span>時</span>
            <span>日</span>
            <span>月</span>
            <span>曜</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 justify-center mb-10">
          {PRESETS.map((preset) => (
            <button
              type="button"
              key={preset.label}
              onClick={() => setExpression(preset.value)}
              className="px-3 py-1 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-full text-sm font-medium transition-colors border border-gray-200 dark:border-gray-600"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="bg-indigo-50 dark:bg-indigo-900/30 rounded-xl p-6 sm:p-8">
          {error ? (
            <div className="text-center text-red-500 dark:text-red-400 font-medium flex items-center justify-center">
              <svg
                className="w-5 h-5 mr-2"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              {error}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <h3 className="text-xs font-semibold text-indigo-500 dark:text-indigo-400 uppercase tracking-wider mb-2">
                  スケジュール解説
                </h3>
                <p className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white leading-tight">
                  {description}
                </p>
                <p className="mt-4 text-sm text-gray-600 dark:text-gray-400">
                  現在時刻で設定した場合の解釈です。
                  <br />
                  システム設定時はタイムゾーン（JST/UTC）にご注意ください。
                </p>
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-lg p-5 shadow-sm border border-indigo-100 dark:border-indigo-800">
                <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
                  直近の実行予定 (Next Runs)
                </h3>
                <ul className="space-y-2">
                  {nextRuns.map((run, idx) => (
                    <li
                      key={run}
                      className="flex items-center text-sm font-mono text-gray-700 dark:text-gray-300"
                    >
                      <span className="w-6 text-indigo-400 font-bold">
                        {idx + 1}.
                      </span>
                      {run}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
