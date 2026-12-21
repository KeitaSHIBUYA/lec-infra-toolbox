import {
  formatSslDate,
  getSslStatus,
  getSslStatusColorClass,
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

      {result && (
        <div className="bg-white dark:bg-gray-800 shadow-lg rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
          <div
            className={`p-6 text-white ${getSslStatusColorClass(getSslStatus(result.daysRemaining))}`}
          >
            <div className="flex justify-between items-center">
              <div>
                <p className="text-sm font-medium opacity-80 uppercase tracking-wider">
                  Status
                </p>
                <p className="text-3xl font-bold">
                  {result.daysRemaining > 0
                    ? "有効 (Valid)"
                    : "期限切れ (Expired)"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-medium opacity-80">残り日数</p>
                <p className="text-4xl font-extrabold tabular-nums">
                  {result.daysRemaining}{" "}
                  <span className="text-lg font-normal">日</span>
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-6 bg-gray-50 dark:bg-gray-900">
            <div className="bg-white dark:bg-gray-800 p-4 rounded border border-gray-200 dark:border-gray-700">
              <span className="text-xs text-gray-500 dark:text-gray-400 uppercase block mb-1">
                Common Name (CN)
              </span>
              <span className="text-lg font-mono font-medium text-gray-900 dark:text-white break-all">
                {result.subject}
              </span>
            </div>
            <div className="bg-white dark:bg-gray-800 p-4 rounded border border-gray-200 dark:border-gray-700">
              <span className="text-xs text-gray-500 dark:text-gray-400 uppercase block mb-1">
                Issuer (発行元)
              </span>
              <span className="text-lg font-medium text-gray-900 dark:text-white">
                {result.issuer}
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
          </div>
        </div>
      )}
    </>
  );
}
