// SLO / エラーバジェット & Multi-window Burn Rate 計算ユーティリティ

export const SLO_PRESETS = [99, 99.5, 99.9, 99.95, 99.99, 99.999] as const;

export const BUDGET_WINDOW_DAYS_OPTIONS = [7, 28, 30, 90] as const;
export type BudgetWindowDays = (typeof BUDGET_WINDOW_DAYS_OPTIONS)[number];

export interface DowntimePeriodRow {
  id: "daily" | "weekly" | "monthly28" | "monthly30" | "quarterly" | "yearly";
  label: string;
  days: number;
  allowedSeconds: number;
  formatted: string;
}

export type ErrorBudgetStatus = "healthy" | "warning" | "exhausted";

export interface RemainingBudgetSummary {
  windowDays: number;
  budgetSeconds: number;
  budgetMinutes: number;
  budgetFormatted: string;
  consumedMinutes: number;
  consumedSeconds: number;
  consumedFormatted: string;
  remainingSeconds: number;
  remainingMinutes: number;
  remainingFormatted: string;
  consumedPercent: number;
  remainingPercent: number;
  status: ErrorBudgetStatus;
}

export type BurnRateSeverity = "critical" | "high" | "warning";

export interface BurnRateAlertTier {
  id: BurnRateSeverity;
  label: string;
  action: "Page" | "Ticket";
  budgetConsumptionPercent: number;
  longWindow: string;
  longWindowSeconds: number;
  shortWindow: string;
  shortWindowSeconds: number;
  burnRate: number;
  triggerErrorRatePercent: number;
  timeToExhaustionHours: number;
  detectionTimeLabel: string;
}

export interface SloPlanSuccess {
  sloPercent: number;
  errorBudgetPercent: number;
  errorBudgetRatio: number;
  allowedErrorsPerMillion: number;
  downtimes: DowntimePeriodRow[];
  remainingBudget: RemainingBudgetSummary;
  burnRateTiers: BurnRateAlertTier[];
  error: null;
}

export interface SloPlanError {
  sloPercent: number;
  error: string;
}

export type SloPlanResult = SloPlanSuccess | SloPlanError;

export type SnippetFormat = "terraform" | "promql";

const PERIOD_DEFINITIONS: ReadonlyArray<{
  id: DowntimePeriodRow["id"];
  label: string;
  days: number;
}> = [
  { id: "daily", label: "日次（1 日）", days: 1 },
  { id: "weekly", label: "週次（7 日）", days: 7 },
  { id: "monthly28", label: "月次（28 日）", days: 28 },
  { id: "monthly30", label: "月次（30 日）", days: 30 },
  { id: "quarterly", label: "四半期（90 日）", days: 90 },
  { id: "yearly", label: "年次（365 日）", days: 365 },
];

// Google SRE Workbook Chapter 5 準拠（30 日ローリングウィンドウ基準）
const SRE_WORKBOOK_TIERS: ReadonlyArray<{
  id: BurnRateSeverity;
  label: string;
  action: "Page" | "Ticket";
  budgetConsumptionPercent: number;
  longWindow: string;
  longWindowSeconds: number;
  shortWindow: string;
  shortWindowSeconds: number;
  burnRate: number;
  detectionTimeLabel: string;
}> = [
  {
    id: "critical",
    label: "Page (Critical)",
    action: "Page",
    budgetConsumptionPercent: 2,
    longWindow: "1h",
    longWindowSeconds: 3600,
    shortWindow: "5m",
    shortWindowSeconds: 300,
    burnRate: 14.4,
    detectionTimeLabel: "約 5 分（1h / 5m）",
  },
  {
    id: "high",
    label: "Page (High)",
    action: "Page",
    budgetConsumptionPercent: 5,
    longWindow: "6h",
    longWindowSeconds: 21600,
    shortWindow: "30m",
    shortWindowSeconds: 1800,
    burnRate: 6,
    detectionTimeLabel: "約 30 分（6h / 30m）",
  },
  {
    id: "warning",
    label: "Ticket (Warning)",
    action: "Ticket",
    budgetConsumptionPercent: 10,
    longWindow: "3d",
    longWindowSeconds: 259200,
    shortWindow: "6h",
    shortWindowSeconds: 21600,
    burnRate: 1,
    detectionTimeLabel: "約 6 時間（3d / 6h）",
  },
];

/**
 * 秒数を日本語の「X 日 Y 時間 Z 分 W 秒」表記に整形
 */
export function formatDurationJa(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return "0 秒";
  }

  // 小数第 2 位で丸めて 60 秒繰り上がり等の端数ズレを防ぐ
  const rounded = Math.round(totalSeconds * 100) / 100;
  if (rounded < 1) {
    return `${rounded} 秒`;
  }

  const days = Math.floor(rounded / 86400);
  let rem = rounded - days * 86400;
  const hours = Math.floor(rem / 3600);
  rem -= hours * 3600;
  const minutes = Math.floor(rem / 60);
  const seconds = Math.round((rem - minutes * 60) * 100) / 100;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days} 日`);
  if (hours > 0) parts.push(`${hours} 時間`);
  if (minutes > 0) parts.push(`${minutes} 分`);
  if (seconds > 0 || parts.length === 0) {
    parts.push(`${seconds} 秒`);
  }

  return parts.join(" ");
}

/**
 * パーセンテージを余分な末尾ゼロなしで整形（例: 0.1%, 1.44%, 0.001%）
 */
export function formatPercentClean(value: number, maxDecimals: number = 4): string {
  if (!Number.isFinite(value)) return "0%";
  const fixed = Number(value.toFixed(maxDecimals));
  return `${fixed}%`;
}

/**
 * SLO・評価期間・発生済みダウンタイムから許容ダウンタイム、残バジェット、Burn Rate ティアを算出
 */
export function calculateSloPlan(
  sloPercent: number,
  windowDays: number = 30,
  consumedDowntimeMinutes: number = 0,
): SloPlanResult {
  if (!Number.isFinite(sloPercent) || sloPercent <= 0 || sloPercent >= 100) {
    return {
      sloPercent,
      error: "目標 SLO は 0 より大きく 100 未満の数値で入力してください（例: 99.9）",
    };
  }

  const safeWindowDays =
    Number.isFinite(windowDays) && windowDays > 0 ? windowDays : 30;
  const safeConsumedMin =
    Number.isFinite(consumedDowntimeMinutes) && consumedDowntimeMinutes >= 0
      ? consumedDowntimeMinutes
      : 0;

  // IEEE 754 の丸め誤差（例: 100 - 99.9 = 0.09999999999999432）を除去
  const errorBudgetPercent = Number((100 - sloPercent).toPrecision(12));
  const errorBudgetRatio = errorBudgetPercent / 100;
  const allowedErrorsPerMillion = Math.round(errorBudgetRatio * 1_000_000);

  const downtimes: DowntimePeriodRow[] = PERIOD_DEFINITIONS.map((p) => {
    const allowedSeconds = Number(
      (p.days * 86400 * errorBudgetRatio).toPrecision(12),
    );
    return {
      id: p.id,
      label: p.label,
      days: p.days,
      allowedSeconds,
      formatted: formatDurationJa(allowedSeconds),
    };
  });

  const budgetSeconds = Number(
    (safeWindowDays * 86400 * errorBudgetRatio).toPrecision(12),
  );
  const budgetMinutes = budgetSeconds / 60;
  const consumedSeconds = safeConsumedMin * 60;
  const remainingSeconds = Math.max(0, budgetSeconds - consumedSeconds);
  const remainingMinutes = remainingSeconds / 60;
  const consumedPercent =
    budgetSeconds > 0
      ? Math.round((consumedSeconds / budgetSeconds) * 1000) / 10
      : 100;
  const remainingPercent = Math.max(
    0,
    Math.round((100 - consumedPercent) * 10) / 10,
  );

  let status: ErrorBudgetStatus = "healthy";
  if (consumedPercent >= 100) {
    status = "exhausted";
  } else if (consumedPercent >= 50) {
    status = "warning";
  }

  const burnRateTiers: BurnRateAlertTier[] = SRE_WORKBOOK_TIERS.map((tier) => ({
    ...tier,
    triggerErrorRatePercent: Number(
      (tier.burnRate * errorBudgetPercent).toPrecision(10),
    ),
    timeToExhaustionHours: Math.round((720 / tier.burnRate) * 10) / 10,
  }));

  return {
    sloPercent,
    errorBudgetPercent,
    errorBudgetRatio,
    allowedErrorsPerMillion,
    downtimes,
    remainingBudget: {
      windowDays: safeWindowDays,
      budgetSeconds,
      budgetMinutes,
      budgetFormatted: formatDurationJa(budgetSeconds),
      consumedMinutes: safeConsumedMin,
      consumedSeconds,
      consumedFormatted: formatDurationJa(consumedSeconds),
      remainingSeconds,
      remainingMinutes,
      remainingFormatted: formatDurationJa(remainingSeconds),
      consumedPercent,
      remainingPercent,
      status,
    },
    burnRateTiers,
    error: null,
  };
}

/**
 * Google Cloud Monitoring 用 Terraform (google_monitoring_alert_policy) スニペットを生成
 */
export function generateTerraformSloSnippet(plan: SloPlanSuccess): string {
  const monthly30 = plan.downtimes.find((d) => d.id === "monthly30");
  const sloText = `${plan.sloPercent}%`;
  const budgetText = formatPercentClean(plan.errorBudgetPercent, 5);
  const downtimeText = monthly30 ? monthly30.formatted : "";

  const blocks = plan.burnRateTiers.map((tier) => {
    const resourceSuffix =
      tier.id === "critical"
        ? "critical_page"
        : tier.id === "high"
          ? "high_page"
          : "warning_ticket";
    const severity =
      tier.id === "critical"
        ? "CRITICAL"
        : tier.id === "high"
          ? "ERROR"
          : "WARNING";

    return `resource "google_monitoring_alert_policy" "slo_burn_rate_${resourceSuffix}" {
  display_name = "SLO ${sloText} ${tier.label} (Burn Rate ${tier.burnRate}x: ${tier.longWindow}/${tier.shortWindow})"
  combiner     = "AND"
  severity     = "${severity}"

  conditions {
    display_name = "Long window (${tier.longWindow}) burn rate > ${tier.burnRate}x"
    condition_threshold {
      filter          = "select_slo_burn_rate(\\"projects/\${var.project_id}/services/\${var.service_id}/serviceLevelObjectives/\${var.slo_id}\\", \\"${tier.longWindowSeconds}s\\")"
      comparison      = "COMPARISON_GT"
      threshold_value = ${tier.burnRate}
      duration        = "0s"
    }
  }

  conditions {
    display_name = "Short window (${tier.shortWindow}) burn rate > ${tier.burnRate}x"
    condition_threshold {
      filter          = "select_slo_burn_rate(\\"projects/\${var.project_id}/services/\${var.service_id}/serviceLevelObjectives/\${var.slo_id}\\", \\"${tier.shortWindowSeconds}s\\")"
      comparison      = "COMPARISON_GT"
      threshold_value = ${tier.burnRate}
      duration        = "0s"
    }
  }

  notification_channels = var.notification_channels
}`;
  });

  return `# Target SLO: ${sloText} (Error Budget: ${budgetText}, 30d allowed downtime: ${downtimeText})
# Multi-window Multi-burn-rate Alert Policies (Google SRE Workbook)

${blocks.join("\n\n")}`;
}

/**
 * Prometheus (PromQL) Alerting Rules YAML スニペットを生成
 */
export function generatePromqlSloSnippet(plan: SloPlanSuccess): string {
  const monthly30 = plan.downtimes.find((d) => d.id === "monthly30");
  const sloText = `${plan.sloPercent}%`;
  const budgetRatioStr = Number(plan.errorBudgetRatio.toPrecision(10)).toString();
  const downtimeText = monthly30 ? monthly30.formatted : "";

  const rules = plan.burnRateTiers.map((tier) => {
    const alertName =
      tier.id === "critical"
        ? "SLOBurnRateCritical"
        : tier.id === "high"
          ? "SLOBurnRateHigh"
          : "SLOBurnRateWarning";
    const severity =
      tier.id === "critical"
        ? "critical"
        : tier.id === "high"
          ? "page"
          : "ticket";
    const triggerRate = formatPercentClean(tier.triggerErrorRatePercent, 4);

    return `      - alert: ${alertName}
        expr: |
          (
            job:slo_errors_per_request:ratio_rate${tier.longWindow} > (${tier.burnRate} * ${budgetRatioStr})
            and
            job:slo_errors_per_request:ratio_rate${tier.shortWindow} > (${tier.burnRate} * ${budgetRatioStr})
          )
        labels:
          severity: ${severity}
          slo_target: "${sloText}"
        annotations:
          summary: "SLO ${sloText} ${tier.label} — Burn rate ${tier.burnRate}x (${tier.longWindow}/${tier.shortWindow})"
          description: "30 日エラーバジェットの ${tier.budgetConsumptionPercent}% を消費するペース（エラー率 > ${triggerRate}）で推移しています。"`;
  });

  return `# Target SLO: ${sloText} (Error Budget ratio: ${budgetRatioStr}, 30d allowed downtime: ${downtimeText})
groups:
  - name: slo-multi-window-burn-rate
    rules:
${rules.join("\n")}`;
}
