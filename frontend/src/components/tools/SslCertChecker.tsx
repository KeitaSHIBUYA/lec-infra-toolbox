import {
  formatAuthorizationError,
  formatSslDate,
  formatSslReportMarkdown,
  getSslStatus,
  getSslStatusText,
  normalizeDomainInput,
  type SslResult,
  type SslStatus,
} from "@/lib/ssl";
import type React from "react";
import { useState } from "react";

const SSL_API_ENDPOINT =
  import.meta.env.PUBLIC_SSL_API_URL || "/api/ssl-cert-checker";

const SAMPLE_DOMAINS = [
  "toolbox.lec-infra.com",
  "cloud.google.com",
  "github.com",
] as const;

const STATUS_STYLES: Record<
  SslStatus,
  { accent: string; badge: string; dot: string; days: string }
> = {
  valid: {
    accent: "border-l-emerald-500",
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
    dot: "bg-emerald-500",
    days: "text-emerald-600 dark:text-emerald-400",
  },
  warning: {
    accent: "border-l-amber-500",
    badge:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70",
    dot: "bg-amber-500",
    days: "text-amber-600 dark:text-amber-400",
  },
  untrusted: {
    accent: "border-l-orange-500",
    badge:
      "bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/70",
    dot: "bg-orange-500",
    days: "text-orange-600 dark:text-orange-400",
  },
  expired: {
    accent: "border-l-rose-500",
    badge:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70",
    dot: "bg-rose-500",
    days: "text-rose-600 dark:text-rose-400",
  },
};

export default function SslCertChecker() {
  const [domain, setDomain] = useState("");
  const [checkedDomain, setCheckedDomain] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SslResult | null>(null);
  const [error, setError] = useState("");
  const [copiedReport, setCopiedReport] = useState(false);

  const runCheck = async (target: string) => {
    const cleaned = normalizeDomainInput(target);
    if (!cleaned) return;

    setDomain(cleaned);
    setCheckedDomain(cleaned);
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const separator = SSL_API_ENDPOINT.includes("?") ? "&" : "?";
      const res = await fetch(
        `${SSL_API_ENDPOINT}${separator}domain=${encodeURIComponent(cleaned)}`,
      );
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to check SSL");
      }
      setResult(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const checkSsl = async (e: React.FormEvent) => {
    e.preventDefault();
    await runCheck(domain);
  };

  const handleDomainChange = (raw: string) => {
    if (/^https?:\/\//i.test(raw.trim())) {
      setDomain(normalizeDomainInput(raw));
      return;
    }
    setDomain(raw);
  };

  const handleCopyReport = async () => {
    if (!result) return;
    try {
      const markdown = formatSslReportMarkdown(
        checkedDomain || domain.trim(),
        result,
      );
      await navigator.clipboard.writeText(markdown);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const status = result
    ? getSslStatus(result.daysRemaining, result.authorized ?? true)
    : null;
  const statusText = status ? getSslStatusText(status) : null;
  const statusStyle = status ? STATUS_STYLES[status] : null;
  const authErrorMessage = result
    ? formatAuthorizationError(result.authorizationError)
    : null;

  return (
    <div className="space-y-6">
      {/* 検索フォーム */}
      <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 p-5 sm:p-7">
        <form onSubmit={checkSsl} className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 flex items-center rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 transition-colors overflow-hidden">
            <span className="pl-3.5 pr-1.5 text-sm text-zinc-400 dark:text-zinc-500 select-none">
              https://
            </span>
            <label htmlFor="domain" className="sr-only">
              ドメイン
            </label>
            <input
              id="domain"
              type="text"
              value={domain}
              onChange={(e) => handleDomainChange(e.target.value)}
              placeholder="example.com（URL ペースト可）"
              className="block w-full py-2.5 pr-3.5 text-base bg-transparent text-zinc-950 dark:text-zinc-50 placeholder-zinc-400 dark:placeholder-zinc-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !domain.trim()}
            className="inline-flex justify-center items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 dark:focus:ring-offset-zinc-950 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
          >
            {loading ? (
              <>
                <svg
                  className="animate-spin h-4 w-4 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                <span>確認中...</span>
              </>
            ) : (
              <span>証明書をチェック</span>
            )}
          </button>
        </form>

        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-zinc-400 dark:text-zinc-500 mr-1">
            Try:
          </span>
          {SAMPLE_DOMAINS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setDomain(sample);
                runCheck(sample);
              }}
              className="px-2.5 py-1 rounded-md text-xs bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-zinc-200/80 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors"
            >
              {sample}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 text-sm">
            {error}
          </div>
        )}
      </div>

      {/* 検査結果 */}
      {result && status && statusText && statusStyle && (
        <div className="rounded-xl bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          {/* ステータスヘッダー */}
          <div
            className={`p-5 sm:p-6 border-b border-zinc-200 dark:border-zinc-800 border-l-4 ${statusStyle.accent}`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusStyle.badge}`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`}
                      aria-hidden="true"
                    />
                    {statusText.labelEn}
                  </span>
                  {result.protocol && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 tabular-nums">
                      {result.protocol}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyReport}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium border transition-colors ${
                      copiedReport
                        ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70"
                        : "bg-zinc-50 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {copiedReport ? "Copied report" : "Copy report"}
                  </button>
                </div>
                <p className="mt-2 text-xl sm:text-2xl font-bold text-zinc-950 dark:text-zinc-50">
                  {statusText.label}
                </p>
              </div>

              <div className="sm:text-right">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Days remaining
                </p>
                <p
                  className={`mt-0.5 text-3xl sm:text-4xl font-bold tabular-nums ${statusStyle.days}`}
                >
                  {result.daysRemaining}
                  <span className="ml-1 text-sm font-normal text-zinc-500 dark:text-zinc-400">
                    日
                  </span>
                </p>
              </div>
            </div>
          </div>

          {result.authorized === false && authErrorMessage && (
            <div className="px-5 sm:px-6 py-4 bg-amber-50/80 dark:bg-amber-950/30 border-b border-amber-200/80 dark:border-amber-900/50 text-amber-900 dark:text-amber-200 text-sm">
              <p className="font-semibold">証明書検証エラー</p>
              <p className="mt-1 text-xs break-all opacity-90">
                {authErrorMessage}
              </p>
            </div>
          )}

          {/* 詳細グリッド */}
          <div className="p-5 sm:p-6 space-y-5 bg-zinc-50/70 dark:bg-zinc-950/50">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <DetailBox
                label="Common name (CN)"
                value={result.subject || "—"}
              />
              <DetailBox label="Issuer (発行元)" value={result.issuer || "—"} />
              <DetailBox
                label="有効開始日"
                value={formatSslDate(result.validFrom, "Asia/Tokyo")}
                subValue={formatSslDate(result.validFrom, "UTC")}
                tabular
              />
              <DetailBox
                label="有効期限"
                value={formatSslDate(result.validTo, "Asia/Tokyo")}
                subValue={formatSslDate(result.validTo, "UTC")}
                tabular
                danger={result.daysRemaining < 30}
              />
            </div>

            {/* 検証バッジ */}
            <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4">
              <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 block mb-2.5">
                Verification checks
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <CheckBadge
                  ok={result.authorized !== false}
                  label={
                    result.authorized !== false
                      ? "チェーン信頼済み"
                      : "チェーン検証エラー"
                  }
                />
                {result.hostnameMatch !== undefined && (
                  <CheckBadge
                    ok={result.hostnameMatch}
                    label={
                      result.hostnameMatch ? "ホスト名一致" : "ホスト名不一致"
                    }
                  />
                )}
                {result.hasIntermediateCert !== undefined && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200/70 dark:border-zinc-700/60">
                    {result.hasIntermediateCert
                      ? "中間証明書あり"
                      : "中間証明書なし"}
                  </span>
                )}
              </div>
            </div>

            {/* SANs */}
            {result.subjectAltNames && result.subjectAltNames.length > 0 && (
              <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    Subject alternative names (SANs)
                  </span>
                  <span className="text-xs text-zinc-400 dark:text-zinc-500 tabular-nums">
                    {result.subjectAltNames.length} entries
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                  {result.subjectAltNames.map((san) => (
                    <span
                      key={san}
                      className="inline-block px-2 py-0.5 text-xs rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-zinc-200/70 dark:border-zinc-700/60 break-all"
                    >
                      {san}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* 証明書チェーン */}
            {result.chain && result.chain.length > 0 && (
              <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    Certificate chain
                  </span>
                  <span className="text-xs text-zinc-400 dark:text-zinc-500 tabular-nums">
                    {result.chain.length} depth
                  </span>
                </div>
                <ol className="space-y-2">
                  {result.chain.map((item, index) => (
                    <li
                      key={`${item.subject}-${index}`}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-sm p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800"
                    >
                      <div className="min-w-0 flex items-center flex-wrap gap-2">
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded text-xs font-medium bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 shrink-0 tabular-nums">
                          {index + 1}
                        </span>
                        <span className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 break-all">
                          {item.subject || "—"}
                        </span>
                        {item.isSelfSigned && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            自己署名 / Root
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 sm:text-right shrink-0 pl-7 sm:pl-0">
                        by {item.issuer || "—"}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const DetailBox = ({
  label,
  value,
  subValue,
  tabular = false,
  danger = false,
}: {
  label: string;
  value: string;
  subValue?: string;
  tabular?: boolean;
  danger?: boolean;
}) => (
  <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3.5">
    <span className="text-xs text-zinc-500 dark:text-zinc-400 block mb-1">
      {label}
    </span>
    <span
      className={`text-sm sm:text-base font-medium break-all block ${tabular ? "tabular-nums" : ""} ${
        danger
          ? "text-rose-600 dark:text-rose-400 font-semibold"
          : "text-zinc-950 dark:text-zinc-50"
      }`}
    >
      {value}
    </span>
    {subValue && (
      <span
        className={`mt-0.5 text-xs text-zinc-400 dark:text-zinc-500 block ${tabular ? "tabular-nums" : ""}`}
      >
        {subValue}
      </span>
    )}
  </div>
);

const CheckBadge = ({ ok, label }: { ok: boolean; label: string }) => (
  <span
    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border ${
      ok
        ? "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70"
        : "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70"
    }`}
  >
    <span
      className={`w-1.5 h-1.5 rounded-full ${ok ? "bg-emerald-500" : "bg-rose-500"}`}
      aria-hidden="true"
    />
    {label}
  </span>
);
