import { calculateCidr, subnetMaskToBinary } from "@/lib/cidr";
import { useMemo, useState } from "react";

const CIDR_PRESETS = [
  { label: "10.0.0.0/16", ip: "10.0.0.0", mask: 16 },
  { label: "10.128.0.0/20", ip: "10.128.0.0", mask: 20 },
  { label: "172.16.0.0/20", ip: "172.16.0.0", mask: 20 },
  { label: "192.168.1.0/24", ip: "192.168.1.0", mask: 24 },
  { label: "10.0.0.0/28", ip: "10.0.0.0", mask: 28 },
] as const;

export default function CidrCalc() {
  const [ip, setIp] = useState("192.168.1.0");
  const [mask, setMask] = useState(24);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const result = useMemo(() => calculateCidr(ip, mask), [ip, mask]);
  const maskOptions = Array.from({ length: 33 }, (_, i) => i).reverse();

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  const binaryMask = result ? subnetMaskToBinary(result.subnetMask) : "";

  return (
    <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
      {/* 入力エリア */}
      <div className="p-5 sm:p-7 border-b border-zinc-200 dark:border-zinc-800">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
          <div className="sm:col-span-8">
            <label
              htmlFor="cidr-ip"
              className="block text-xs font-mono font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2"
            >
              IPv4 Address
            </label>
            <input
              id="cidr-ip"
              type="text"
              value={ip}
              onChange={(e) => setIp(e.target.value)}
              className="block w-full text-base sm:text-lg px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 font-mono tabular-nums transition-colors"
              placeholder="192.168.1.0"
            />
          </div>

          <div className="hidden sm:flex sm:col-span-1 items-center justify-center pb-2.5 text-xl font-mono text-zinc-300 dark:text-zinc-600 select-none">
            /
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="cidr-prefix"
              className="block text-xs font-mono font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2"
            >
              Prefix
            </label>
            <select
              id="cidr-prefix"
              value={mask}
              onChange={(e) => setMask(Number(e.target.value))}
              className="block w-full text-base sm:text-lg px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 font-mono tabular-nums transition-colors"
            >
              {maskOptions.map((m) => (
                <option key={m} value={m}>
                  /{m}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* クイックプリセット */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 mr-1">
            Presets:
          </span>
          {CIDR_PRESETS.map((preset) => {
            const isActive = ip === preset.ip && mask === preset.mask;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setIp(preset.ip);
                  setMask(preset.mask);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors border ${
                  isActive
                    ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70"
                    : "bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-200"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 計算結果 */}
      <div className="bg-zinc-50/70 dark:bg-zinc-950/50 p-5 sm:p-7">
        {result ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <ResultCard
                label="先頭 IP (Network)"
                value={result.networkAddress}
                copied={copiedKey === "network"}
                onCopy={() => handleCopy("network", result.networkAddress)}
              />
              <ResultCard
                label="末尾 IP (Broadcast)"
                value={result.broadcastAddress}
                copied={copiedKey === "broadcast"}
                onCopy={() => handleCopy("broadcast", result.broadcastAddress)}
              />
              <ResultCard
                label="サブネットマスク"
                value={result.subnetMask}
                copied={copiedKey === "mask"}
                onCopy={() => handleCopy("mask", result.subnetMask)}
              />
              <ResultCard
                label="ホスト数"
                value={result.hostCount.toLocaleString()}
                highlight
                copied={copiedKey === "hosts"}
                onCopy={() => handleCopy("hosts", String(result.hostCount))}
              />
            </div>

            <ResultCard
              label="利用可能ホスト範囲"
              value={`${result.hostRangeStart} 〜 ${result.hostRangeEnd}`}
              copied={copiedKey === "range"}
              onCopy={() =>
                handleCopy(
                  "range",
                  `${result.hostRangeStart} - ${result.hostRangeEnd}`,
                )
              }
            />

            <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                  Binary Netmask (Network / Host Bits)
                </span>
                <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 tabular-nums">
                  {mask} / {32 - mask} bits
                </span>
              </div>
              <div className="font-mono text-xs sm:text-sm tracking-wider break-all leading-relaxed">
                {binaryMask.split("").map((char, idx) => {
                  if (char === ".") {
                    return (
                      <span
                        key={idx}
                        className="text-zinc-300 dark:text-zinc-600 mx-0.5"
                      >
                        .
                      </span>
                    );
                  }
                  return (
                    <span
                      key={idx}
                      className={
                        char === "1"
                          ? "text-blue-600 dark:text-blue-400 font-semibold"
                          : "text-zinc-400 dark:text-zinc-600"
                      }
                    >
                      {char}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center py-10 text-sm text-zinc-500 dark:text-zinc-400">
            有効な IPv4 アドレスを入力してください（例: 192.168.1.0）
          </div>
        )}
      </div>
    </div>
  );
}

const ResultCard = ({
  label,
  value,
  highlight = false,
  copied = false,
  onCopy,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  copied?: boolean;
  onCopy?: () => void;
}) => (
  <div className="flex items-center justify-between gap-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-4 py-3">
    <div className="min-w-0">
      <span className="block text-xs text-zinc-500 dark:text-zinc-400">
        {label}
      </span>
      <span
        className={`mt-0.5 block font-mono tabular-nums break-all ${
          highlight
            ? "text-lg font-bold text-blue-600 dark:text-blue-400"
            : "text-sm sm:text-base font-medium text-zinc-950 dark:text-zinc-50"
        }`}
      >
        {value}
      </span>
    </div>
    {onCopy && (
      <button
        type="button"
        onClick={onCopy}
        aria-label={`${label}をコピー`}
        className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-mono border transition-colors ${
          copied
            ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70"
            : "bg-zinc-50 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
        }`}
      >
        {copied ? (
          <>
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
                d="m5 13 4 4L19 7"
              />
            </svg>
            <span>Copied</span>
          </>
        ) : (
          <>
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.75}
              aria-hidden="true"
            >
              <rect x="9" y="9" width="11" height="11" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
            <span>Copy</span>
          </>
        )}
      </button>
    )}
  </div>
);
