import {
  formatAuthorizationError,
  formatSslDate,
  getSslStatus,
  getSslStatusColorClass,
  getSslStatusText,
  type SslResult,
} from "@/lib/ssl";
import type React from "react";
import { useState } from "react";

const SSL_API_ENDPOINT =
  import.meta.env.PUBLIC_SSL_API_URL || "/api/ssl-cert-checker";

export default function SslCertChecker() {
  const [domain, setDomain] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SslResult | null>(null);
  const [error, setError] = useState("");

  const checkSsl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domain) return;

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const separator = SSL_API_ENDPOINT.includes("?") ? "&" : "?";
      const res = await fetch(
        `${SSL_API_ENDPOINT}${separator}domain=${encodeURIComponent(domain)}`,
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

  const status = result
    ? getSslStatus(result.daysRemaining, result.authorized ?? true)
    : null;
  const statusText = status ? getSslStatusText(status) : null;
  const authErrorMessage = result
    ? formatAuthorizationError(result.authorizationError)
    : null;

  return (
    <>
      <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg overflow-hidden mb-8 p-6 sm:p-8">
        <form onSubmit={checkSsl} className="flex flex-col sm:flex-row gap-4">
          <div className="flex-grow">
            <label htmlFor="domain" className="sr-only">
              ドメイン
            </label>
            <input
              id="domain"
              type="text"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="example.com"
              className="block w-full text-lg px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-indigo-500 focus:border-indigo-500 dark:focus:ring-indigo-400 dark:focus:border-indigo-400"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className={`inline-flex justify-center items-center px-6 py-3 border border-transparent text-lg font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 dark:focus:ring-offset-gray-800 ${loading ? "opacity-75 cursor-not-allowed" : ""}`}
          >
            {loading ? (
              <>
                <svg
                  className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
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
                確認中...
              </>
            ) : (
              "チェック"
            )}
          </button>
        </form>
        {error && (
          <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 rounded-md border border-red-200 dark:border-red-800">
            {error}
          </div>
        )}
      </div>

      {result && status && statusText && (
        <div className="bg-white dark:bg-gray-800 shadow-lg rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
          <div className={`p-6 text-white ${getSslStatusColorClass(status)}`}>
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
              <div>
                <p className="text-sm font-medium opacity-80 uppercase tracking-wider">
                  Status
                </p>
                <p className="text-2xl sm:text-3xl font-bold">
                  {statusText.label} ({statusText.labelEn})
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-sm font-medium opacity-80">残り日数</p>
                <p className="text-4xl font-extrabold tabular-nums">
                  {result.daysRemaining}{" "}
                  <span className="text-lg font-normal">日</span>
                </p>
              </div>
            </div>
          </div>

          {result.authorized === false && authErrorMessage && (
            <div className="px-6 py-4 bg-amber-50 dark:bg-amber-900/30 border-b border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-sm">
              <p className="font-semibold">証明書検証エラー</p>
              <p className="mt-1 break-all">{authErrorMessage}</p>
            </div>
          )}

          <div className="p-6 space-y-6 bg-gray-50 dark:bg-gray-900">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-gray-800 p-4 rounded border border-gray-200 dark:border-gray-700">
                <span className="text-xs text-gray-500 dark:text-gray-400 uppercase block mb-1">
                  Common Name (CN)
                </span>
                <span className="text-lg font-mono font-medium text-gray-900 dark:text-white break-all">
                  {result.subject || "—"}
                </span>
              </div>
              <div className="bg-white dark:bg-gray-800 p-4 rounded border border-gray-200 dark:border-gray-700">
                <span className="text-xs text-gray-500 dark:text-gray-400 uppercase block mb-1">
                  Issuer (発行元)
                </span>
                <span className="text-lg font-medium text-gray-900 dark:text-white">
                  {result.issuer || "—"}
                </span>
              </div>
              <div className="bg-white dark:bg-gray-800 p-4 rounded border border-gray-200 dark:border-gray-700">
                <span className="text-xs text-gray-500 dark:text-gray-400 uppercase block mb-1">
                  有効開始日
                </span>
                <span className="text-gray-900 dark:text-white">
                  {formatSslDate(result.validFrom)}
                </span>
              </div>
              <div className="bg-white dark:bg-gray-800 p-4 rounded border border-gray-200 dark:border-gray-700">
                <span className="text-xs text-gray-500 dark:text-gray-400 uppercase block mb-1">
                  有効期限
                </span>
                <span
                  className={`font-bold ${result.daysRemaining < 30 ? "text-red-600 dark:text-red-400" : "text-gray-900 dark:text-white"}`}
                >
                  {formatSslDate(result.validTo)}
                </span>
              </div>
              <div className="bg-white dark:bg-gray-800 p-4 rounded border border-gray-200 dark:border-gray-700">
                <span className="text-xs text-gray-500 dark:text-gray-400 uppercase block mb-1">
                  TLS プロトコル
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded text-sm font-mono font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                  {result.protocol || "不明"}
                </span>
              </div>
              <div className="bg-white dark:bg-gray-800 p-4 rounded border border-gray-200 dark:border-gray-700">
                <span className="text-xs text-gray-500 dark:text-gray-400 uppercase block mb-1">
                  チェーン・ホスト名検証
                </span>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold ${
                      result.authorized !== false
                        ? "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300"
                        : "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300"
                    }`}
                  >
                    {result.authorized !== false
                      ? "チェーン信頼済み"
                      : "チェーン検証エラー"}
                  </span>
                  {result.hostnameMatch !== undefined && (
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold ${
                        result.hostnameMatch
                          ? "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300"
                          : "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300"
                      }`}
                    >
                      {result.hostnameMatch ? "ホスト名一致" : "ホスト名不一致"}
                    </span>
                  )}
                  {result.hasIntermediateCert !== undefined && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200">
                      {result.hasIntermediateCert
                        ? "中間証明書あり"
                        : "中間証明書なし"}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {result.subjectAltNames && result.subjectAltNames.length > 0 && (
              <div className="bg-white dark:bg-gray-800 p-4 rounded border border-gray-200 dark:border-gray-700">
                <span className="text-xs text-gray-500 dark:text-gray-400 uppercase block mb-2">
                  SANs (Subject Alternative Names) —{" "}
                  {result.subjectAltNames.length} 件
                </span>
                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                  {result.subjectAltNames.map((san) => (
                    <span
                      key={san}
                      className="inline-block px-2.5 py-1 text-xs font-mono rounded bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200 break-all"
                    >
                      {san}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {result.chain && result.chain.length > 0 && (
              <div className="bg-white dark:bg-gray-800 p-4 rounded border border-gray-200 dark:border-gray-700">
                <span className="text-xs text-gray-500 dark:text-gray-400 uppercase block mb-3">
                  証明書チェーン ({result.chain.length} 階層)
                </span>
                <ol className="space-y-2">
                  {result.chain.map((item, index) => (
                    <li
                      key={`${item.subject}-${index}`}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-sm p-2.5 rounded bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700"
                    >
                      <div className="min-w-0">
                        <span className="inline-block text-xs font-mono text-gray-500 dark:text-gray-400 mr-2">
                          #{index + 1}
                        </span>
                        <span className="font-mono font-medium text-gray-900 dark:text-white break-all">
                          {item.subject || "—"}
                        </span>
                        {item.isSelfSigned && (
                          <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                            自己署名 / Root
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 sm:text-right shrink-0">
                        発行元: {item.issuer || "—"}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
