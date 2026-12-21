import {
  type CidrMode,
  calculateCidr,
  checkCidrOverlap,
  parseCidrInput,
  splitSubnet,
  subnetMaskToBinary,
} from "@/lib/cidr";
import { useMemo, useState } from "react";

const CIDR_PRESETS = [
  { label: "10.0.0.0/16", ip: "10.0.0.0", mask: 16 },
  { label: "10.128.0.0/20", ip: "10.128.0.0", mask: 20 },
  { label: "172.16.0.0/20", ip: "172.16.0.0", mask: 20 },
  { label: "192.168.1.0/24", ip: "192.168.1.0", mask: 24 },
  { label: "10.0.0.0/28", ip: "10.0.0.0", mask: 28 },
] as const;

const SPLIT_STEPS = [
  { delta: 1, label: "2 分割" },
  { delta: 2, label: "4 分割" },
  { delta: 3, label: "8 分割" },
  { delta: 4, label: "16 分割" },
] as const;

type UtilityTab = "overlap" | "split";

export default function CidrCalc() {
  const [ip, setIp] = useState("192.168.1.0");
  const [mask, setMask] = useState(24);
  const [mode, setMode] = useState<CidrMode>("standard");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<UtilityTab>("overlap");
  const [compareCidr, setCompareCidr] = useState("192.168.1.128/25");
  const [splitDelta, setSplitDelta] = useState(2);

  const result = useMemo(() => calculateCidr(ip, mask, mode), [ip, mask, mode]);
  const maskOptions = Array.from({ length: 33 }, (_, i) => i).reverse();

  const handleIpChange = (raw: string) => {
    const parsed = parseCidrInput(raw);
    if (parsed) {
      setIp(parsed.ip);
      setMask(parsed.cidr);
      return;
    }
    setIp(raw);
  };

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

  const currentCidrText = result ? result.cidrNotation : `${ip.trim()}/${mask}`;

  const overlapResult = useMemo(
    () => checkCidrOverlap(currentCidrText, compareCidr),
    [currentCidrText, compareCidr],
  );

  const targetSplitPrefix = Math.min(32, mask + splitDelta);
  const splitItems = useMemo(() => {
    if (!result || mask >= 32) return [];
    const effectivePrefix = Math.min(32, mask + splitDelta);
    if (effectivePrefix <= mask) return [];
    return splitSubnet(result.networkAddress, mask, effectivePrefix, mode);
  }, [result, mask, splitDelta, mode]);

  const overlapRelationLabel = (
    relation: "identical" | "a-contains-b" | "b-contains-a" | "disjoint",
  ): string => {
    switch (relation) {
      case "identical":
        return "2 つの CIDR は同一レンジです";
      case "a-contains-b":
        return "現在の CIDR が比較対象を包含しています";
      case "b-contains-a":
        return "比較対象の CIDR が現在の CIDR を包含しています";
      default:
        return "IP レンジは重複していません（VPC ピアリング・サブネット併存 OK）";
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        {/* 入力エリア */}
        <div className="p-5 sm:p-7 border-b border-zinc-200 dark:border-zinc-800">
          {/* モード切替 & CIDR コピー */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div
              role="group"
              aria-label="計算モード"
              className="inline-flex rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => setMode("standard")}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  mode === "standard"
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                }`}
              >
                標準 (RFC)
              </button>
              <button
                type="button"
                onClick={() => setMode("gcp")}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  mode === "gcp"
                    ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                }`}
              >
                GCP VPC（予約 4 IP 控除）
              </button>
            </div>

            {result && (
              <button
                type="button"
                onClick={() => handleCopy("cidr-top", result.cidrNotation)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border tabular-nums transition-colors ${
                  copiedKey === "cidr-top"
                    ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70"
                    : "bg-zinc-50 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
              >
                <span>
                  {copiedKey === "cidr-top"
                    ? "Copied"
                    : `Copy ${result.cidrNotation}`}
                </span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
            <div className="sm:col-span-8">
              <label
                htmlFor="cidr-ip"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2"
              >
                IPv4 address（10.0.0.0/16 形式の一括ペースト対応）
              </label>
              <input
                id="cidr-ip"
                type="text"
                value={ip}
                onChange={(e) => handleIpChange(e.target.value)}
                className="block w-full text-base sm:text-lg px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 tabular-nums transition-colors"
                placeholder="192.168.1.0 または 10.0.0.0/16"
              />
            </div>

            <div className="hidden sm:flex sm:col-span-1 items-center justify-center pb-2.5 text-xl text-zinc-300 dark:text-zinc-600 select-none">
              /
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="cidr-prefix"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2"
              >
                Prefix
              </label>
              <select
                id="cidr-prefix"
                value={mask}
                onChange={(e) => setMask(Number(e.target.value))}
                className="block w-full text-base sm:text-lg px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 tabular-nums transition-colors"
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
            <span className="text-xs text-zinc-400 dark:text-zinc-500 mr-1">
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
                  className={`px-2.5 py-1 rounded-md text-xs tabular-nums transition-colors border ${
                    isActive
                      ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70 font-medium"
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
              {result.gcpUnsupported && (
                <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 px-4 py-3 text-xs sm:text-sm text-amber-800 dark:text-amber-300">
                  GCP VPC サブネットは最小 <strong>/29</strong>（8 IP − 予約 4
                  IP = 利用可能 4 IP）以上が必要です。/{mask} は GCP VPC
                  サブネットとして作成できません。
                </div>
              )}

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
                  onCopy={() =>
                    handleCopy("broadcast", result.broadcastAddress)
                  }
                />
                <ResultCard
                  label="サブネットマスク"
                  value={result.subnetMask}
                  copied={copiedKey === "mask"}
                  onCopy={() => handleCopy("mask", result.subnetMask)}
                />
                <ResultCard
                  label={
                    mode === "gcp"
                      ? "利用可能ホスト数（GCP 予約 4 IP 控除済）"
                      : "利用可能ホスト数"
                  }
                  value={result.hostCount.toLocaleString()}
                  subText={`全 ${result.totalIps.toLocaleString()} IP 中、予約 ${result.reservedCount.toLocaleString()} IP`}
                  highlight
                  copied={copiedKey === "hosts"}
                  onCopy={() => handleCopy("hosts", String(result.hostCount))}
                />
              </div>

              <ResultCard
                label={
                  mode === "gcp"
                    ? "利用可能ホスト範囲（GCP VPC）"
                    : "利用可能ホスト範囲"
                }
                value={
                  result.gcpUnsupported
                    ? "利用可能ホストなし（/29 以上を指定）"
                    : `${result.hostRangeStart} 〜 ${result.hostRangeEnd}`
                }
                copied={copiedKey === "range"}
                onCopy={
                  result.gcpUnsupported
                    ? undefined
                    : () =>
                        handleCopy(
                          "range",
                          `${result.hostRangeStart} - ${result.hostRangeEnd}`,
                        )
                }
              />

              {/* GCP VPC 予約 4 IP 内訳 */}
              {mode === "gcp" &&
                !result.gcpUnsupported &&
                result.gcpGatewayAddress &&
                result.gcpReservedLastAddress && (
                  <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4">
                    <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2.5">
                      GCP VPC 予約 4 IP の内訳
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs tabular-nums">
                      <div className="rounded-md bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 px-3 py-2">
                        <span className="block text-zinc-500 dark:text-zinc-400">
                          1. Network
                        </span>
                        <span className="font-medium text-zinc-900 dark:text-zinc-100">
                          {result.networkAddress}
                        </span>
                      </div>
                      <div className="rounded-md bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 px-3 py-2">
                        <span className="block text-zinc-500 dark:text-zinc-400">
                          2. Default Gateway
                        </span>
                        <span className="font-medium text-zinc-900 dark:text-zinc-100">
                          {result.gcpGatewayAddress}
                        </span>
                      </div>
                      <div className="rounded-md bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 px-3 py-2">
                        <span className="block text-zinc-500 dark:text-zinc-400">
                          3. Second-to-last (予約)
                        </span>
                        <span className="font-medium text-zinc-900 dark:text-zinc-100">
                          {result.gcpReservedLastAddress}
                        </span>
                      </div>
                      <div className="rounded-md bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 px-3 py-2">
                        <span className="block text-zinc-500 dark:text-zinc-400">
                          4. Broadcast
                        </span>
                        <span className="font-medium text-zinc-900 dark:text-zinc-100">
                          {result.broadcastAddress}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

              <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    Binary netmask (Network / Host bits)
                  </span>
                  <span className="text-xs text-zinc-400 dark:text-zinc-500 tabular-nums">
                    {mask} / {32 - mask} bits
                  </span>
                </div>
                <div className="font-mono text-xs sm:text-sm tracking-wider break-all leading-relaxed tabular-nums">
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
              有効な IPv4 アドレスを入力してください（例: 192.168.1.0 または
              10.0.0.0/16）
            </div>
          )}
        </div>
      </div>

      {/* 拡張ユーティリティ: 重複チェック / サブネット分割 */}
      <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        <div className="px-5 pt-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-4">
          <button
            type="button"
            onClick={() => setActiveTab("overlap")}
            className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors ${
              activeTab === "overlap"
                ? "border-blue-600 dark:border-blue-400 text-blue-600 dark:text-blue-400"
                : "border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
            }`}
          >
            CIDR 重複チェック（Conflict）
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("split")}
            className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors ${
              activeTab === "split"
                ? "border-blue-600 dark:border-blue-400 text-blue-600 dark:text-blue-400"
                : "border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
            }`}
          >
            サブネット分割一覧
          </button>
        </div>

        <div className="p-5 sm:p-6">
          {activeTab === "overlap" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                    現在の CIDR (A)
                  </span>
                  <div className="px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-sm sm:text-base font-medium text-zinc-900 dark:text-zinc-100 tabular-nums">
                    {currentCidrText}
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="compare-cidr"
                    className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                  >
                    比較対象の CIDR (B)
                  </label>
                  <input
                    id="compare-cidr"
                    type="text"
                    value={compareCidr}
                    onChange={(e) => setCompareCidr(e.target.value)}
                    placeholder="例: 10.0.1.0/24"
                    className="block w-full text-sm sm:text-base px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 tabular-nums transition-colors"
                  />
                </div>
              </div>

              {overlapResult.valid ? (
                <div
                  className={`rounded-lg border p-4 ${
                    overlapResult.overlaps
                      ? "bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60"
                      : "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${
                        overlapResult.overlaps
                          ? "bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300"
                          : "bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {overlapResult.overlaps
                        ? "重複あり (Conflict)"
                        : "重複なし (OK)"}
                    </span>
                    <span
                      className={`text-xs sm:text-sm font-medium ${
                        overlapResult.overlaps
                          ? "text-rose-800 dark:text-rose-200"
                          : "text-emerald-800 dark:text-emerald-200"
                      }`}
                    >
                      {overlapRelationLabel(overlapResult.relation)}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                    <div>
                      A: {overlapResult.rangeA.networkAddress} 〜{" "}
                      {overlapResult.rangeA.broadcastAddress}
                    </div>
                    <div>
                      B: {overlapResult.rangeB.networkAddress} 〜{" "}
                      {overlapResult.rangeB.broadcastAddress}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                  {overlapResult.error}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {result ? (
                    <>
                      <strong>{result.cidrNotation}</strong> を{" "}
                      <strong>/{targetSplitPrefix}</strong> へ分割（
                      {mode === "gcp" ? "GCP VPC モード" : "標準モード"}）
                    </>
                  ) : (
                    "有効な IPv4 アドレスを入力してください"
                  )}
                </div>
                <div className="inline-flex rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 p-0.5 text-xs">
                  {SPLIT_STEPS.map((step) => {
                    const disabled = mask + step.delta > 32;
                    return (
                      <button
                        key={step.delta}
                        type="button"
                        disabled={disabled}
                        onClick={() => setSplitDelta(step.delta)}
                        className={`px-2.5 py-1 rounded font-medium transition-colors ${
                          splitDelta === step.delta && !disabled
                            ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs"
                            : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 disabled:opacity-40 disabled:pointer-events-none"
                        }`}
                      >
                        {step.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {splitItems.length > 0 ? (
                <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
                  <table className="min-w-full text-xs sm:text-sm tabular-nums">
                    <thead>
                      <tr className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400">
                        <th className="px-3 py-2 text-left font-semibold">#</th>
                        <th className="px-3 py-2 text-left font-semibold">
                          CIDR
                        </th>
                        <th className="px-3 py-2 text-left font-semibold">
                          利用可能ホスト範囲
                        </th>
                        <th className="px-3 py-2 text-right font-semibold">
                          ホスト数
                        </th>
                        <th className="px-3 py-2 text-right font-semibold">
                          Copy
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800 bg-white dark:bg-zinc-950/30">
                      {splitItems.map((item) => {
                        const copyId = `split-${item.index}`;
                        const isCopied = copiedKey === copyId;
                        return (
                          <tr key={item.cidrNotation}>
                            <td className="px-3 py-2 text-zinc-400 dark:text-zinc-500">
                              {item.index}
                            </td>
                            <td className="px-3 py-2 font-medium text-blue-600 dark:text-blue-400 whitespace-nowrap">
                              {item.cidrNotation}
                            </td>
                            <td className="px-3 py-2 text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                              {item.gcpUnsupported
                                ? "GCP 非対応 (/29 以上が必要)"
                                : `${item.hostRangeStart} 〜 ${item.hostRangeEnd}`}
                            </td>
                            <td className="px-3 py-2 text-right text-zinc-700 dark:text-zinc-300">
                              {item.hostCount.toLocaleString()}
                            </td>
                            <td className="px-3 py-2 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(copyId, item.cidrNotation)
                                }
                                className={`px-2 py-1 rounded text-xs font-medium border transition-colors ${
                                  isCopied
                                    ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70"
                                    : "bg-zinc-50 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                }`}
                              >
                                {isCopied ? "Copied" : "Copy"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                  現在のプレフィックス（/{mask}）はこれ以上分割できません。
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const ResultCard = ({
  label,
  value,
  subText,
  highlight = false,
  copied = false,
  onCopy,
}: {
  label: string;
  value: string;
  subText?: string;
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
        className={`mt-0.5 block tabular-nums break-all ${
          highlight
            ? "text-lg font-bold text-blue-600 dark:text-blue-400"
            : "text-sm sm:text-base font-medium text-zinc-950 dark:text-zinc-50"
        }`}
      >
        {value}
      </span>
      {subText && (
        <span className="mt-0.5 block text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
          {subText}
        </span>
      )}
    </div>
    {onCopy && (
      <button
        type="button"
        onClick={onCopy}
        aria-label={`${label}をコピー`}
        className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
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
