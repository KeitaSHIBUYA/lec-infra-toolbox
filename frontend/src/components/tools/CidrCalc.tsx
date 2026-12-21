import { calculateCidr, subnetMaskToBinary } from "@/lib/cidr";
import { useMemo, useState } from "react";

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

  return (
    <div className="bg-white dark:bg-gray-800 shadow-lg rounded-lg overflow-hidden mb-12">
      <div className="p-6 sm:p-8 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-12 items-end">
          <div className="sm:col-span-8">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              IP アドレス
            </label>
            <input
              type="text"
              value={ip}
              onChange={(e) => setIp(e.target.value)}
              className="block w-full text-lg px-4 py-3 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md focus:ring-indigo-500 focus:border-indigo-500 font-mono"
              placeholder="192.168.0.1"
            />
          </div>

          <div className="hidden sm:block sm:col-span-1 text-center text-2xl text-gray-400 dark:text-gray-500 pb-3">
            /
          </div>

          <div className="sm:col-span-3">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              CIDR
            </label>
            <select
              value={mask}
              onChange={(e) => setMask(Number(e.target.value))}
              className="block w-full text-lg px-4 py-3 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md focus:ring-indigo-500 focus:border-indigo-500 font-mono"
            >
              {maskOptions.map((m) => (
                <option key={m} value={m}>
                  /{m}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-gray-50 dark:bg-gray-900 p-6 sm:p-8">
        {result ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <ResultRow
                label="先頭 IP (Network)"
                value={result.networkAddress}
                copied={copiedKey === "network"}
                onCopy={() => handleCopy("network", result.networkAddress)}
              />
              <ResultRow
                label="末尾 IP (Broadcast)"
                value={result.broadcastAddress}
                copied={copiedKey === "broadcast"}
                onCopy={() => handleCopy("broadcast", result.broadcastAddress)}
              />
              <ResultRow
                label="サブネットマスク"
                value={result.subnetMask}
                copied={copiedKey === "mask"}
                onCopy={() => handleCopy("mask", result.subnetMask)}
              />
            </div>

            <div className="space-y-4">
              <ResultRow
                label="利用可能ホスト範囲"
                value={`${result.hostRangeStart} 〜 ${result.hostRangeEnd}`}
              />
              <ResultRow
                label="ホスト数"
                value={result.hostCount.toLocaleString()}
                highlight
              />
              <div className="bg-white dark:bg-gray-800 p-3 rounded border border-gray-200 dark:border-gray-700">
                <span className="text-xs text-gray-500 dark:text-gray-400 block mb-1">
                  Binary Netmask
                </span>
                <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400 break-all">
                  {subnetMaskToBinary(result.subnetMask)}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center text-gray-400 dark:text-gray-500 py-8">
            有効な IP アドレスを入力してください...
          </div>
        )}
      </div>
    </div>
  );
}

const ResultRow = ({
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
  <div className="flex justify-between items-center gap-2 bg-white dark:bg-gray-800 p-3 rounded border border-gray-200 dark:border-gray-700">
    <span className="text-sm text-gray-500 dark:text-gray-400">{label}</span>
    <div className="flex items-center gap-2">
      <span
        className={`font-mono font-medium ${highlight ? "text-indigo-600 dark:text-indigo-400 text-lg" : "text-gray-900 dark:text-white"}`}
      >
        {value}
      </span>
      {onCopy && (
        <button
          type="button"
          onClick={onCopy}
          className="text-xs px-2 py-1 rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
        >
          {copied ? "Copied!" : "Copy"}
        </button>
      )}
    </div>
  </div>
);
