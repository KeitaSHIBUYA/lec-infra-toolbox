// GCP コスト計算ユーティリティ

// --- 定数定義 (東京リージョン: asia-northeast1 近似値) ---
export const USD_JPY = 150; // デフォルト為替レート（1 USD = 150 JPY）
export const HOURS_PER_MONTH = 730;

export const PRICING = {
  cloudRun: {
    cpu: 0.000024, // USD per vCPU-second
    memory: 0.0000025, // USD per GB-second
    request: 0.4, // USD per million requests
    freeTier: {
      cpuSeconds: 180000,
      memorySeconds: 360000, // GB-seconds
      requests: 2000000,
    },
  },
  cloudSql: {
    // Enterprise edition, Single zone (asia-northeast1 approx)
    micro: 0.013, // db-f1-micro (shared vCPU / 0.6 GB)
    small: 0.026, // db-g1-small (shared vCPU / 1.7 GB)
    medium: 0.052, // db-custom-1-3840 相当 (legacy key互換)
    "custom-1-3840": 0.068, // db-custom-1-3840 (1 vCPU / 3.75 GB)
    "custom-2-7680": 0.136, // db-custom-2-7680 (2 vCPU / 7.5 GB)
    "custom-4-15360": 0.272, // db-custom-4-15360 (4 vCPU / 15 GB)
    storage: 0.17, // SSD USD per GB/month (Single zone; HA は 2 倍)
    backup: 0.08, // 自動バックアップ USD per GB/month
  },
  network: {
    cloudNatGatewayPerHour: 0.044, // USD/hour (最大 32 VM 枠)
    cloudNatDataPerGb: 0.045, // USD/GB
    lbBaseRulesPerHour: 0.025, // 最初の 5 フォワーディングルールまで USD/hour
    lbExtraRulePerHour: 0.01, // 6 ルール目以降 USD/hour/rule
    lbDataPerGb: 0.008, // LB 処理データ量 USD/GB
    egressFreeGb: 1, // 無料枠 (Premium Tier)
    egressPerGb: 0.12, // Internet Egress USD/GB (asia-northeast1 近似)
  },
} as const;

export type SqlInstanceType =
  | "micro"
  | "small"
  | "medium"
  | "custom-1-3840"
  | "custom-2-7680"
  | "custom-4-15360";

export interface CloudRunParams {
  cpu: number; // vCPU 数
  memory: number; // GB
  requests: number; // 月間リクエスト数
  duration: number; // ミリ秒/リクエスト
}

export interface CloudSqlParams {
  enabled: boolean;
  type: SqlInstanceType;
  storageGb: number;
  ha?: boolean; // 高可用性（Regional HA: コンピュート & SSD ストレージ 2 倍）
  backupGb?: number; // 自動バックアップ容量 (GB)
}

export interface NetworkParams {
  cloudNatEnabled: boolean;
  cloudNatDataGb: number;
  loadBalancerEnabled: boolean;
  lbForwardingRules: number;
  lbDataGb: number;
  egressGb: number;
}

export const DEFAULT_NETWORK_PARAMS: NetworkParams = {
  cloudNatEnabled: false,
  cloudNatDataGb: 0,
  loadBalancerEnabled: false,
  lbForwardingRules: 1,
  lbDataGb: 0,
  egressGb: 0,
};

export interface NetworkCostBreakdown {
  natUsd: number;
  lbUsd: number;
  egressUsd: number;
  totalUsd: number;
}

export interface RunFreeTierUsage {
  cpuPct: number;
  memoryPct: number;
  requestsPct: number;
}

export interface CostResult {
  run: number; // Cloud Run 月額コスト (JPY)
  sql: number; // Cloud SQL 月額コスト (JPY)
  network: number; // ネットワーク合計月額コスト (JPY)
  nat: number; // Cloud NAT 月額コスト (JPY)
  lb: number; // Load Balancer 月額コスト (JPY)
  egress: number; // Internet Egress 月額コスト (JPY)
  total: number; // 合計月額コスト (JPY)
  totalUsd: number; // 合計月額コスト (USD, 小数第 2 位)
  usdJpy: number; // 適用した為替レート
  isFreeTierEligible: boolean; // 月 ¥0 運用可能か
  runFreeTierUsage: RunFreeTierUsage;
  currency: "JPY";
}

/**
 * Cloud Run の無料枠消化率 (%) を計算
 */
export function calculateRunFreeTierUsage(
  params: CloudRunParams,
): RunFreeTierUsage {
  const safeReq = Math.max(0, params.requests);
  const safeDuration = Math.max(0, params.duration);
  const totalSeconds = safeReq * (safeDuration / 1000);
  const vCpuSeconds = totalSeconds * Math.max(0, params.cpu);
  const memoryGbSeconds = totalSeconds * Math.max(0, params.memory);

  return {
    cpuPct: Math.round((vCpuSeconds / PRICING.cloudRun.freeTier.cpuSeconds) * 100),
    memoryPct: Math.round(
      (memoryGbSeconds / PRICING.cloudRun.freeTier.memorySeconds) * 100,
    ),
    requestsPct: Math.round((safeReq / PRICING.cloudRun.freeTier.requests) * 100),
  };
}

/**
 * Cloud Run のコストを計算
 * @param params Cloud Run のパラメータ
 * @returns USD でのコスト
 */
export function calculateCloudRunCost(params: CloudRunParams): number {
  const cpu = Math.max(0, params.cpu);
  const memory = Math.max(0, params.memory);
  const requests = Math.max(0, params.requests);
  const duration = Math.max(0, params.duration);

  // 総処理時間 (秒) = リクエスト数 * (実行時間 ms / 1000)
  const totalSeconds = requests * (duration / 1000);

  // vCPU 秒とメモリ GB 秒
  const vCpuSeconds = totalSeconds * cpu;
  const memoryGbSeconds = totalSeconds * memory;

  // 無料枠の適用 (マイナスにならないように Math.max)
  const billableCpu = Math.max(
    0,
    vCpuSeconds - PRICING.cloudRun.freeTier.cpuSeconds,
  );
  const billableMem = Math.max(
    0,
    memoryGbSeconds - PRICING.cloudRun.freeTier.memorySeconds,
  );
  const billableReq = Math.max(
    0,
    requests - PRICING.cloudRun.freeTier.requests,
  );

  // ドル建て計算
  const costUsd =
    billableCpu * PRICING.cloudRun.cpu +
    billableMem * PRICING.cloudRun.memory +
    (billableReq / 1000000) * PRICING.cloudRun.request;

  return costUsd;
}

/**
 * Cloud SQL のコストを計算（HA・自動バックアップ対応）
 * @param params Cloud SQL のパラメータ
 * @returns USD でのコスト
 */
export function calculateCloudSqlCost(params: CloudSqlParams): number {
  if (!params.enabled) {
    return 0;
  }

  const hourlyRate = PRICING.cloudSql[params.type] ?? PRICING.cloudSql.micro;
  const haMultiplier = params.ha ? 2 : 1;
  const storageGb = Math.max(0, params.storageGb);
  const backupGb = Math.max(0, params.backupGb ?? 0);

  const computeAndStorageUsd =
    (hourlyRate * HOURS_PER_MONTH + storageGb * PRICING.cloudSql.storage) *
    haMultiplier;
  const backupUsd = backupGb * PRICING.cloudSql.backup;

  return computeAndStorageUsd + backupUsd;
}

/**
 * ネットワーク関連コスト（Cloud NAT / External ALB / Internet Egress）を計算
 * @param params ネットワークパラメータ
 * @returns USD での内訳と合計
 */
export function calculateNetworkCost(
  params: NetworkParams,
): NetworkCostBreakdown {
  const natUsd = params.cloudNatEnabled
    ? PRICING.network.cloudNatGatewayPerHour * HOURS_PER_MONTH +
      Math.max(0, params.cloudNatDataGb) * PRICING.network.cloudNatDataPerGb
    : 0;

  let lbUsd = 0;
  if (params.loadBalancerEnabled) {
    const rules = Math.max(1, Math.floor(params.lbForwardingRules));
    const extraRules = Math.max(0, rules - 5);
    const rulesHourly =
      PRICING.network.lbBaseRulesPerHour +
      extraRules * PRICING.network.lbExtraRulePerHour;
    lbUsd =
      rulesHourly * HOURS_PER_MONTH +
      Math.max(0, params.lbDataGb) * PRICING.network.lbDataPerGb;
  }

  const billableEgressGb = Math.max(
    0,
    Math.max(0, params.egressGb) - PRICING.network.egressFreeGb,
  );
  const egressUsd = billableEgressGb * PRICING.network.egressPerGb;

  return {
    natUsd,
    lbUsd,
    egressUsd,
    totalUsd: natUsd + lbUsd + egressUsd,
  };
}

/**
 * GCP の総コストを計算
 * @param runParams Cloud Run のパラメータ
 * @param sqlParams Cloud SQL のパラメータ
 * @param networkParams ネットワーク（Cloud NAT / LB / Egress）パラメータ（省略可）
 * @param usdJpy USD/JPY 為替レート（省略時は 150）
 * @returns JPY での計算結果
 */
export function calculateTotalGcpCost(
  runParams: CloudRunParams,
  sqlParams: CloudSqlParams,
  networkParams: NetworkParams = DEFAULT_NETWORK_PARAMS,
  usdJpy: number = USD_JPY,
): CostResult {
  const rate = Number.isFinite(usdJpy) && usdJpy > 0 ? usdJpy : USD_JPY;

  const runCostUsd = calculateCloudRunCost(runParams);
  const sqlCostUsd = calculateCloudSqlCost(sqlParams);
  const netBreakdown = calculateNetworkCost(networkParams);

  const run = Math.round(runCostUsd * rate);
  const sql = Math.round(sqlCostUsd * rate);
  const nat = Math.round(netBreakdown.natUsd * rate);
  const lb = Math.round(netBreakdown.lbUsd * rate);
  const egress = Math.round(netBreakdown.egressUsd * rate);
  const network = nat + lb + egress;
  const total = run + sql + network;
  const totalUsd =
    Math.round((runCostUsd + sqlCostUsd + netBreakdown.totalUsd) * 100) / 100;

  return {
    run,
    sql,
    network,
    nat,
    lb,
    egress,
    total,
    totalUsd,
    usdJpy: rate,
    isFreeTierEligible: total === 0,
    runFreeTierUsage: calculateRunFreeTierUsage(runParams),
    currency: "JPY",
  };
}
