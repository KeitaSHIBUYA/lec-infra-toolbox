/**
 * SSL 証明書チェッカーのロジック
 */

/**
 * 証明書チェーンの各エントリを表すインターフェース
 */
export interface CertificateChainItem {
  subject: string;
  issuer: string;
  validTo: string;
  isSelfSigned: boolean;
}

/**
 * SSL 証明書の結果を表すインターフェース
 */
export interface SslResult {
  subject: string;
  issuer: string;
  validFrom: string;
  validTo: string;
  daysRemaining: number;
  isValid?: boolean;
  authorized?: boolean;
  authorizationError?: string | null;
  hostnameMatch?: boolean;
  subjectAltNames?: string[];
  protocol?: string | null;
  chain?: CertificateChainItem[];
  hasIntermediateCert?: boolean;
}

export type SslStatus = "valid" | "warning" | "untrusted" | "expired";
export type SslTimeZone = "Asia/Tokyo" | "UTC";

/**
 * URL やポート付き入力からホスト名のみを抽出する
 * 例: "https://toolbox.lec-infra.com/cron-simulator?x=1" -> "toolbox.lec-infra.com"
 */
export function normalizeDomainInput(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";

  const withoutScheme = trimmed.replace(/^https?:\/\//i, "");
  const withoutPath = withoutScheme.split(/[/?#]/)[0] ?? "";
  return withoutPath.replace(/:\d+$/, "").trim();
}

/**
 * ISO 8601 形式の日付文字列をタイムゾーン明記付きの日本語フォーマットに変換する
 * @param isoString - ISO 8601 形式の日付文字列
 * @param timeZone - 表示タイムゾーン（デフォルト: Asia/Tokyo）
 * @returns 日本語フォーマットの日付文字列（例: 2025年1月12日 18:30 JST）
 */
export function formatSslDate(
  isoString: string,
  timeZone: SslTimeZone = "Asia/Tokyo",
): string {
  const formatted = new Date(isoString).toLocaleDateString("ja-JP", {
    timeZone,
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const tzSuffix = timeZone === "UTC" ? "UTC" : "JST";
  return `${formatted} ${tzSuffix}`;
}

/**
 * 検査結果を Slack / チケット共有向けの Markdown テキストへ整形する
 */
export function formatSslReportMarkdown(
  domain: string,
  result: SslResult,
): string {
  const status = getSslStatus(result.daysRemaining, result.authorized ?? true);
  const statusText = getSslStatusText(status);
  const lines = [
    `### SSL 証明書チェック結果: ${domain}`,
    `- ステータス: ${statusText.label} (${statusText.labelEn})`,
    `- 残り日数: ${result.daysRemaining} 日`,
    `- Common Name (CN): ${result.subject || "—"}`,
    `- 発行元 (Issuer): ${result.issuer || "—"}`,
    `- 有効開始日: ${formatSslDate(result.validFrom, "Asia/Tokyo")} / ${formatSslDate(result.validFrom, "UTC")}`,
    `- 有効期限: ${formatSslDate(result.validTo, "Asia/Tokyo")} / ${formatSslDate(result.validTo, "UTC")}`,
  ];

  if (result.protocol) {
    lines.push(`- TLS プロトコル: ${result.protocol}`);
  }
  lines.push(
    `- チェーン検証: ${result.authorized !== false ? "信頼済み" : "検証エラー"}`,
  );
  if (result.hostnameMatch !== undefined) {
    lines.push(`- ホスト名一致: ${result.hostnameMatch ? "一致" : "不一致"}`);
  }

  return lines.join("\n");
}

/**
 * SSL 証明書の有効期限までの残り日数を計算する
 * @param validTo - 有効期限の ISO 8601 形式の日付文字列
 * @param now - 現在日時（デフォルトは現在時刻）
 * @returns 残り日数（整数、期限切れの場合は負の値）
 */
export function calculateDaysRemaining(
  validTo: string,
  now: Date = new Date(),
): number {
  const expiryDate = new Date(validTo);
  const diffMs = expiryDate.getTime() - now.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * SSL 証明書のステータスを判定する
 * @param daysRemaining - 残り日数
 * @param authorized - 証明書チェーン・ホスト名検証に通過したか（デフォルト true）
 * @returns ステータス（'valid' | 'warning' | 'untrusted' | 'expired'）
 */
export function getSslStatus(
  daysRemaining: number,
  authorized = true,
): SslStatus {
  if (daysRemaining <= 0) {
    return "expired";
  }
  if (!authorized) {
    return "untrusted";
  }
  if (daysRemaining <= 30) {
    return "warning";
  }
  return "valid";
}

/**
 * SSL 証明書のステータスに対応する表示テキストを取得する
 * @param status - ステータス
 * @returns 表示テキスト
 */
export function getSslStatusText(status: SslStatus): {
  label: string;
  labelEn: string;
} {
  switch (status) {
    case "valid":
      return { label: "有効", labelEn: "Valid" };
    case "warning":
      return {
        label: "有効（まもなく期限切れ）",
        labelEn: "Valid (Expiring Soon)",
      };
    case "untrusted":
      return {
        label: "警告（信頼されない証明書）",
        labelEn: "Untrusted / Invalid",
      };
    case "expired":
      return { label: "期限切れ", labelEn: "Expired" };
  }
}

/**
 * SSL 証明書のステータスに対応する背景色クラスを取得する
 * @param status - ステータス
 * @returns Tailwind CSS のクラス名
 */
export function getSslStatusColorClass(status: SslStatus): string {
  switch (status) {
    case "valid":
      return "bg-green-600";
    case "warning":
      return "bg-yellow-500";
    case "untrusted":
      return "bg-amber-600";
    case "expired":
      return "bg-red-600";
  }
}

/**
 * Node.js TLS 検証エラーコードをわかりやすい日本語メッセージへ変換する
 */
export function formatAuthorizationError(
  error?: string | null,
): string | null {
  if (!error) return null;

  if (
    error.includes("DEPTH_ZERO_SELF_SIGNED_CERT") ||
    error.includes("SELF_SIGNED_CERT_IN_CHAIN")
  ) {
    return `自己署名証明書が検出されました (${error})`;
  }
  if (
    error.includes("ERR_TLS_CERT_ALTNAME_INVALID") ||
    error.includes("Hostname/IP does not match")
  ) {
    return `ホスト名が証明書の CN / SANs と一致しません (${error})`;
  }
  if (
    error.includes("UNABLE_TO_VERIFY_LEAF_SIGNATURE") ||
    error.includes("UNABLE_TO_GET_ISSUER_CERT_LOCALLY")
  ) {
    return `中間証明書またはルート CA を検証できません (${error})`;
  }
  if (error.includes("CERT_HAS_EXPIRED")) {
    return `証明書の有効期限が切れています (${error})`;
  }
  if (error.includes("CERT_NOT_YET_VALID")) {
    return `証明書の有効開始日時前です (${error})`;
  }
  return `証明書の検証に失敗しました (${error})`;
}
